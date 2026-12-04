import type { Case, Hazard, Language, Need, Vulnerable } from "./types"

export const PRIORITY: Record<Case["priority"], { label: string; dot: string; badge: string; hex: string }> = {
  1: { label: "Critical", dot: "bg-red-600", badge: "bg-red-600 text-white", hex: "#dc2626" },
  2: { label: "High", dot: "bg-orange-500", badge: "bg-orange-500 text-white", hex: "#f97316" },
  3: { label: "Medium", dot: "bg-amber-400", badge: "bg-amber-400 text-black", hex: "#fbbf24" },
  4: { label: "Low", dot: "bg-sky-500", badge: "bg-sky-500 text-white", hex: "#0ea5e9" },
  5: { label: "Info", dot: "bg-slate-400", badge: "bg-slate-400 text-white", hex: "#94a3b8" },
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
export function scriptFont(language: Language): string {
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

/** Queue order: most urgent first; within the same priority, the oldest first. */
export function byUrgency(a: Case, b: Case): number {
  if (a.priority !== b.priority) return a.priority - b.priority
  return new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
}
