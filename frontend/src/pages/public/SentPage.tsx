import { useEffect, useState } from "react"
import { Link, useLocation, useParams } from "react-router-dom"
import { Check } from "lucide-react"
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
    <div className={cn("mx-auto max-w-2xl px-6 pt-10 pb-16", font)}>
      <section className="rounded-[20px] border bg-card p-8">
        <span className="flex size-14 items-center justify-center rounded-full bg-safe-tint text-safe">
          <Check className="size-7" strokeWidth={2.5} aria-hidden />
        </span>
        <h1 className="mt-5 text-3xl font-bold">{t.doneTitle}</h1>

        <p className="mt-6 text-sm text-muted-foreground">{t.refLabel}</p>
        <p className="mt-1 font-sans text-[40px] font-bold tracking-[0.12em]">{id.toUpperCase()}</p>
        <p className="mt-1 text-sm text-muted-foreground">{t.refHint}</p>

        <ol className="mt-7 space-y-3.5">
          {steps.map((s, i) => (
            <li key={s} className="flex items-start gap-3.5 text-[15px]">
              <span className="flex size-7 flex-none items-center justify-center rounded-full bg-accent text-[13px] font-bold text-primary">
                {i + 1}
              </span>
              <span className="pt-0.5">{s}</span>
            </li>
          ))}
        </ol>

        <div className="mt-7 border-t pt-5">
          {understood ? (
            <>
              <p className="mb-2 text-[15px] font-semibold">{t.understood}</p>
              <p className={cn("border-l-[3px] border-primary/40 pl-3.5 text-[15px] leading-relaxed", scriptFont(info?.language ?? null))}>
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
          <Link to={`/track?ref=${id}`} className="flex h-12 items-center rounded-xl bg-primary px-[22px] font-semibold text-white hover:bg-action-dark">
            {t.track}
          </Link>
          <Link to="/request" className="flex h-12 items-center rounded-xl border-[1.5px] px-[22px] font-medium hover:bg-secondary">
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
