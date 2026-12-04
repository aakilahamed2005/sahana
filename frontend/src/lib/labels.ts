import type { Case, Hazard, Language, LocationCheck, Need, Vulnerable } from "./types"

// Priority colours are the only strong colours in the interface.
export const PRIORITY: Record<Case["priority"], { label: string; hex: string; tint: string; text: string }> = {
  1: { label: "Critical", hex: "#d42a1f", tint: "#fbe7e5", text: "#a3170e" },
  2: { label: "High", hex: "#e2680f", tint: "#fcede1", text: "#a84a07" },
  3: { label: "Medium", hex: "#c99700", tint: "#faf2d6", text: "#7d5e00" },
  4: { label: "Low", hex: "#3f8a84", tint: "#e3f1ef", text: "#2b6560" },
  5: { label: "Info", hex: "#8c9aa5", tint: "#eef1f3", text: "#55636e" },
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
