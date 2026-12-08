import { useEffect, useState, type CSSProperties, type FormEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import { ArrowRight, Flame, Phone, Plus, Search, Shield, Waves } from "lucide-react"
import type { Station } from "@/lib/types"
import { fetchStations } from "@/lib/api"
import { LANDING } from "@/lib/i18n"
import { useLang } from "@/lib/lang"
import { GAUGE_STATUS, formatDateTime, scriptFont } from "@/lib/labels"
import { GaugeBar } from "@/components/GaugeBar"
import { CountUp, Skeleton } from "@/components/ui-bits"
import { cn } from "@/lib/utils"

const HELP_BUTTONS = [
  { lang: "si", label: "උදව් ඉල්ලන්න", sub: "සිංහලෙන්", font: "font-sinhala" },
  { lang: "ta", label: "உதவி கோருங்கள்", sub: "தமிழில்", font: "font-tamil" },
  { lang: "en", label: "Request help", sub: "In English", font: "" },
] as const

const EMERGENCY = [
  { number: "117", label: "Disaster Management", icon: Waves },
  { number: "119", label: "Police", icon: Shield },
  { number: "1990", label: "Suwa Seriya ambulance", icon: Plus },
  { number: "110", label: "Fire and rescue", icon: Flame },
]

/** Staggered entrance for the hero: one orchestrated moment on load. */
const rise = (i: number): CSSProperties => ({ animationDelay: `${80 + i * 90}ms` })

export default function LandingPage() {
  const { lang, setLang } = useLang()
  const t = LANDING[lang]
  const font = scriptFont(lang)
  const navigate = useNavigate()
  const [stations, setStations] = useState<Station[] | null>(null)
  const [asOf, setAsOf] = useState<string | null>(null)
  const [ref, setRef] = useState("")

  useEffect(() => {
    fetchStations()
      .then((r) => {
        setStations(r.stations)
        setAsOf(r.latest_reading_at)
      })
      .catch(() => setStations([]))
  }, [])

  const flooding = (stations ?? [])
    .filter((s) => s.status === "major" || s.status === "minor" || s.status === "alert")
    .sort((a, b) => GAUGE_STATUS[a.status].rank - GAUGE_STATUS[b.status].rank || (b.pct_of_major ?? 0) - (a.pct_of_major ?? 0))
  const count = (k: Station["status"]) => (stations ?? []).filter((s) => s.status === k).length
  const atFlood = count("major") + count("minor")

  function check(e: FormEvent) {
    e.preventDefault()
    if (ref.trim()) navigate(`/track?ref=${encodeURIComponent(ref.trim())}`)
  }

  return (
    <div className={font}>
      {/* ---------- Hero: the flood picture moves slower than the page; the water line drifts below ---------- */}
      <section className="hero-parallax relative overflow-hidden">
        <div className="hero-wash absolute inset-0" aria-hidden />
        <div className="relative mx-auto flex min-h-[min(860px,100dvh)] max-w-6xl flex-wrap items-center gap-x-14 gap-y-12 px-6 pt-[128px] pb-32 sm:pt-[150px]">
          <div className="min-w-0 flex-[999_1_540px]">
            {stations !== null && atFlood > 0 && (
              <Link
                to="/rivers"
                style={rise(0)}
                className="animate-rise mb-6 inline-flex items-center gap-2.5 rounded-full border border-minor/30 bg-minor-tint px-3.5 py-1.5 text-[13px] text-minor-text backdrop-blur transition-colors hover:border-minor/60"
              >
                <span className="relative flex size-2">
                  <span className="absolute inset-0 animate-ping rounded-full bg-minor opacity-70" />
                  <span className="relative size-2 rounded-full bg-minor" />
                </span>
                {t.floodNow.replace("{n}", String(atFlood))}
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            )}

            <h1
              style={rise(1)}
              className="animate-rise max-w-[15ch] text-[40px] leading-[1.04] font-extrabold tracking-[-0.03em] text-white sm:text-[60px]"
            >
              {t.heroTitle}
            </h1>
            <p style={rise(2)} className="animate-rise mt-5 max-w-xl text-lg leading-relaxed text-white/75">
              {t.heroIntro}
            </p>

            <div className="mt-9 grid max-w-2xl gap-3 sm:grid-cols-3">
              {HELP_BUTTONS.map((b, i) => (
                <Link
                  key={b.lang}
                  to={`/request?lang=${b.lang}`}
                  onClick={() => setLang(b.lang)}
                  style={rise(3 + i)}
                  className={cn(
                    "animate-rise group relative flex flex-col gap-0.5 overflow-hidden rounded-2xl bg-emergency px-5 pt-[18px] pb-4 text-white",
                    "shadow-[0_10px_30px_rgb(229_53_42/0.35)] transition-[transform,box-shadow,background-color] duration-200",
                    "hover:-translate-y-0.5 hover:bg-[#ef4136] hover:shadow-[0_14px_40px_rgb(229_53_42/0.5)] active:translate-y-0 active:scale-[0.99]",
                    b.font,
                  )}
                >
                  <span className="text-[21px] font-bold">{b.label}</span>
                  <span className="flex items-center gap-1.5 text-[13px] text-white/85">
                    {b.sub}
                    <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-1" aria-hidden />
                  </span>
                </Link>
              ))}
            </div>
            <p style={rise(6)} className="animate-rise mt-5 text-sm text-white/65">
              {t.heroNote}
            </p>
          </div>

          {/* Call 117: a red button with a slow sonar ripple */}
          <div style={rise(4)} className="animate-rise flex flex-[1_1_320px] flex-col items-center gap-6">
            <div className="relative flex size-[280px] items-center justify-center">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  aria-hidden
                  className="animate-ripple absolute inset-0 rounded-full border border-emergency/50 bg-emergency/[0.06]"
                  style={{ animationDelay: `${i * 0.93}s` }}
                />
              ))}
              <span aria-hidden className="absolute inset-[52px] rounded-full bg-white/[0.04] ring-1 ring-white/10" />
              <a
                href="tel:117"
                aria-label="Call 117, Disaster Management Centre"
                className="relative flex size-[148px] flex-col items-center justify-center gap-1 rounded-full bg-emergency text-white shadow-[0_0_0_8px_rgb(229_53_42/0.18),0_18px_50px_rgb(229_53_42/0.55)] transition-transform duration-200 hover:scale-[1.04] active:scale-[0.98]"
              >
                <Phone className="size-7" aria-hidden />
                <span className="text-[38px] leading-none font-extrabold tracking-tight">117</span>
              </a>
            </div>
            <p className="max-w-[300px] text-center text-[15px] leading-normal text-white/80">
              <strong className="text-white">{t.danger}</strong>
              <br />
              {t.dangerCall}
            </p>
          </div>
        </div>

        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[110px] overflow-hidden">
          <div className="wave wave-back" />
          <div className="wave wave-front" />
        </div>
      </section>

      {/* ---------- Emergency numbers ---------- */}
      <section className="mx-auto max-w-6xl px-6 pt-6">
        <h2 className="mb-5 text-2xl font-bold tracking-tight">{t.emergencyTitle}</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {EMERGENCY.map(({ number, label, icon: Icon }) => (
            <a
              key={number}
              href={`tel:${number}`}
              className="group flex items-center gap-4 rounded-2xl border bg-card/70 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-card"
            >
              <span className="flex size-12 flex-none items-center justify-center rounded-xl bg-accent text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <Icon className="size-[22px]" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-2xl font-bold tracking-tight tabular-nums">{number}</span>
                <span className="block truncate text-[13px] text-muted-foreground">{label}</span>
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* ---------- Rivers right now ---------- */}
      <section id="rivers" className="mx-auto max-w-6xl px-6 pt-16">
        <div className="mb-5 flex flex-wrap items-baseline gap-x-4 gap-y-2">
          <h2 className="text-2xl font-bold tracking-tight">{t.riversTitle}</h2>
          {asOf && (
            <span className="text-sm text-muted-foreground">
              {t.latest} {formatDateTime(asOf)}
            </span>
          )}
          <Link to="/rivers" className="group ml-auto flex items-center gap-1.5 text-[15px] font-semibold text-primary">
            {t.riversAll}
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="grid flex-[1_1_300px] grid-cols-3 gap-3">
            {(["major", "minor", "alert"] as const).map((k) => (
              <div key={k} className="relative flex flex-col justify-between gap-6 overflow-hidden rounded-2xl border bg-card/70 p-[18px]">
                <span aria-hidden className="absolute inset-x-0 top-0 h-0.5" style={{ backgroundColor: GAUGE_STATUS[k].hex, opacity: count(k) ? 1 : 0.25 }} />
                <p className="text-[13px] text-muted-foreground">{GAUGE_STATUS[k].label}</p>
                <p className="mt-2 text-[38px] leading-none font-bold tracking-tight tabular-nums" style={{ color: count(k) ? GAUGE_STATUS[k].text : undefined }}>
                  {stations ? <CountUp value={count(k)} /> : "–"}
                </p>
              </div>
            ))}
          </div>
          <div className="flex-[2_1_520px] rounded-2xl border bg-card/70 px-5 py-2">
            {stations === null &&
              [0, 1, 2].map((i) => (
                <div key={i} className="grid grid-cols-[1.2fr_1.6fr_90px] items-center gap-3.5 border-b py-3.5 last:border-b-0">
                  <Skeleton className="h-8" />
                  <Skeleton className="h-2.5" />
                  <Skeleton className="h-4" />
                </div>
              ))}
            {stations && flooding.length === 0 && (
              <p className="py-5 text-sm text-muted-foreground">No station is at alert level or above.</p>
            )}
            {flooding.slice(0, 4).map((s) => (
              <Link
                to="/rivers"
                key={s.id}
                className="-mx-2 grid grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_90px] items-center gap-3.5 rounded-lg border-b px-2 py-3 transition-colors last:border-b-0 hover:bg-white/[0.03]"
              >
                <span className="min-w-0 font-sans">
                  <strong className="block truncate text-[15px] font-semibold">{s.station}</strong>
                  <span className="block truncate text-[13px] text-muted-foreground">{s.river}</span>
                </span>
                <GaugeBar level={s.latest?.level ?? null} alert={s.alert} minor={s.minor} major={s.major} status={s.status} />
                <span className="text-right text-sm font-semibold tabular-nums" style={{ color: GAUGE_STATUS[s.status].text }}>
                  {s.latest?.level.toFixed(2)} {s.unit}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- How it works: a real sequence, so numbered and joined ---------- */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-28 px-6 pt-16">
        <h2 className="mb-6 text-2xl font-bold tracking-tight">{t.howTitle}</h2>
        <ol className="relative grid gap-3 md:grid-cols-3">
          <span aria-hidden className="absolute top-[42px] right-[16%] left-[16%] hidden h-px bg-gradient-to-r from-primary/0 via-primary/40 to-primary/0 md:block" />
          {t.how.map(([title, body], i) => (
            <li key={title} className="relative rounded-2xl border bg-card/70 p-6">
              <span className="relative flex size-9 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground shadow-[0_0_0_6px_var(--background)]">
                {i + 1}
              </span>
              <h3 className="mt-5 mb-1.5 text-[17px] font-semibold">{title}</h3>
              <p className="text-[15px] leading-relaxed text-muted-foreground">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------- Check a request ---------- */}
      <section className="mx-auto max-w-6xl px-6 pt-16 pb-20">
        <div className="relative flex flex-wrap items-center gap-x-10 gap-y-5 overflow-hidden rounded-3xl border bg-gradient-to-br from-[#12233a] to-card p-8">
          <span aria-hidden className="absolute -top-24 -right-24 size-64 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative flex-[1_1_320px]">
            <h2 className="text-2xl font-bold tracking-tight">{t.checkTitle}</h2>
            <p className="mt-1.5 text-[15px] text-muted-foreground">{t.checkIntro}</p>
          </div>
          <form onSubmit={check} className="relative flex flex-[1_1_420px] gap-2.5">
            <label htmlFor="ref" className="sr-only">
              Reference number
            </label>
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <input
                id="ref"
                value={ref}
                onChange={(e) => setRef(e.target.value)}
                placeholder="A1B2C3D4E5F6"
                className="h-[52px] w-full rounded-xl border border-input bg-background/60 pr-4 pl-11 font-sans text-base tracking-wider uppercase transition-colors outline-none placeholder:text-muted-foreground/60 focus:border-primary focus:bg-background"
              />
            </div>
            <button
              type="submit"
              className="h-[52px] rounded-xl bg-primary px-6 font-semibold text-primary-foreground transition-[transform,filter] hover:brightness-110 active:scale-[0.98]"
            >
              {t.check}
            </button>
          </form>
        </div>
      </section>
    </div>
  )
}
