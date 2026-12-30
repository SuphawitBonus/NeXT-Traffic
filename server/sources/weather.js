import { fetchJson, cached } from './http.js'

// Central Bangkok. Open-Meteo is a forecast model's estimate, not a rain gauge.
const URL =
  'https://api.open-meteo.com/v1/forecast?latitude=13.7563&longitude=100.5018' +
  '&current=temperature_2m,relative_humidity_2m,precipitation,weather_code&timezone=Asia%2FBangkok'

// WMO weather codes, grouped
export function describeWeather(code) {
  if (code === 0) return 'ท้องฟ้าแจ่มใส'
  if (code <= 2) return 'มีเมฆบางส่วน'
  if (code === 3) return 'เมฆมาก'
  if (code === 45 || code === 48) return 'มีหมอก'
  if (code >= 51 && code <= 57) return 'ฝนปรอย'
  if (code === 61 || code === 80) return 'ฝนตกเบา'
  if (code === 63 || code === 81) return 'ฝนตกปานกลาง'
  if (code === 65 || code === 82) return 'ฝนตกหนัก'
  if (code >= 95) return 'พายุฝนฟ้าคะนอง'
  return null
}

export function summarizeWeather(data) {
  const c = data?.current
  if (!Number.isFinite(c?.temperature_2m)) throw new Error('unexpected Open-Meteo response shape')
  return {
    source: 'Open-Meteo',
    fetchedAt: new Date().toISOString(),
    area: 'ใจกลางกรุงเทพฯ',
    temperature: Math.round(c.temperature_2m),
    humidity: c.relative_humidity_2m ?? null,
    rainMm: c.precipitation ?? null,
    code: c.weather_code,
    label: describeWeather(c.weather_code),
    time: c.time,
  }
}

export const getWeather = cached(15 * 60_000, async () =>
  summarizeWeather(await fetchJson(URL, { attempts: 2, timeoutMs: 12_000 })),
)
