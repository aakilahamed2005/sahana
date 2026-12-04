import { useEffect } from "react"
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from "react-leaflet"
import type { Case } from "@/lib/types"
import { PRIORITY, isReading } from "@/lib/labels"

// Free OpenStreetMap tiles: no API key needed. Shown in greyscale (index.css)
// so the priority pins are the only colour on the map.
const SRI_LANKA_CENTER: [number, number] = [7.6, 80.7]

interface Props {
  cases: Case[]
  selectedId: string | null
  onSelect: (id: string) => void
}

function FlyToSelected({ c }: { c: Case | undefined }) {
  const map = useMap()
  useEffect(() => {
    if (c && c.lat !== null && c.lng !== null) {
      map.flyTo([c.lat, c.lng], Math.max(map.getZoom(), 12), { duration: 0.6 })
    }
  }, [c, map])
  return null
}

export function CaseMap({ cases, selectedId, onSelect }: Props) {
  const located = cases.filter((c) => c.lat !== null && c.lng !== null)
  const selected = cases.find((c) => c.id === selectedId)
  // Lower priorities first so critical pins are drawn on top.
  const ordered = [...located].sort((a, b) => b.priority - a.priority)

  return (
    <MapContainer center={SRI_LANKA_CENTER} zoom={8} className="map-muted h-full w-full" scrollWheelZoom>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {/* Pulse rings under unassigned critical cases */}
      {ordered
        .filter((c) => c.priority === 1 && c.status === "open" && !isReading(c))
        .map((c) => (
          <CircleMarker
            key={`pulse-${c.id}`}
            center={[c.lat as number, c.lng as number]}
            radius={10}
            interactive={false}
            pathOptions={{ className: "pin-pulse", color: PRIORITY[1].hex, weight: 2, fillOpacity: 0 }}
          />
        ))}

      {ordered.map((c) => {
        const isSelected = c.id === selectedId
        return (
          <CircleMarker
            key={c.id}
            center={[c.lat as number, c.lng as number]}
            radius={isSelected ? 12 : c.merged_count > 1 ? 10 : 8}
            pathOptions={{
              color: isSelected ? "#142230" : "#ffffff",
              weight: isSelected ? 3 : 2,
              fillColor: isReading(c) ? "#8c9aa5" : PRIORITY[c.priority].hex,
              fillOpacity: 1,
            }}
            eventHandlers={{ click: () => onSelect(c.id) }}
          >
            <Tooltip direction="top" offset={[0, -8]}>
              {isReading(c) ? (
                <>Not read by the AI yet: {c.raw_text ?? "voice note or photo"}</>
              ) : (
                <>
                  <strong>{PRIORITY[c.priority].label}</strong>: {c.summary_en}
                </>
              )}
            </Tooltip>
          </CircleMarker>
        )
      })}
      <FlyToSelected c={selected} />
    </MapContainer>
  )
}
