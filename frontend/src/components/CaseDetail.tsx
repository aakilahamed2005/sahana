import { useState, type ReactNode } from "react"
import type { Case } from "@/lib/types"
import { HAZARD, LOCATION_CHECK, NEED, VULNERABLE, isReading, languageName, scriptFont, timeAgo } from "@/lib/labels"
import { mediaUrl } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Chip, PriorityBadge } from "./PriorityBadge"

const TEAMS = ["Boat team A", "Boat team B", "Medical van", "Food and water truck"]

const SOURCE: Record<Case["source"], string> = {
  web: "Web app",
  telegram: "Telegram",
  whatsapp_import: "WhatsApp import",
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t px-5 py-4">
      <h3 className="mb-2 text-sm font-semibold text-foreground">{title}</h3>
      {children}
    </section>
  )
}

function Field({ label, children, missing }: { label: string; children: ReactNode; missing?: boolean }) {
  return (
    <div className="grid grid-cols-[112px_1fr] gap-3 py-1 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn(missing && "text-muted-foreground italic")}>{children}</dd>
    </div>
  )
}

function Confidence({ label, value }: { label: string; value: number }) {
  const pct = Math.round(value * 100)
  const color = value >= 0.7 ? "#35c48f" : value >= 0.4 ? "#f6b93b" : "#f0463a"
  return (
    <div className="grid grid-cols-[112px_1fr_40px] items-center gap-3 py-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="h-1.5 overflow-hidden rounded-full bg-secondary">
        <span className="grow-x block h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: color }} />
      </span>
      <span className="text-right text-xs tabular-nums text-muted-foreground">{pct}%</span>
    </div>
  )
}

function LocationCheckBox({ c }: { c: Case }) {
  if (!c.location_check) return null
  const check = LOCATION_CHECK[c.location_check]
  const styles = {
    ok: "bg-safe-tint text-safe-text",
    info: "bg-accent text-accent-foreground",
    warn: "bg-alert-tint text-alert-text",
  }[check.tone]
  const km = c.location_distance_km
  return (
    <div className={cn("rounded-md px-3 py-2 text-sm", styles)}>
      <p className="font-semibold">
        {check.title}
        {km !== null && ["match", "nearby", "differs"].includes(c.location_check) && (
          <span className="font-normal">, {km < 1 ? "under 1" : km.toFixed(km < 10 ? 1 : 0)} km apart</span>
        )}
      </p>
      <p className="mt-0.5 text-xs leading-relaxed opacity-90">{check.detail}</p>
    </div>
  )
}

function PhoneLine({ label, phone }: { label: string; phone: string }) {
  const [shown, setShown] = useState(false)
  return (
    <Field label={label}>
      {shown ? (
        <a href={`tel:${phone}`} className="font-medium tabular-nums text-primary hover:underline">
          {phone}
        </a>
      ) : (
        <span className="tabular-nums">
          {maskPhone(phone)}{" "}
          <button type="button" onClick={() => setShown(true)} className="ml-1 text-xs text-primary underline underline-offset-2">
            Show and call
          </button>
        </span>
      )}
    </Field>
  )
}

/** Who sent it and how to reach them. Numbers stay hidden until a coordinator chooses to call. */
function ContactSection({ c }: { c: Case }) {
  if (!c.reporter_name && !c.reporter_phone && !c.callback_number) return null
  return (
    <Section title="Contact">
      {c.for_someone_else && (
        <p className="mb-2 rounded bg-accent px-2 py-1.5 text-xs text-primary">
          Sent by someone asking for help for another person
        </p>
      )}
      <dl>
        {c.reporter_name && <Field label={c.for_someone_else ? "Sent by" : "Name"}>{c.reporter_name}</Field>}
        {c.reporter_phone && <PhoneLine label={c.for_someone_else ? "Sender's phone" : "Phone"} phone={c.reporter_phone} />}
        {c.for_someone_else && c.contact_name && <Field label="Needs help">{c.contact_name}</Field>}
        {c.for_someone_else && c.contact_phone && <PhoneLine label="Their phone" phone={c.contact_phone} />}
        {!c.reporter_phone && c.callback_number && <PhoneLine label="Phone in message" phone={c.callback_number} />}
        {c.district && <Field label="District">{c.district}</Field>}
        {c.address_text && <Field label="Address given">{c.address_text}</Field>}
      </dl>
    </Section>
  )
}

