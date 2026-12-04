import type { Case } from "./types"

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
