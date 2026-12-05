import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import type { UiLang } from "./i18n"

/** The language picked in the public navbar, shared by every public page and remembered on this device. */
const LangContext = createContext<{ lang: UiLang; setLang: (l: UiLang) => void }>({
  lang: "si",
  setLang: () => {},
})

function initialLang(): UiLang {
  const fromUrl = new URLSearchParams(window.location.search).get("lang")
  if (fromUrl === "si" || fromUrl === "ta" || fromUrl === "en") return fromUrl
  try {
    const saved = localStorage.getItem("sahana.lang")
    if (saved === "si" || saved === "ta" || saved === "en") return saved
  } catch {
    /* storage blocked: fall back to Sinhala */
  }
  return "si"
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<UiLang>(initialLang)
  useEffect(() => {
    document.documentElement.lang = lang
    try {
      localStorage.setItem("sahana.lang", lang)
    } catch {
      /* ignore */
    }
  }, [lang])
  return <LangContext.Provider value={{ lang, setLang }}>{children}</LangContext.Provider>
}

export const useLang = () => useContext(LangContext)
