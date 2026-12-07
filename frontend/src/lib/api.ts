import type { Case, FloodEvent, GaugeReading, Language, PublicStats, StationsResponse, TrackInfo, Vulnerable, Need, WaterLevel } from "./types"

export const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:8000"

/** Media paths from the backend ("/media/x.ogg") become full URLs. */
export function mediaUrl(path: string): string {
  return path.startsWith("/") ? `${API_URL}${path}` : path
}

async function errorText(res: Response): Promise<string> {
  try {
    return ((await res.json()) as { detail?: string }).detail ?? `Error ${res.status}`
  } catch {
    return `Error ${res.status}`
  }
}

export async function fetchCase(id: string): Promise<Case> {
  const res = await fetch(`${API_URL}/api/cases/${id}`)
  if (!res.ok) throw new Error(await errorText(res))
  return (await res.json()) as Case
}

export async function assignCase(id: string, team: string): Promise<Case> {
  const res = await fetch(`${API_URL}/api/cases/${id}/assign`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ team }),
  })
  if (!res.ok) throw new Error(await errorText(res))
  return (await res.json()) as Case
}

export async function retryCase(id: string): Promise<Case> {
  const res = await fetch(`${API_URL}/api/cases/${id}/retry`, { method: "POST" })
  if (!res.ok) throw new Error(await errorText(res))
  return (await res.json()) as Case
}

export async function fetchCases(): Promise<Case[]> {
  const res = await fetch(`${API_URL}/api/cases`)
  if (!res.ok) throw new Error(`API error ${res.status}`)
  return (await res.json()) as Case[]
}

export interface NewMessage {
  text?: string
  file?: File | Blob
  fileName?: string
  lat?: number
  lng?: number
}

export async function submitMessage(msg: NewMessage): Promise<Case> {
  const form = new FormData()
  if (msg.text?.trim()) form.append("text", msg.text.trim())
  if (msg.file) form.append("file", msg.file, msg.fileName ?? (msg.file instanceof File ? msg.file.name : "voice.webm"))
  if (msg.lat !== undefined && msg.lng !== undefined) {
    form.append("lat", String(msg.lat))
    form.append("lng", String(msg.lng))
  }
  form.append("source", "web")

  // The backend saves the message and replies at once; the AI reads it in the background.
  const res = await fetch(`${API_URL}/api/messages`, { method: "POST", body: form })
  if (!res.ok) throw new Error(await errorText(res))
  return (await res.json()) as Case
}

// ---------- The help form ----------

export interface HelpRequest {
  reporterName: string
  reporterPhone: string
  forSomeoneElse: boolean
  contactName?: string
  contactPhone?: string
  addressText?: string
  district?: string
  lat?: number
  lng?: number
  waterLevel?: WaterLevel | null
  peopleCount?: number | null
  vulnerable: Vulnerable[]
  needs: Need[]
  description?: string
  consent: boolean
  files: { blob: Blob; name: string }[]
}

export async function submitHelpRequest(r: HelpRequest): Promise<Case> {
  const f = new FormData()
  f.append("reporter_name", r.reporterName)
  f.append("reporter_phone", r.reporterPhone)
  f.append("for_someone_else", String(r.forSomeoneElse))
  if (r.forSomeoneElse && r.contactName) f.append("contact_name", r.contactName)
  if (r.forSomeoneElse && r.contactPhone) f.append("contact_phone", r.contactPhone)
  if (r.addressText) f.append("address_text", r.addressText)
  if (r.district) f.append("district", r.district)
  if (r.lat !== undefined && r.lng !== undefined) {
    f.append("lat", String(r.lat))
    f.append("lng", String(r.lng))
  }
  if (r.waterLevel) f.append("water_level", r.waterLevel)
  if (r.peopleCount) f.append("people_count", String(r.peopleCount))
  if (r.vulnerable.length) f.append("vulnerable", r.vulnerable.join(","))
  if (r.needs.length) f.append("needs", r.needs.join(","))
  if (r.description?.trim()) f.append("description", r.description.trim())
  f.append("consent_to_share", String(r.consent))
  for (const file of r.files) f.append("files", file.blob, file.name)

  const res = await fetch(`${API_URL}/api/requests`, { method: "POST", body: f })
  if (!res.ok) throw new Error(await errorText(res))
  return (await res.json()) as Case
}

// ---------- Public ----------

export type TrackDetails = TrackInfo & { missing_fields?: string[] }

export interface FollowupQuestion {
  needed: boolean
  target_field: "location" | "people_count" | null
  language: Language
  question: string | null
}

export async function fetchTrack(id: string): Promise<TrackDetails> {
  const res = await fetch(`${API_URL}/api/track/${encodeURIComponent(id.trim().toLowerCase())}`)
  if (!res.ok) throw new Error(await errorText(res))
  return (await res.json()) as TrackDetails
}

export async function fetchFollowup(id: string): Promise<FollowupQuestion> {
  const res = await fetch(`${API_URL}/api/cases/${encodeURIComponent(id.trim().toLowerCase())}/followup`)
  if (!res.ok) throw new Error(await errorText(res))
  return (await res.json()) as FollowupQuestion
}

export async function submitFollowupReply(
  id: string,
  answer: string,
  targetField?: "location" | "people_count" | null,
): Promise<{ status: string; id: string; ai_status: string }> {
  const res = await fetch(`${API_URL}/api/cases/${encodeURIComponent(id.trim().toLowerCase())}/followup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answer, target_field: targetField ?? null }),
  })
  if (!res.ok) throw new Error(await errorText(res))
  return (await res.json()) as { status: string; id: string; ai_status: string }
}

export async function fetchPublicStats(): Promise<PublicStats> {
  const res = await fetch(`${API_URL}/api/stats/public`)
  if (!res.ok) throw new Error(await errorText(res))
  return (await res.json()) as PublicStats
}

export async function resolveCase(id: string): Promise<Case> {
  const res = await fetch(`${API_URL}/api/cases/${id}/resolve`, { method: "POST" })
  if (!res.ok) throw new Error(await errorText(res))
  return (await res.json()) as Case
}

// ---------- River levels ----------

export async function fetchStations(): Promise<StationsResponse> {
  const res = await fetch(`${API_URL}/api/flood/stations`)
  if (!res.ok) throw new Error(await errorText(res))
  return (await res.json()) as StationsResponse
}

export async function fetchStationReadings(id: string): Promise<GaugeReading[]> {
  const res = await fetch(`${API_URL}/api/flood/stations/${id}/readings`)
  if (!res.ok) throw new Error(await errorText(res))
  return (await res.json()) as GaugeReading[]
}

export async function fetchFloodEvents(): Promise<FloodEvent[]> {
  const res = await fetch(`${API_URL}/api/flood/events`)
  if (!res.ok) throw new Error(await errorText(res))
  return (await res.json()) as FloodEvent[]
}

export async function addGaugeReading(stationId: string, level: number, time?: string): Promise<GaugeReading> {
  const res = await fetch(`${API_URL}/api/flood/readings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ station_id: stationId, level, time }),
  })
  if (!res.ok) throw new Error(await errorText(res))
  return (await res.json()) as GaugeReading
}
