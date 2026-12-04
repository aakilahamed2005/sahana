import { useEffect } from "react"
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from "react-leaflet"
import type { Case } from "@/lib/types"
import { PRIORITY } from "@/lib/labels"

// Free OpenStreetMap tiles: no API key needed. Swap for Google Maps later if billing is set up.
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

  return (
    <MapContainer center={SRI_LANKA_CENTER} zoom={8} className="h-full w-full" scrollWheelZoom>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {/* Draw lower priorities first so critical pins sit on top */}
      {[...located]
        .sort((a, b) => b.priority - a.priority)
        .map((c) => {
          const isSelected = c.id === selectedId
          return (
            <CircleMarker
              key={c.id}
              center={[c.lat as number, c.lng as number]}
              radius={isSelected ? 13 : 9 + (c.merged_count > 1 ? 2 : 0)}
              pathOptions={{
                color: isSelected ? "#0f172a" : "#ffffff",
                weight: isSelected ? 3 : 2,
                fillColor: PRIORITY[c.priority].hex,
                fillOpacity: 0.9,
              }}
              eventHandlers={{ click: () => onSelect(c.id) }}
            >
              <Tooltip direction="top" offset={[0, -8]}>
                <span className="font-semibold">{PRIORITY[c.priority].label}</span>: {c.summary_en}
              </Tooltip>
            </CircleMarker>
          )
        })}
      <FlyToSelected c={selected} />
    </MapContainer>
  )
}
