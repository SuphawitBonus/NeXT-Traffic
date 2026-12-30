// Builds src/data/roadDeathAreas.json: road deaths per area of about 1 km, drawn on the traffic map.
//   node scripts/build-road-death-areas.mjs
// Source: analysis/data/bangkok-road-deaths.csv (Department of Disease Control, data.go.th), see analysis/fetch_data.py
//
// Only a count per area leaves this script, and areas with fewer than MIN deaths are left out, so that no circle
// points at one person. How many deaths that hides is written next to the areas and shown on the map.
import { readFileSync, writeFileSync } from 'node:fs'

const CELL = 1 // km between the centres of neighbouring areas
const MIN = 3

const csv = new URL('../analysis/data/bangkok-road-deaths.csv', import.meta.url)
const [head, ...lines] = readFileSync(csv, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/)
const cols = head.split(',')
const rows = lines.map((l) => {
  const v = l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((s) => s.replace(/,$/, '').replace(/^"|"$/g, ''))
  return Object.fromEntries(cols.map((c, i) => [c, v[i] ?? '']))
})

const KM = { lat: 110.62, lng: 108.14 }
const H = (CELL * Math.sqrt(3)) / 2
const areas = new Map()
let located = 0
for (const r of rows) {
  if (!r.lat.trim() || !r.lng.trim()) continue
  let lat = Number(r.lat), lng = Number(r.lng)
  if (lat > 90 && lng < 90) [lat, lng] = [lng, lat] // some rows have the two columns swapped
  if (!(lat >= 13.4 && lat <= 14 && lng >= 100.2 && lng <= 100.95)) continue
  located++
  // nearest centre of a hexagon grid
  const x = (lng - 100.2) * KM.lng, y = (14 - lat) * KM.lat
  let best = null
  for (const row of [Math.floor(y / H), Math.floor(y / H) + 1]) {
    const shift = (row & 1) / 2
    const col = Math.round(x / CELL - shift)
    const cx = (col + shift) * CELL, cy = row * H, d = Math.hypot(x - cx, y - cy)
    if (!best || d < best.d) best = { d, key: `${col},${row}`, cx, cy }
  }
  const area = areas.get(best.key) ?? { lat: 14 - best.cy / KM.lat, lng: 100.2 + best.cx / KM.lng, n: 0 }
  area.n++
  areas.set(best.key, area)
}

const shown = [...areas.values()].filter((a) => a.n >= MIN).sort((a, b) => b.n - a.n)
const drawn = shown.reduce((s, a) => s + a.n, 0)
const years = rows.map((r) => Number(r.year_th))
const out = {
  from: Math.min(...years),
  to: Math.max(...years),
  total: rows.length,
  noLocation: rows.length - located,
  tooFew: located - drawn,
  drawn,
  areas: shown.map((a) => [Number(a.lat.toFixed(4)), Number(a.lng.toFixed(4)), a.n]),
}
writeFileSync(new URL('../src/data/roadDeathAreas.json', import.meta.url), `${JSON.stringify(out)}\n`)
console.log({ ...out, areas: `${out.areas.length}, largest ${shown[0].n}, smallest ${shown.at(-1).n}` })
