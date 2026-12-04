import type { Case } from "./types"

export const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:8000"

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

  const res = await fetch(`${API_URL}/api/messages`, { method: "POST", body: form })
  if (!res.ok) {
    let detail = `Error ${res.status}`
    try {
      detail = ((await res.json()) as { detail?: string }).detail ?? detail
    } catch {
      /* not JSON */
    }
    throw new Error(detail)
  }
  return (await res.json()) as Case
}
