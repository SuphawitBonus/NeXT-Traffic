// Builds src/data/rail.json: the electric rail lines and stations drawn on the traffic map.
//   node scripts/build-rail.mjs [saved-overpass-result.json]
// Without a file it asks the Overpass API. Data © OpenStreetMap contributors (ODbL).
import { readFileSync, writeFileSync } from 'node:fs'

// One direction of each line; the way back runs on the same viaduct or tunnel
const LINES = [
  { id: 'sukhumvit', name: 'BTS สายสุขุมวิท', color: '#65B724', relations: [444651] },
  { id: 'silom', name: 'BTS สายสีลม', color: '#02817D', relations: [2067854] },
  { id: 'gold', name: 'BTS สายสีทอง', color: '#A58704', relations: [11681439] },
  { id: 'blue', name: 'MRT สายสีน้ำเงิน', color: '#1E398D', relations: [444659] },
  { id: 'purple', name: 'MRT สายสีม่วง', color: '#893B90', relations: [6988563] },
  { id: 'yellow', name: 'MRT สายสีเหลือง', color: '#FFD400', relations: [15806897] },
  { id: 'pink', name: 'MRT สายสีชมพู', color: '#E76589', relations: [16740886, 19149752] },
  { id: 'arl', name: 'Airport Rail Link', color: '#59191F', relations: [2148241] },
  { id: 'dark-red', name: 'รถไฟฟ้าสายสีแดงเข้ม', color: '#B5191E', relations: [13058384] },
  { id: 'light-red', name: 'รถไฟฟ้าสายสีแดงอ่อน', color: '#FC5353', relations: [13178788] },
]
// Three stops on the Silom line have no name in OpenStreetMap: S1, S2 and S3, between Siam and Saint Louis
const UNNAMED = { 12885392044: 'ราชดำริ', 12885437956: 'ศาลาแดง', 12885392082: 'ช่องนนทรี' }
const TOLERANCE = 8 // metres a simplified line may leave the original

const ids = LINES.flatMap((l) => l.relations)
async function download() {
  const data = `[out:json][timeout:50];relation(id:${ids.join(',')})->.r;.r out geom;node(r.r);out tags;`
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'User-Agent': 'transit-map-build/1.0' },
    body: new URLSearchParams({ data }),
  })
  if (!res.ok) throw new Error(`Overpass answered ${res.status}`)
  return res.json()
}
const { elements } = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : await download()
const relations = new Map(elements.filter((e) => e.type === 'relation').map((e) => [e.id, e]))
const tags = new Map(elements.filter((e) => e.type === 'node').map((e) => [e.id, e.tags ?? {}]))

const metres = ([lat, lng]) => [lat * 110_620, lng * 108_140]
function offLine(p, a, b) {
  const [px, py] = metres(p), [ax, ay] = metres(a), [bx, by] = metres(b)
  const dx = bx - ax, dy = by - ay
  const t = dx || dy ? Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))) : 0
  return Math.hypot(px - ax - t * dx, py - ay - t * dy)
}
function simplify(points) {
  if (points.length < 3) return points
  const [a, b] = [points[0], points.at(-1)]
  let far = 0, at = 0
  points.forEach((p, i) => {
    const d = offLine(p, a, b)
    if (d > far) [far, at] = [d, i]
  })
  return far <= TOLERANCE ? [a, b] : [...simplify(points.slice(0, at + 1)).slice(0, -1), ...simplify(points.slice(at))]
}

const same = (a, b) => a[0] === b[0] && a[1] === b[1]
/** Ways that follow each other become one path. */
function join(ways) {
  const paths = []
  for (let w of ways) {
    const last = paths.at(-1)
    if (last && paths.length === 1 && last.fresh && (same(last.p[0], w[0]) || same(last.p[0], w.at(-1)))) last.p.reverse()
    if (last && same(last.p.at(-1), w.at(-1)) && !same(last.p.at(-1), w[0])) w = [...w].reverse()
    if (last && same(last.p.at(-1), w[0])) {
      last.p.push(...w.slice(1))
      last.fresh = false
    } else paths.push({ p: [...w], fresh: true })
  }
  return paths.map((x) => x.p)
}

const round = ([lat, lng]) => [Number(lat.toFixed(5)), Number(lng.toFixed(5))]
const lines = LINES.map(({ id, name, color, relations: members }) => {
  const paths = [], stations = new Map()
  for (const rid of members) {
    const r = relations.get(rid)
    if (!r) throw new Error(`relation ${rid} (${name}) is missing`)
    paths.push(...join(r.members.filter((m) => m.type === 'way' && !m.role && m.geometry).map((m) => m.geometry.map((g) => [g.lat, g.lon]))))
    for (const m of r.members) {
      if (m.type !== 'node' || !/^(stop|platform)(_entry_only|_exit_only)?$/.test(m.role)) continue
      const t = tags.get(m.ref)
      const station = t?.['name:th'] ?? t?.name ?? UNNAMED[m.ref]
      if (!station) throw new Error(`stop ${m.ref} on ${name} has no name`)
      if (!stations.has(station)) stations.set(station, { name: station, at: round([m.lat, m.lon]) })
    }
  }
  return { id, name, color, paths: paths.map((p) => simplify(p).map(round)), stations: [...stations.values()] }
})

writeFileSync(new URL('../src/data/rail.json', import.meta.url), `${JSON.stringify({ lines })}\n`)
for (const l of lines) console.log(l.name, '·', l.stations.length, 'stations ·', l.paths.length, 'paths ·', l.stations[0].name, '→', l.stations.at(-1).name)
