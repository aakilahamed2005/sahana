import { useEffect, useState, type FormEvent } from "react"
import { useSearchParams } from "react-router-dom"
import { Check } from "lucide-react"
import type { TrackInfo } from "@/lib/types"
import { fetchTrack } from "@/lib/api"
import { formatDateTime, scriptFont } from "@/lib/labels"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/ui-bits"
import { cn } from "@/lib/utils"

export default function TrackPage() {
  const [params, setParams] = useSearchParams()
  const [ref, setRef] = useState(params.get("ref") ?? "")
  const [info, setInfo] = useState<TrackInfo | null>(null)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  async function look(id: string) {
    if (!id.trim()) return
    setBusy(true)
    setError("")
    try {
      setInfo(await fetchTrack(id))
      setParams({ ref: id.trim().toLowerCase() }, { replace: true })
    } catch (e) {
      setInfo(null)
      setError(e instanceof Error ? e.message : "Couldn't check that number.")
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    const r = params.get("ref")
    if (r) void look(r)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void look(ref)
  }

  const steps = info
    ? [
        { label: "Request received", done: true, note: formatDateTime(info.created_at) },
        {
          label: "Read by our team",
          done: info.ai_status === "done" || info.ai_status === "failed",
          note: info.ai_status === "waiting" || info.ai_status === "processing" ? "In progress" : undefined,
        },
        {
          label: "Team sent",
          done: info.status === "assigned" || info.status === "resolved",
          note: info.assigned_team ?? undefined,
        },
        { label: "Help reached you", done: info.status === "resolved" },
      ]
    : []

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader title="Check a request" intro="Enter the reference number you got when you sent your request." />

      <form onSubmit={onSubmit} className="flex gap-2">
        <input
          value={ref}
          onChange={(e) => setRef(e.target.value)}
          placeholder="For example A1B2C3D4E5F6"
          className="h-11 min-w-0 flex-1 rounded-md border border-input bg-card px-3 text-base uppercase tracking-wider tabular-nums outline-none focus:border-primary focus:ring-2 focus:ring-ring/20"
          aria-label="Reference number"
        />
        <Button type="submit" className="h-11 px-5" disabled={busy}>
          {busy ? "Checking…" : "Check"}
        </Button>
      </form>
      {error && <p className="mt-3 rounded-md bg-[#faf2d6] px-3 py-2 text-sm text-[#7d5e00]">{error}</p>}

      {info && (
        <section className="mt-6 rounded-xl border bg-card p-5">
          <p className="text-sm text-muted-foreground">Reference</p>
          <p className="text-2xl font-bold tracking-[0.12em] tabular-nums">{info.id.toUpperCase()}</p>
          {info.district && <p className="mt-1 text-sm text-muted-foreground">{info.district} District</p>}

          <ol className="mt-6">
            {steps.map((s, i) => (
              <li key={s.label} className="relative flex gap-3 pb-5 last:pb-0">
                {i < steps.length - 1 && (
                  <span className={cn("absolute top-7 left-[13px] h-[calc(100%-1.5rem)] w-0.5", s.done ? "bg-primary" : "bg-border")} />
                )}
                <span
                  className={cn(
                    "relative flex size-7 shrink-0 items-center justify-center rounded-full border-2",
                    s.done ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card",
                  )}
                >
                  {s.done && <Check className="size-4" aria-hidden />}
                </span>
                <span className="pt-0.5">
                  <span className={cn("block text-sm", s.done ? "font-semibold" : "text-muted-foreground")}>{s.label}</span>
                  {s.note && <span className="block text-xs text-muted-foreground">{s.note}</span>}
                </span>
              </li>
            ))}
          </ol>

          {(info.summary_local || info.summary_en) && (
            <div className="mt-6 border-t pt-4">
              <p className="mb-1 text-sm font-semibold">What we understood</p>
              <p className={cn("text-sm leading-relaxed", scriptFont(info.language))}>{info.summary_local || info.summary_en}</p>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
