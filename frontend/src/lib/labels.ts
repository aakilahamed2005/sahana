import type { Case, GaugeStatus, Hazard, Language, LocationCheck, Need, Vulnerable } from "./types"

// Priority colours are the only strong colours in the interface.
// Priority colours. Red is reserved for Critical, matching the "emergencies only" rule.
export const PRIORITY: Record<Case["priority"], { label: string; hex: string; tint: string; text: string }> = {
  1: { label: "Critical", hex: "#d92d20", tint: "#fdeceb", text: "#a8180e" },
  2: { label: "High", hex: "#ea6a12", tint: "#fdeee3", text: "#97440a" },
  3: { label: "Medium", hex: "#f5a524", tint: "#fef3dc", text: "#7a4d00" },
  4: { label: "Low", hex: "#1f5fad", tint: "#e8f0fa", text: "#17488a" },
  5: { label: "Info", hex: "#98a2b3", tint: "#eef1f5", text: "#475467" },
}

export const LANGUAGE: Record<Language, string> = {
  si: "Sinhala",
  ta: "Tamil",
  en: "English",
  mixed: "Mixed",
}

export const VULNERABLE: Record<Vulnerable, string> = {
  elderly: "Elderly",
  child: "Child",
  infant: "Infant",
  pregnant: "Pregnant",
  disabled: "Disabled",
}

export const HAZARD: Record<Hazard, string> = {
  water_rising: "Water rising",
  trapped: "Trapped",
  on_roof: "On roof",
  landslide_risk: "Landslide risk",
  no_power: "No power",
}

export const NEED: Record<Need, string> = {
  rescue: "Rescue",
  food: "Food",
  water: "Water",
  medicine: "Medicine",
  shelter: "Shelter",
}

/** Font class so Sinhala / Tamil text renders with the right typeface. */
export function scriptFont(language: Language | null): string {
  if (language === "si") return "font-sinhala"
  if (language === "ta") return "font-tamil"
  return ""
}

export function timeAgo(iso: string): string {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (minutes < 1) return "just now"
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  return `${Math.floor(hours / 24)} d ago`
}

/** Name of a case's language, or a placeholder while the AI hasn't read it. */
export function languageName(language: Language | null): string {
  return language ? LANGUAGE[language] : "Not read yet"
}

/** True while the case is waiting for, or being read by, the AI. */
export function isReading(c: Case): boolean {
  return c.ai_status === "waiting" || c.ai_status === "processing"
}

/** Queue order: messages the AI is still reading first (a person can read them meanwhile),
 *  then most urgent first; within the same priority, the oldest first. */
export function byUrgency(a: Case, b: Case): number {
  if (isReading(a) !== isReading(b)) return isReading(a) ? -1 : 1
  if (a.priority !== b.priority) return a.priority - b.priority
  return new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
}

/** The location check, in words a coordinator can act on. tone: ok = agrees, warn = a person should confirm. */
export const LOCATION_CHECK: Record<LocationCheck, { title: string; detail: string; tone: "ok" | "info" | "warn" }> = {
  match: { title: "Location confirmed", detail: "The phone's GPS and the place in the message agree.", tone: "ok" },
  nearby: { title: "GPS is nearby", detail: "The phone is close to the place in the message.", tone: "info" },
  differs: {
    title: "Location differs",
    detail: "The phone is far from the place in the message. They may be asking for someone else. Call to confirm.",
    tone: "warn",
  },
  abroad: {
    title: "Sent from abroad",
    detail: "The phone is outside Sri Lanka, often a relative reporting for family. Call to confirm.",
    tone: "warn",
  },
  gps_only: { title: "GPS only", detail: "The message names no place, so the pin is the phone's location.", tone: "info" },
  message_only: { title: "From the message", detail: "No GPS was shared, so the pin is the place the message names.", tone: "info" },
  none: { title: "No location", detail: "No place found in the message and no GPS. Ask the sender where they are.", tone: "warn" },
}

// ---------- River levels ----------


export const GAUGE_STATUS: Record<GaugeStatus, { label: string; hex: string; tint: string; text: string; rank: number }> = {
  major: { label: "Major flood", hex: "#d92d20", tint: "#fdeceb", text: "#a8180e", rank: 0 },
  minor: { label: "Minor flood", hex: "#ea6a12", tint: "#fdeee3", text: "#97440a", rank: 1 },
  alert: { label: "Alert", hex: "#f5a524", tint: "#fef3dc", text: "#7a4d00", rank: 2 },
  normal: { label: "Normal", hex: "#12805c", tint: "#e2f3ec", text: "#0c6447", rank: 3 },
  no_reading: { label: "No reading", hex: "#98a2b3", tint: "#eef1f5", text: "#475467", rank: 4 },
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
}
