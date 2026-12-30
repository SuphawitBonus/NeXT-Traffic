import { CircleMarker, Tooltip } from 'react-leaflet'
import data from '../data/roadDeathAreas.json'

const MOST = data.areas[0][2] // sorted, the largest first

/** Road deaths per area of about 1 km; more deaths make a circle larger and stronger. Loaded only when switched on. */
export default function RoadDeathLayer() {
  return data.areas.map(([lat, lng, n]) => (
    <CircleMarker
      key={`${lat},${lng}`}
      center={[lat, lng]}
      radius={2.4 * Math.sqrt(n)}
      pathOptions={{ color: '#ff7b6b', weight: 1, opacity: 0.35 + 0.65 * (n / MOST), fillColor: '#ff7b6b', fillOpacity: 0.1 + 0.65 * (n / MOST) }}
    >
      <Tooltip direction="top" className="map-tooltip">
        เสียชีวิต {n} คน ในพื้นที่ราว 1 กม. · {data.from}–{data.to}
      </Tooltip>
    </CircleMarker>
  ))
}
