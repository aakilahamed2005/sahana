import { useEffect, useState, type FormEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Flame, Phone, Plus, Shield, Waves } from "lucide-react"
import type { Station } from "@/lib/types"
import { fetchStations } from "@/lib/api"
import { LANDING } from "@/lib/i18n"
import { useLang } from "@/lib/lang"
import { GAUGE_STATUS, formatDateTime, scriptFont } from "@/lib/labels"
import { GaugeBar } from "@/components/GaugeBar"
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

  function check(e: FormEvent) {
    e.preventDefault()
    if (ref.trim()) navigate(`/track?ref=${encodeURIComponent(ref.trim())}`)
  }

  return (
    <div className={font}>
      {/* Hero over the flood picture; it scrolls slower than the page (see .hero-parallax) */}
      <section className="hero-parallax relative">
        <div className="absolute inset-0 bg-navy/60" aria-hidden />
        <div className="relative mx-auto flex max-w-6xl flex-wrap items-center gap-14 px-6 pt-[172px] pb-24 text-white">
          <div className="min-w-0 flex-[999_1_560px]">
            <h1 className="text-4xl leading-[1.08] font-bold tracking-tight sm:text-[54px]">{t.heroTitle}</h1>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-white/85">{t.heroIntro}</p>

            <div className="mt-9 grid max-w-2xl gap-3 sm:grid-cols-3">
              {HELP_BUTTONS.map((b) => (
                <Link
                  key={b.lang}
                  to={`/request?lang=${b.lang}`}
                  onClick={() => setLang(b.lang)}
                  className={cn(
                    "flex flex-col gap-0.5 rounded-2xl bg-emergency px-[18px] pt-[18px] pb-4 text-white transition-colors hover:bg-emergency-dark",
                    b.font,
                  )}
                >
                  <span className="text-[21px] font-bold">{b.label}</span>
                  <span className="text-[13px] opacity-90">{b.sub}</span>
                </Link>
              ))}
            </div>
            <p className="mt-4 text-sm text-white/80">{t.heroNote}</p>
          </div>

          {/* Call 117 at the centre of the rings */}
          <div className="flex flex-[1_1_340px] flex-col items-center gap-[18px]">
            <div className="flex size-[300px] items-center justify-center rounded-full bg-white/[0.08]">
              <div className="flex size-[228px] items-center justify-center rounded-full bg-white/[0.14]">
                <a
                  href="tel:117"
                  aria-label="Call 117, Disaster Management Centre"
                  className="flex size-[152px] flex-col items-center justify-center gap-0.5 rounded-full bg-emergency text-white hover:bg-emergency-dark"
                >
                  <Phone className="size-[30px]" aria-hidden />
                  <span className="text-[34px] leading-none font-bold">117</span>
                </a>
              </div>
            </div>
            <p className="max-w-[300px] text-center text-[15px] leading-normal">
              <strong>{t.danger}</strong>
              <br />
              {t.dangerCall}
            </p>
          </div>
        </div>
      </section>

      {/* Emergency numbers */}
      <section className="mx-auto max-w-6xl px-6 pt-12">
        <h2 className="mb-5 text-[22px] font-semibold">{t.emergencyTitle}</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {EMERGENCY.map(({ number, label, icon: Icon }) => (
            <a
              key={number}
              href={`tel:${number}`}
              className="group flex items-center gap-3.5 rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40"
            >
              <span className="flex size-12 flex-none items-center justify-center rounded-full bg-primary text-white transition-colors group-hover:bg-navy">
                <Icon className="size-[22px]" aria-hidden />
              </span>
              <span>
                <span className="block text-[22px] font-bold">{number}</span>
                <span className="text-[13px] text-muted-foreground">{label}</span>
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* Rivers right now */}
      <section id="rivers" className="mx-auto max-w-6xl px-6 pt-12">
        <div className="mb-5 flex flex-wrap items-baseline gap-x-4 gap-y-2">
          <h2 className="text-[22px] font-semibold">{t.riversTitle}</h2>
          {asOf && (
            <span className="text-sm text-muted-foreground">
              {t.latest} {formatDateTime(asOf)}
            </span>
          )}
          <Link to="/rivers" className="ml-auto text-[15px] font-semibold text-primary hover:underline">
            {t.riversAll}
          </Link>
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="grid flex-[1_1_300px] grid-cols-3 gap-3">
            {(["major", "minor", "alert"] as const).map((k) => (
              <div key={k} className="rounded-2xl border bg-card p-[18px]">
                <p className="text-[13px] text-muted-foreground">{GAUGE_STATUS[k].label}</p>
                <p className="mt-1.5 text-[34px] font-bold" style={{ color: count(k) ? GAUGE_STATUS[k].text : undefined }}>
                  {stations ? count(k) : "–"}
                </p>
              </div>
            ))}
          </div>
          <div className="flex-[2_1_520px] rounded-2xl border bg-card px-[18px] py-1.5">
            {stations && flooding.length === 0 && (
              <p className="py-4 text-sm text-muted-foreground">No station is at alert level or above.</p>
            )}
            {flooding.slice(0, 4).map((s) => (
              <div
                key={s.id}
                className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_90px] items-center gap-3.5 border-b py-3 last:border-b-0"
              >
                <span className="min-w-0 font-sans">
                  <strong className="block truncate text-[15px] font-semibold">{s.station}</strong>
                  <span className="block truncate text-[13px] text-muted-foreground">{s.river}</span>
                </span>
                <GaugeBar level={s.latest?.level ?? null} alert={s.alert} minor={s.minor} major={s.major} status={s.status} />
                <span className="text-right text-sm font-semibold" style={{ color: GAUGE_STATUS[s.status].text }}>
                  {s.latest?.level.toFixed(2)} {s.unit}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works: a real sequence, so numbered */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-28 px-6 pt-14">
        <h2 className="mb-5 text-[22px] font-semibold">{t.howTitle}</h2>
        <ol className="grid gap-3 md:grid-cols-3">
          {t.how.map(([title, body], i) => (
            <li key={title} className="rounded-2xl border bg-card p-[22px]">
              <span className="flex size-9 items-center justify-center rounded-full bg-accent font-bold text-primary">{i + 1}</span>
              <h3 className="mt-4 mb-1.5 text-[17px] font-semibold">{title}</h3>
              <p className="text-[15px] leading-relaxed text-muted-foreground">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Check a request */}
      <section className="mx-auto max-w-6xl px-6 pt-14 pb-16">
        <div className="flex flex-wrap items-center gap-x-10 gap-y-5 rounded-[18px] border bg-card p-7">
          <div className="flex-[1_1_320px]">
            <h2 className="text-[22px] font-semibold">{t.checkTitle}</h2>
            <p className="mt-1.5 text-[15px] text-muted-foreground">{t.checkIntro}</p>
          </div>
          <form onSubmit={check} className="flex flex-[1_1_420px] gap-2.5">
            <label htmlFor="ref" className="sr-only">
              Reference number
            </label>
            <input
              id="ref"
              value={ref}
              onChange={(e) => setRef(e.target.value)}
              placeholder="A1B2C3D4E5F6"
              className="h-[50px] min-w-0 flex-1 rounded-xl border border-input bg-card px-4 font-sans text-base tracking-wider uppercase outline-none focus:border-primary"
            />
            <button
              type="submit"
              className="h-[50px] rounded-xl border-[1.5px] border-primary px-[22px] font-semibold text-primary hover:bg-accent"
            >
              {t.check}
            </button>
          </form>
        </div>
      </section>
    </div>
  )
}