function maskPhone(n: string): string {
  return n.length > 4 ? `${"•".repeat(n.length - 3)}${n.slice(-3)}` : "•••"
}

const list = (items: string[]) => (items.length ? items.join(", ") : null)

interface Props {
  c: Case | undefined
  onAssign: (id: string, team: string) => Promise<void>
  onRetry: (id: string) => Promise<void>
  onResolve: (id: string) => Promise<void>
}

export function CaseDetail({ c, onAssign, onRetry, onResolve }: Props) {
  const [team, setTeam] = useState(TEAMS[0])
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState("")

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setActionError("")
    try {
      await action()
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "That didn't work. Try again.")
    } finally {
      setBusy(false)
    }
  }

  if (!c) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-center text-sm text-muted-foreground">
        Select a case in the queue or on the map to see its details.
      </div>
    )
  }

  const font = scriptFont(c.language)
  const reading = isReading(c)
  const failed = c.ai_status === "failed"
  const audio = c.media_urls.find((u) => /\.(ogg|oga|opus|mp3|wav|m4a|aac|webm)(\?|$)/i.test(u))
  const photo = c.media_urls.find((u) => /\.(jpe?g|png|webp)(\?|$)/i.test(u))

  const vulnerable = list(c.vulnerable.map((v) => VULNERABLE[v]))
  const medical = list(c.medical_needs)
  const hazards = list(c.hazards.map((h) => HAZARD[h]))
  const needs = list(c.needs.map((n) => NEED[n]))

  return (
    <div className="pb-6">
      {/* Header */}
      <div className="px-5 pt-5 pb-4">
        <div className="mb-3 flex items-center gap-2">
          {reading ? (
            <span className="inline-flex items-center gap-1.5 rounded bg-secondary px-1.5 py-0.5 text-xs font-semibold text-muted-foreground">
              <span className="reading-dot size-1.5 rounded-full bg-primary" />
              {c.ai_status === "processing" ? "AI is reading" : "Waiting for AI"}
            </span>
          ) : (
            <PriorityBadge priority={c.priority} />
          )}
          <span className="text-xs text-muted-foreground">{timeAgo(c.created_at)}</span>
          <span className="ml-auto font-medium text-xs tabular-nums text-muted-foreground">{c.id.toUpperCase()}</span>
        </div>
        {reading && (
          <p className="text-sm leading-relaxed text-muted-foreground">
            The AI hasn't read this message yet{c.attempts > 0 ? ` (tried ${c.attempts} times, Gemini was busy)` : ""}.
            You can read the original below and assign a team now if it's clear.
          </p>
        )}
        {failed && (
          <div className="rounded-md bg-emergency-tint px-3 py-2.5 text-sm text-emergency-text">
            <p className="font-semibold">The AI couldn't read this message. Please read it yourself.</p>
            {c.ai_error && <p className="mt-1 text-xs opacity-80">{c.ai_error}</p>}
            <Button
              variant="outline"
              className="mt-2 h-8 bg-card"
              disabled={busy}
              onClick={() => run(() => onRetry(c.id))}
            >
              Try the AI again
            </Button>
          </div>
        )}
        {c.summary_en && <p className="text-base font-semibold leading-snug">{c.summary_en}</p>}
        {c.summary_local && c.summary_local !== c.summary_en && (
          <p className={cn("mt-1.5 text-sm leading-relaxed text-muted-foreground", font)}>{c.summary_local}</p>
        )}
        {c.reasons.length > 0 && !failed && !reading && (
          <div className="mt-3 flex flex-wrap items-center gap-1">
            <span className="mr-1 text-xs text-muted-foreground">Ranked by</span>
            {c.reasons.map((r) => (
              <Chip key={r}>{r}</Chip>
            ))}
          </div>
        )}
      </div>

      {/* Dispatch first: it's the action this screen exists for */}
      <div className="mx-5 mb-4 rounded-md border bg-card p-3">
        {c.status === "resolved" ? (
          <p className="text-sm">
            Helped by <span className="font-semibold">{c.assigned_team ?? "a team"}</span>
          </p>
        ) : c.status === "assigned" ? (
          <div className="flex items-center gap-2">
            <p className="flex-1 text-sm">
              Assigned to <span className="font-semibold">{c.assigned_team}</span>
            </p>
            <Button variant="outline" className="h-8" disabled={busy} onClick={() => run(() => onResolve(c.id))}>
              Mark as helped
            </Button>
          </div>
        ) : (
          <div className="flex gap-2">
            <select
              value={team}
              onChange={(e) => setTeam(e.target.value)}
              aria-label="Team to assign"
              className="h-9 flex-1 rounded-md border border-input bg-background px-2 text-sm"
            >
              {TEAMS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <Button className="h-9" disabled={busy} onClick={() => run(() => onAssign(c.id, team))}>
              Assign team
            </Button>
          </div>
        )}
        {actionError && <p className="mt-2 text-xs text-emergency-text">{actionError}</p>}
      </div>

      <ContactSection c={c} />

      {(audio || photo) && (
        <Section title="Attachments">
          {audio && <audio controls src={mediaUrl(audio)} className="mb-2 w-full" />}
          {photo && (
            <img src={mediaUrl(photo)} alt="Photo sent with the request" className="max-h-56 w-full rounded-md object-cover" />
          )}
        </Section>
      )}

      {c.transcript_original && (
        <Section title={c.language ? `Original message in ${languageName(c.language)}` : "Original message"}>
          <p className={cn("border-l-2 border-primary/40 pl-3 text-sm leading-relaxed", font)}>
            {c.transcript_original}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">Received through {SOURCE[c.source]}</p>
        </Section>
      )}

      {c.ai_status === "done" && (<>
      <Section title="Location">
        <LocationCheckBox c={c} />
        <dl className="mt-2">
          <Field label="In the message" missing={!c.location_text}>
            <span className={font}>{c.location_text || "No place named"}</span>
          </Field>
          {c.located_name && <Field label="Found on map">{c.located_name}</Field>}
          <Field label="Pin from" missing={!c.location_source}>
            {c.location_source === "message"
              ? "The place in the message"
              : c.location_source === "gps"
                ? "The sender's phone GPS"
                : "Nothing yet"}
          </Field>
        </dl>
      </Section>

      <Section title="What the AI understood">
        <dl>
          <Field label="People" missing={c.people_count === null}>
            {c.people_count ?? "Not stated"}
          </Field>
          <Field label="Vulnerable" missing={!vulnerable}>{vulnerable ?? "None stated"}</Field>
          <Field label="Medical" missing={!medical}>{medical ?? "None stated"}</Field>
          <Field label="Hazards" missing={!hazards}>{hazards ?? "None stated"}</Field>
          <Field label="Needs" missing={!needs}>{needs ?? "None stated"}</Field>
          {c.water_depth && <Field label="Water depth">{c.water_depth}</Field>}
          <Field label="Callback" missing={!c.callback_number}>
            {c.callback_number ? maskPhone(c.callback_number) : "Not given"}
          </Field>
        </dl>
        {c.missing_fields.length > 0 && (
          <p className="mt-2 rounded bg-alert-tint px-2 py-1.5 text-xs text-alert-text">
            Ask the sender for: {c.missing_fields.join(", ").replaceAll("_", " ")}
          </p>
        )}
      </Section>

      <Section title="How sure the AI is">
        <Confidence label="Location" value={c.location_confidence || c.confidence.location} />
        <Confidence label="People count" value={c.confidence.people_count} />
        <Confidence label="Medical needs" value={c.confidence.medical_needs} />
        {c.image_flag && <p className="mt-2 text-xs text-muted-foreground">Photo: {c.image_flag}. Advice only.</p>}
      </Section>
      </>)}
    </div>
  )
}
