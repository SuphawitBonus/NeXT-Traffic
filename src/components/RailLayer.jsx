import { CircleMarker, Pane, Polyline, Tooltip } from 'react-leaflet'
import rail from '../data/rail.json'

/** Electric rail lines and stations. Loaded only when the layer is switched on. */
export default function RailLayer() {
  return (
    // Its own pane keeps the stations above the circles of the other layers, whichever was switched on last
    <Pane name="rail" style={{ zIndex: 450 }}>
      {rail.lines.map((l) => (
        // the pale edge keeps the dark lines (blue, airport) readable on the dark map
        <Polyline key={`${l.id}-edge`} positions={l.paths} interactive={false} pathOptions={{ color: '#fff', weight: 6, opacity: 0.55 }} />
      ))}
      {rail.lines.map((l) => (
        <Polyline key={l.id} positions={l.paths} pathOptions={{ color: l.color, weight: 4, opacity: 1 }}>
          <Tooltip sticky className="map-tooltip">{l.name}</Tooltip>
        </Polyline>
      ))}
      {rail.lines.flatMap((l) =>
        l.stations.map((s) => (
          <CircleMarker
            key={`${l.id}-${s.name}`}
            center={s.at}
            radius={5}
            pathOptions={{ color: l.color, weight: 2, fillColor: '#fff', fillOpacity: 1 }}
          >
            <Tooltip direction="top" className="map-tooltip">{s.name} · {l.name}</Tooltip>
          </CircleMarker>
        )),
      )}
    </Pane>
  )
}
