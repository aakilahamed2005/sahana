import { useEffect, useState } from "react"
import { Link, useLocation, useParams } from "react-router-dom"
import { Check, Copy } from "lucide-react"
import type { TrackInfo } from "@/lib/types"
import { fetchTrack } from "@/lib/api"
import { STRINGS } from "@/lib/i18n"
import { useLang } from "@/lib/lang"
import { scriptFont } from "@/lib/labels"
import { cn } from "@/lib/utils"

/** Shown right after a request is sent: the reference number, what happens next, and what we understood. */
export default function SentPage() {
  const { id = "" } = useParams()
  const { state } = useLocation() as { state: { phone?: string } | null }
  const { lang } = useLang()
  const t = STRINGS[lang]
  const font = scriptFont(lang)
  const [info, setInfo] = useState<TrackInfo | null>(null)
  const [copied, setCopied] = useState(false)

  function copyRef() {
    void navigator.clipboard?.writeText(id.toUpperCase()).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  // The AI reads the request in the background; check back for a couple of minutes.
  useEffect(() => {
    let tries = 0
    let stop = false
    const tick = async () => {
      tries += 1
      try {
        const latest = await fetchTrack(id)
        if (stop) return
        setInfo(latest)
        if (latest.ai_status === "done" || latest.ai_status === "failed") return
      } catch {
        /* keep trying for a while */
      }
      if (tries < 40 && !stop) setTimeout(tick, 3000)
    }
    void tick()
    return () => {
      stop = true
    }
  }, [id])

  const phone = state?.phone
  const steps = [t.next1, phone ? t.next2.replace("{phone}", phone) : t.next2.replace(" {phone}", ""), t.next3]
  const understood = info?.ai_status === "done" ? info.summary_local || info.summary_en : ""

  return (
    <div className={cn("mx-auto max-w-2xl px-6 pt-12 pb-20", font)}>
      <section className="animate-rise relative overflow-hidden rounded-3xl border bg-card/80 p-8">
        <span aria-hidden className="absolute -top-20 -right-20 size-56 rounded-full bg-safe/10 blur-3xl" />
        <span className="relative flex size-14 items-center justify-center">
          <span aria-hidden className="animate-ripple absolute inset-0 rounded-full bg-safe/30 [animation-iteration-count:2]" />
          <span className="animate-in zoom-in-50 relative flex size-14 items-center justify-center rounded-full bg-safe text-[#04101e] duration-500">
            <Check className="size-7" strokeWidth={3} aria-hidden />
          </span>
        </span>
        <h1 className="relative mt-6 text-3xl font-extrabold tracking-tight">{t.doneTitle}</h1>

        <div className="relative mt-6 rounded-2xl border border-primary/25 bg-accent p-5">
          <p className="text-sm text-muted-foreground">{t.refLabel}</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <p className="font-sans text-[36px] font-bold tracking-[0.12em] tabular-nums sm:text-[40px]">{id.toUpperCase()}</p>
            <button
              type="button"
              onClick={copyRef}
              className="ml-auto flex items-center gap-1.5 rounded-lg border border-primary/30 px-3 py-1.5 font-sans text-sm text-accent-foreground transition-colors hover:bg-primary/15"
            >
              {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{t.refHint}</p>
        </div>

        <ol className="mt-7 space-y-3.5">
          {steps.map((s, i) => (
            <li key={s} className="flex items-start gap-3.5 text-[15px]">
              <span className="flex size-7 flex-none items-center justify-center rounded-full bg-accent text-[13px] font-bold text-accent-foreground ring-1 ring-primary/30">
                {i + 1}
              </span>
              <span className="pt-0.5">{s}</span>
            </li>
          ))}
        </ol>

        <div className="relative mt-7 border-t pt-5">
          {understood ? (
            <>
              <p className="mb-2 text-[15px] font-semibold">{t.understood}</p>
              <p className={cn("animate-in fade-in border-l-[3px] border-primary/50 pl-3.5 text-[15px] leading-relaxed", scriptFont(info?.language ?? null))}>
                {understood}
              </p>
            </>
          ) : (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              {info?.ai_status !== "failed" && <span className="reading-dot size-1.5 flex-none rounded-full bg-primary" />}
              {t.reading}
            </p>
          )}
        </div>

        <div className="mt-7 flex flex-wrap gap-2.5">
          <Link to={`/track?ref=${id}`} className="flex h-12 items-center rounded-xl bg-primary px-[22px] font-semibold text-primary-foreground transition-[filter,transform] hover:brightness-110 active:scale-[0.98]">
            {t.track}
          </Link>
          <Link to="/request" className="flex h-12 items-center rounded-xl border px-[22px] font-medium transition-colors hover:bg-secondary">
            {t.another}
          </Link>
        </div>
      </section>
      <p className="mt-5 text-center text-sm">
        <a href="tel:117" className="font-semibold text-emergency-text hover:underline">
          {t.emergency}
        </a>
      </p>
    </div>
  )
}
