import https from 'node:https'
import { rootCertificates } from 'node:tls'
import { LETS_ENCRYPT_CHAIN } from '../data/lets-encrypt-chain.js'
import { cached } from './http.js'

const URL = 'https://air4thai.pcd.go.th/services/getNewAQI_JSON.php'
const MAX_LAG_MS = 6 * 3_600_000 // ignore stations this far behind the newest one

// PCD bands for the 24-hour PM2.5 average, µg/m³
const BANDS = [
  { max: 15, level: 'very-good', label: 'ดีมาก' },
  { max: 25, level: 'good', label: 'ดี' },
  { max: 37.5, level: 'moderate', label: 'ปานกลาง' },
  { max: 75, level: 'unhealthy-start', label: 'เริ่มมีผลต่อสุขภาพ' },
  { max: Infinity, level: 'unhealthy', label: 'มีผลต่อสุขภาพ' },
]

// fetch() can't be given extra certificates, so this one source uses node:https
function requestJson(url, timeoutMs) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        ca: [...rootCertificates, ...LETS_ENCRYPT_CHAIN],
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
      },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume()
          reject(new Error(`HTTP ${res.statusCode}`))
          return
        }
        const chunks = []
        res.on('data', (chunk) => chunks.push(chunk))
        res.on('error', reject)
        res.on('end', () => {
          try {
            resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
          } catch (err) {
            reject(err)
          }
        })
      },
    )
    req.on('error', reject)
  })
}

const bandOf = (pm25) => BANDS.find((b) => pm25 <= b.max)
const parseTime = (s) => Date.parse(`${s.replace(' ', 'T')}:00+07:00`)

export function summarizeAir(data) {
  if (!Array.isArray(data?.stations)) throw new Error('unexpected Air4Thai response shape')

  const all = data.stations
    .filter((s) => s.areaTH?.includes('กรุงเทพ'))
    .map((s) => ({
      id: s.stationID,
      name: s.nameTH?.trim(),
      area: s.areaTH?.trim(),
      lat: Number(s.lat),
      lng: Number(s.long),
      pm25: Number(s.AQILast?.PM25?.value), // -1 means no reading
      measuredAt: `${s.AQILast?.date} ${s.AQILast?.time}`,
    }))
    .filter((s) => s.pm25 > 0 && Number.isFinite(parseTime(s.measuredAt)))
  if (!all.length) throw new Error('no Bangkok PM2.5 readings')

  const newest = Math.max(...all.map((s) => parseTime(s.measuredAt)))
  const stations = all
    .filter((s) => newest - parseTime(s.measuredAt) <= MAX_LAG_MS)
    .sort((a, b) => b.pm25 - a.pm25)

  const mid = stations.length / 2
  const median = stations.length % 2
    ? stations[Math.floor(mid)].pm25
    : (stations[mid - 1].pm25 + stations[mid].pm25) / 2
  const band = bandOf(median)

  return {
    source: 'Air4Thai · กรมควบคุมมลพิษ',
    fetchedAt: new Date().toISOString(),
    summary: {
      total: stations.length,
      medianPm25: Math.round(median * 10) / 10,
      level: band.level,
      label: band.label,
      min: stations.at(-1).pm25,
      max: stations[0].pm25,
      latestMeasurement: stations.map((s) => s.measuredAt).sort().at(-1),
    },
    stations,
  }
}

export const getAir = cached(15 * 60_000, async () => {
  const data = await requestJson(URL, 12_000).catch(() => requestJson(URL, 12_000))
  return summarizeAir(data)
})
