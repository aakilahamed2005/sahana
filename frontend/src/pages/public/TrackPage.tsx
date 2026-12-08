import { useEffect, useState, type FormEvent } from "react"
import { useSearchParams } from "react-router-dom"
import { Check, MessageSquareWarning, Send } from "lucide-react"
import { fetchFollowup, fetchTrack, submitFollowupReply, type FollowupQuestion, type TrackDetails } from "@/lib/api"
import { formatDateTime, scriptFont } from "@/lib/labels"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/ui-bits"
import { cn } from "@/lib/utils"

export default function TrackPage() {
  const [params, setParams] = useSearchParams()
  const [ref, setRef] = useState(params.get("ref") ?? "")
  const [info, setInfo] = useState<TrackDetails | null>(null)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  const [followup, setFollowup] = useState<FollowupQuestion | null>(null)
  const [replyText, setReplyText] = useState("")
  const [replyBusy, setReplyBusy] = useState(false)
  const [replyError, setReplyError] = useState("")
  const [replySent, setReplySent] = useState(false)

  async function look(id: string) {
    if (!id.trim()) return
    setBusy(true)
    setError("")
    setFollowup(null)
    setReplySent(false)
    setReplyError("")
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

  // Poll while the AI is reading (initial intake or after a follow-up reply).
  useEffect(() => {
    if (!info || (info.ai_status !== "waiting" && info.ai_status !== "processing")) return
    let stop = false
    const timer = setInterval(async () => {
      try {
        const latest = await fetchTrack(info.id)
        if (!stop) setInfo(latest)
      } catch {
        /* keep polling briefly */
      }
    }, 2500)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [info])

  // Fetch the cached follow-up question once AI reading finishes if critical fields are missing.
  useEffect(() => {
    if (!info || info.ai_status !== "done" || !(info.missing_fields && info.missing_fields.length > 0)) {
      setFollowup(null)
      return
    }
    let stop = false
    void fetchFollowup(info.id)
      .then((q) => {
        if (!stop) setFollowup(q.needed && q.question ? q : null)
      })
      .catch(() => {
        if (!stop) setFollowup(null)
      })
    return () => {
      stop = true
    }
  }, [info])

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void look(ref)
  }

  async function onReplySubmit(e: FormEvent) {
    e.preventDefault()
    if (!info || !replyText.trim()) return
    setReplyBusy(true)
    setReplyError("")
    try {
      await submitFollowupReply(info.id, replyText.trim(), followup?.target_field)
      setReplyText("")
      setReplySent(true)
      setFollowup(null)
      setInfo(await fetchTrack(info.id))
    } catch (err) {
      setReplyError(err instanceof Error ? err.message : "Couldn't send your reply. Try again.")
    } finally {
      setReplyBusy(false)
    }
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
    <div className="mx-auto max-w-2xl px-6 pt-12 pb-20">
      <PageHeader title="Check a request" intro="Enter the reference number you got when you sent your request." />

      <form onSubmit={onSubmit} className="flex gap-2">
        <input
          value={ref}
          onChange={(e) => setRef(e.target.value)}
          placeholder="For example A1B2C3D4E5F6"
          className="h-12 min-w-0 flex-1 rounded-xl border border-input bg-card/80 px-4 text-base uppercase tracking-wider tabular-nums outline-none transition-[border-color,box-shadow] focus:border-primary focus:ring-4 focus:ring-ring/15"
          aria-label="Reference number"
        />
        <Button type="submit" className="h-12 rounded-xl px-6" disabled={busy}>
          {busy ? "Checking…" : "Check"}
        </Button>
      </form>
      {error && <p className="animate-in fade-in mt-3 rounded-xl bg-alert-tint px-4 py-2.5 text-sm text-alert-text">{error}</p>}

      {info && (
        <section className="animate-rise mt-6 rounded-2xl border bg-card/80 p-6">
          <p className="text-sm text-muted-foreground">Reference</p>
          <p className="mt-1 text-3xl font-bold tracking-[0.12em] tabular-nums">{info.id.toUpperCase()}</p>
          {info.district && <p className="mt-1 text-sm text-muted-foreground">{info.district} District</p>}

          <ol className="mt-6">
            {steps.map((s, i) => (
              <li key={s.label} className="relative flex gap-3 pb-5 last:pb-0">
                {i < steps.length - 1 && (
                  <span className={cn("absolute top-7 left-[13px] h-[calc(100%-1.5rem)] w-0.5", s.done ? "bg-primary" : "bg-border")} />
                )}
                <span
                  className={cn(
                    "relative flex size-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-500",
                    s.done
                      ? "border-primary bg-primary text-primary-foreground shadow-[0_0_14px_rgb(90_162_255/0.45)]"
                      : "border-border bg-card",
                    !s.done && steps.findIndex((x) => !x.done) === i && "border-primary/60 motion-safe:animate-pulse",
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

          {replySent && (
            <p className="animate-in fade-in mt-5 rounded-xl bg-safe-tint px-4 py-2.5 text-sm text-safe-text">
              Thank you — your update was added to this request and our team is re-checking it.
            </p>
          )}

          {followup?.needed && followup.question && (
            <div className="animate-in fade-in slide-in-from-bottom-2 mt-6 rounded-2xl border border-alert/40 bg-alert-tint p-5">
              <div className="flex items-start gap-2.5">
                <MessageSquareWarning className="mt-0.5 size-5 shrink-0 text-alert-text" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-alert-text">
                    Quick clarification needed
                  </p>
                  <p className={cn("mt-1 text-sm font-medium leading-relaxed text-foreground", scriptFont(followup.language))}>
                    {followup.question}
                  </p>
                </div>
              </div>
              <form onSubmit={onReplySubmit} className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={
                    followup.target_field === "people_count"
                      ? "Enter number of people (e.g. 4)"
                      : "Type your landmark, road, or village..."
                  }
                  className="h-11 min-w-0 flex-1 rounded-xl border border-input bg-background/70 px-3.5 text-sm outline-none transition-[border-color,box-shadow] focus:border-primary focus:ring-4 focus:ring-ring/15"
                  aria-label="Follow-up answer"
                />
                <Button type="submit" className="h-11 gap-1.5 rounded-xl px-5" disabled={replyBusy || !replyText.trim()}>
                  <Send className="size-3.5" aria-hidden />
                  {replyBusy ? "Sending…" : "Send reply"}
                </Button>
              </form>
              {replyError && <p className="mt-2 text-xs text-emergency-text">{replyError}</p>}
            </div>
          )}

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
