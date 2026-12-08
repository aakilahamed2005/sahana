import { useEffect, useState } from "react"
import { Link, NavLink, Outlet, useLocation } from "react-router-dom"
import { Lock, Phone } from "lucide-react"
import { Brand } from "@/components/Brand"
import { LANDING, STRINGS, type UiLang } from "@/lib/i18n"
import { LangProvider, useLang } from "@/lib/lang"
import { scriptFont } from "@/lib/labels"
import { cn } from "@/lib/utils"

export default function PublicLayout() {
  return (
    <LangProvider>
      <PublicShell />
    </LangProvider>
  )
}

function PublicShell() {
  const { lang, setLang } = useLang()
  const t = LANDING[lang]
  const { pathname } = useLocation()
  const onLanding = pathname === "/"
  const font = scriptFont(lang)
  const scrolled = useScrolled(24)

  // New page: start at the top
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])

  const navLink = ({ isActive }: { isActive: boolean }) =>
    cn(
      "rounded-lg px-3 py-1.5 transition-colors hover:bg-white/[0.06] hover:text-foreground",
      isActive ? "bg-white/[0.07] text-foreground" : "text-foreground/75",
    )

  return (
    <div className="min-h-dvh bg-background text-foreground">
      {/* Floating glass navbar. On the landing page it sits over the hero picture. */}
      <div className={cn("sticky top-0 z-50 px-3 pt-3 sm:px-4 sm:pt-4", onLanding && "-mb-[76px] sm:-mb-[80px]")}>
        <header
          className={cn(
            "glass mx-auto flex max-w-6xl items-center gap-x-4 rounded-2xl border py-2 pr-2 pl-3 transition-[border-color,box-shadow] duration-300 sm:pl-4",
            scrolled ? "border-white/10 shadow-[0_12px_40px_rgb(0_0_0/0.45)]" : "border-white/[0.07]",
          )}
        >
          <Brand />
          <nav aria-label="Main" className={cn("ml-2 hidden items-center gap-1 text-[15px] font-medium md:flex", font)}>
            <NavLink to="/rivers" className={navLink}>
              {t.navRivers}
            </NavLink>
            <NavLink to="/track" className={navLink}>
              {t.navTrack}
            </NavLink>
            {onLanding && (
              <a href="#how" className={navLink({ isActive: false })}>
                {t.navHow}
              </a>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <LanguageSwitch lang={lang} onChange={setLang} />
            {/* Small, out of the public's way */}
            <Link
              to="/console/sign-in"
              className="flex size-9 items-center justify-center gap-1.5 rounded-lg text-[13px] text-muted-foreground transition-colors hover:bg-white/[0.06] hover:text-foreground lg:w-auto lg:px-2.5"
              aria-label={t.coordinator}
              title={t.coordinator}
            >
              <Lock className="size-3.5" aria-hidden />
              <span className={cn("hidden lg:inline", font)}>{t.coordinator}</span>
            </Link>
          </div>
        </header>
      </div>

      {/* Re-keyed on each page so the new page fades in */}
      <main key={pathname} className="animate-page">
        <Outlet />
      </main>

      <footer className="border-t bg-navy/60">
        <div className={cn("mx-auto grid max-w-6xl gap-6 px-6 py-8 text-sm sm:grid-cols-[1fr_auto]", font)}>
          <div>
            <Brand />
            <p className="mt-3 max-w-md text-[13px] leading-relaxed text-muted-foreground">{t.footerData}</p>
          </div>
          <a
            href="tel:117"
            className="flex items-center gap-3 self-start rounded-xl border border-emergency/30 bg-emergency-tint px-4 py-3 text-emergency-text transition-colors hover:border-emergency/60"
          >
            <Phone className="size-4" aria-hidden />
            <span className="text-[13px] leading-snug">
              <strong className="block text-base text-foreground">117</strong>
              {t.footerWarn}
            </span>
          </a>
        </div>
      </footer>
    </div>
  )
}

function useScrolled(threshold: number) {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [threshold])
  return scrolled
}

function LanguageSwitch({ lang, onChange }: { lang: UiLang; onChange: (l: UiLang) => void }) {
  return (
    <div role="radiogroup" aria-label="Language" className="flex rounded-xl border border-white/[0.08] bg-black/25 p-[3px]">
      {(["si", "ta", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={lang === l}
          onClick={() => onChange(l)}
          className={cn(
            "rounded-lg px-2.5 py-1.5 text-sm transition-all duration-200 sm:px-3",
            lang === l ? "bg-primary font-semibold text-primary-foreground shadow-[0_2px_12px_rgb(90_162_255/0.35)]" : "text-foreground/75 hover:text-foreground",
            scriptFont(l),
          )}
        >
          {STRINGS[l].langName}
        </button>
      ))}
    </div>
  )
}
