import { useEffect, useRef, useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { Camera, Check, Crosshair, Mic, Minus, Plus, Square, X } from "lucide-react"
import type { Case, Need, PublicStats, Station, Vulnerable, WaterLevel } from "@/lib/types"
import { fetchCase, fetchPublicStats, fetchStations, submitHelpRequest } from "@/lib/api"
import { DISTRICTS, STRINGS, looksLikePhone, type UiLang } from "@/lib/i18n"
import { GAUGE_STATUS, formatDateTime, scriptFont } from "@/lib/labels"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const WATER: { id: WaterLevel; fill: number }[] = [
  { id: "ankle", fill: 12 },
  { id: "knee", fill: 32 },
  { id: "waist", fill: 52 },
  { id: "chest", fill: 74 },
  { id: "roof", fill: 100 },
]
const VULNERABLE: Vulnerable[] = ["elderly", "child", "infant", "pregnant", "disabled"]
const NEEDS: Need[] = ["rescue", "medicine", "food", "water", "shelter"]
const MAX_PHOTOS = 4

const RECORD_FORMATS = [
  { mime: "audio/ogg;codecs=opus", ext: "ogg" },
  { mime: "audio/webm;codecs=opus", ext: "webm" },
  { mime: "audio/mp4", ext: "m4a" },
]

type Gps = { lat: number; lng: number } | null

export default function RequestHelpPage() {
  const [lang, setLang] = useState<UiLang>("si")
  const t = STRINGS[lang]
  const font = scriptFont(lang)

  // Where
  const [gps, setGps] = useState<Gps>(null)
  const [locating, setLocating] = useState(false)
  const [gpsError, setGpsError] = useState(false)
  const [address, setAddress] = useState("")
  const [district, setDistrict] = useState("")
  // What
  const [water, setWater] = useState<WaterLevel | null>(null)
  const [people, setPeople] = useState<number | null>(null)
  const [vulnerable, setVulnerable] = useState<Vulnerable[]>([])
  const [needs, setNeeds] = useState<Need[]>([])
  const [description, setDescription] = useState("")
  const [voice, setVoice] = useState<{ blob: Blob; name: string } | null>(null)
  const [photos, setPhotos] = useState<{ file: File; url: string }[]>([])
  const [recording, setRecording] = useState(false)
  const [micError, setMicError] = useState(false)
  // Contact
  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [forOther, setForOther] = useState(false)
  const [otherName, setOtherName] = useState("")
  const [otherPhone, setOtherPhone] = useState("")
  const [consent, setConsent] = useState(false)
  // Submit
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Case | null>(null)

  const recorder = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])

  useEffect(() => () => recorder.current?.stream.getTracks().forEach((tr) => tr.stop()), [])
  // Release photo previews only when leaving the page (removing one releases it right away).
  const photosRef = useRef(photos)
  photosRef.current = photos
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), [])

  // After sending, check back so the sender sees what was understood, in their language.
  useEffect(() => {
    if (!result || result.ai_status === "done" || result.ai_status === "failed") return
    let tries = 0
    const timer = setInterval(async () => {
      tries += 1
      try {
        const latest = await fetchCase(result.id)
        if (latest.ai_status === "done" || latest.ai_status === "failed" || tries > 40) {
          setResult(latest)
          clearInterval(timer)
        }
      } catch {
        if (tries > 40) clearInterval(timer)
      }
    }, 3000)
    return () => clearInterval(timer)
  }, [result])

  function locate() {
    if (!navigator.geolocation) {
      setGpsError(true)
      return
    }
    setLocating(true)
    setGpsError(false)
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setGps({ lat: p.coords.latitude, lng: p.coords.longitude })
        setLocating(false)
      },
      () => {
        setGpsError(true)
        setLocating(false)
      },
      { timeout: 10000, enableHighAccuracy: true },
    )
  }

  async function toggleRecording() {
    if (recording) {
      recorder.current?.stop()
      return
    }
    setMicError(false)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const choice = RECORD_FORMATS.find((f) => MediaRecorder.isTypeSupported(f.mime))
      const rec = choice ? new MediaRecorder(stream, { mimeType: choice.mime }) : new MediaRecorder(stream)
      chunks.current = []
      rec.ondataavailable = (e) => chunks.current.push(e.data)
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop())
        setVoice({
          blob: new Blob(chunks.current, { type: rec.mimeType || choice?.mime || "audio/webm" }),
          name: `voice.${choice?.ext ?? "webm"}`,
        })
        setRecording(false)
      }
      recorder.current = rec
      rec.start()
      setRecording(true)
    } catch {
      setMicError(true)
    }
  }

  function addPhotos(list: FileList | null) {
    if (!list) return
    const room = MAX_PHOTOS - photos.length
    const added = Array.from(list)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, room)
      .map((file) => ({ file, url: URL.createObjectURL(file) }))
    setPhotos((prev) => [...prev, ...added])
  }

  function validate(): string[] {
    const errs: string[] = []
    if (!gps && !district && !address.trim()) errs.push(t.errWhere)
    if (!water && needs.length === 0 && vulnerable.length === 0 && !people && !description.trim() && !voice && photos.length === 0)
      errs.push(t.errWhat)
    if (!name.trim()) errs.push(t.errName)
    if (!looksLikePhone(phone)) errs.push(t.errPhone)
    if (!consent) errs.push(t.errConsent)
    return errs
  }

  async function send() {
    const errs = validate()
    setErrors(errs)
    if (errs.length) return
    setBusy(true)
    try {
      const files = [
        ...(voice ? [voice] : []),
        ...photos.map((p) => ({ blob: p.file as Blob, name: p.file.name })),
      ]
      const c = await submitHelpRequest({
        reporterName: name.trim(),
        reporterPhone: phone.trim(),
        forSomeoneElse: forOther,
        contactName: otherName.trim() || undefined,
        contactPhone: otherPhone.trim() || undefined,
        addressText: address.trim() || undefined,
        district: district || undefined,
        lat: gps?.lat,
        lng: gps?.lng,
        waterLevel: water,
        peopleCount: people,
        vulnerable,
        needs,
        description,
        consent,
        files,
      })
      setResult(c)
      window.scrollTo({ top: 0 })
    } catch (e) {
      setErrors([e instanceof Error ? e.message : "Couldn't send. Check your connection and try again."])
    } finally {
      setBusy(false)
    }
  }

  function reset() {
    setGps(null)
    setAddress("")
    setDistrict("")
    setWater(null)
    setPeople(null)
    setVulnerable([])
    setNeeds([])
    setDescription("")
    setVoice(null)
    setPhotos([])
    setForOther(false)
    setOtherName("")
    setOtherPhone("")
    setErrors([])
    setResult(null)
  }

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:py-8">
      <div className="min-w-0">
        {/* Language first: someone in a flood shouldn't have to read English to find it */}
        <div className="mb-6 inline-grid grid-cols-3 rounded-lg border bg-card p-1" role="radiogroup" aria-label="Language">
          {(["si", "ta", "en"] as const).map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={lang === l}
              onClick={() => setLang(l)}
              className={cn(
                "rounded-md px-4 py-1.5 text-sm transition-colors",
                lang === l ? "bg-primary font-semibold text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                scriptFont(l),
              )}
            >
              {STRINGS[l].langName}
            </button>
          ))}
        </div>

        {result ? (
          <Confirmation result={result} lang={lang} phone={phone} onAnother={reset} />
        ) : (
          <div className={font}>
            <h1 className="text-3xl font-bold leading-tight tracking-tight">{t.pageTitle}</h1>
            <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{t.pageIntro}</p>
            <p className="mt-3 rounded-md bg-[#fbe7e5] px-3 py-2 text-sm font-medium text-[#a3170e]">{t.emergency}</p>

            <div className="mt-8 space-y-6">
              {/* 1. Where */}
              <Step n={1} title={t.whereTitle}>
                <div className="flex flex-wrap items-center gap-3">
                  {gps ? (
                    <span className="inline-flex items-center gap-2 rounded-md bg-[#e3f1ef] px-3 py-2 text-sm text-[#2b6560]">
                      <Check className="size-4" aria-hidden />
                      {t.locationSet}
                      <span className="tabular-nums opacity-70">
                        {gps.lat.toFixed(4)}, {gps.lng.toFixed(4)}
                      </span>
                      <button type="button" onClick={() => setGps(null)} className="ml-1 underline underline-offset-2">
                        {t.remove}
                      </button>
                    </span>
                  ) : (
                    <Button type="button" variant="outline" className="h-10" onClick={locate} disabled={locating}>
                      <Crosshair className="size-4" aria-hidden />
                      {locating ? t.locating : t.useLocation}
                    </Button>
                  )}
                </div>
                {gpsError && <p className="mt-2 text-sm text-[#7d5e00]">{t.locationFailed}</p>}

                <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
                  <Field label={t.address} hint={t.addressHint}>
                    <input value={address} onChange={(e) => setAddress(e.target.value)} className={inputCls} maxLength={300} />
                  </Field>
                  <Field label={t.district}>
                    <select value={district} onChange={(e) => setDistrict(e.target.value)} className={inputCls}>
                      <option value="">{t.chooseDistrict}</option>
                      {DISTRICTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
              </Step>

              {/* 2. What's happening */}
              <Step n={2} title={t.whatTitle}>
                <p className="mb-2 text-sm font-medium">{t.waterLevel}</p>
                <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label={t.waterLevel}>
                  {WATER.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      role="radio"
                      aria-checked={water === w.id}
                      onClick={() => setWater(water === w.id ? null : w.id)}
                      className={cn(
                        "flex flex-col items-center gap-2 rounded-lg border-2 px-1 py-2.5 text-xs font-medium transition-colors sm:text-sm",
                        water === w.id ? "border-primary bg-accent text-primary" : "border-border bg-card hover:border-primary/50",
                      )}
                    >
                      {/* A small gauge: how high the water reaches */}
                      <span className="relative h-10 w-5 overflow-hidden rounded-sm border border-current/30 bg-background">
                        <span
                          className="absolute inset-x-0 bottom-0 bg-[#1c5d8c]/70"
                          style={{ height: `${w.fill}%` }}
                          aria-hidden
                        />
                      </span>
                      {t.water[w.id]}
                    </button>
                  ))}
                </div>

                <div className="mt-5 grid gap-5 sm:grid-cols-[180px_minmax(0,1fr)]">
                  <div>
                    <p className="mb-2 text-sm font-medium">{t.people}</p>
                    <div className="flex h-10 items-center rounded-md border border-input bg-card">
                      <button
                        type="button"
                        className="h-full px-3 text-muted-foreground hover:text-foreground"
                        aria-label="Fewer"
                        onClick={() => setPeople((p) => (p && p > 1 ? p - 1 : null))}
                      >
                        <Minus className="size-4" />
                      </button>
                      <input
                        inputMode="numeric"
                        value={people ?? ""}
                        onChange={(e) => {
                          const n = parseInt(e.target.value.replace(/\D/g, ""), 10)
                          setPeople(Number.isFinite(n) && n > 0 ? Math.min(n, 5000) : null)
                        }}
                        className="h-full w-full min-w-0 bg-transparent text-center text-base tabular-nums outline-none"
                        aria-label={t.people}
                      />
                      <button
                        type="button"
                        className="h-full px-3 text-muted-foreground hover:text-foreground"
                        aria-label="More"
                        onClick={() => setPeople((p) => Math.min((p ?? 0) + 1, 5000))}
                      >
                        <Plus className="size-4" />
                      </button>
                    </div>
                  </div>
                  <div>
                    <p className="mb-2 text-sm font-medium">{t.vulnerableTitle}</p>
                    <div className="flex flex-wrap gap-2">
                      {VULNERABLE.map((v) => (
                        <Toggle key={v} on={vulnerable.includes(v)} onClick={() => setVulnerable(toggle(vulnerable, v))}>
                          {t.vulnerable[v]}
                        </Toggle>
                      ))}
                    </div>
                  </div>
                </div>

                <p className="mt-5 mb-2 text-sm font-medium">{t.needsTitle}</p>
                <div className="flex flex-wrap gap-2">
                  {NEEDS.map((n) => (
                    <Toggle key={n} on={needs.includes(n)} onClick={() => setNeeds(toggle(needs, n))}>
                      {t.needs[n]}
                    </Toggle>
                  ))}
                </div>

                <div className="mt-5">
                  <Field label={t.describe} hint={t.describeHint}>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value.slice(0, 1000))}
                      rows={4}
                      className={cn(inputCls, "h-auto resize-y py-2.5 leading-relaxed")}
                    />
                  </Field>
                  <p className="mt-1 text-right text-xs tabular-nums text-muted-foreground">{description.length}/1000</p>
                </div>

                <div className="mt-2 flex flex-wrap gap-3">
                  <Button
                    type="button"
                    variant={recording ? "destructive" : "outline"}
                    className="h-10"
                    onClick={toggleRecording}
                    aria-pressed={recording}
                  >
                    {recording ? <Square className="size-4 fill-current" aria-hidden /> : <Mic className="size-4" aria-hidden />}
                    {recording ? t.stopVoice : t.voice}
                  </Button>
                  <label
                    className={cn(
                      "inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border border-input bg-card px-4 text-sm font-medium hover:bg-secondary focus-within:ring-2 focus-within:ring-ring",
                      photos.length >= MAX_PHOTOS && "pointer-events-none opacity-50",
                    )}
                  >
                    <Camera className="size-4" aria-hidden />
                    {t.photos} ({photos.length}/{MAX_PHOTOS})
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="sr-only"
                      onChange={(e) => {
                        addPhotos(e.target.files)
                        e.target.value = ""
                      }}
                    />
                  </label>
                </div>
                {micError && <p className="mt-2 text-sm text-[#7d5e00]">{t.micFailed}</p>}

                {(voice || photos.length > 0) && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {voice && (
                      <span className="inline-flex items-center gap-2 rounded-md bg-accent px-3 py-2 text-sm text-primary">
                        <Check className="size-4" aria-hidden />
                        {t.voiceReady}
                        <button type="button" onClick={() => setVoice(null)} aria-label={t.remove}>
                          <X className="size-4" />
                        </button>
                      </span>
                    )}
                    {photos.map((p, i) => (
                      <span key={p.url} className="relative">
                        <img src={p.url} alt="" className="size-16 rounded-md border object-cover" />
                        <button
                          type="button"
                          onClick={() => {
                            URL.revokeObjectURL(p.url)
                            setPhotos((prev) => prev.filter((_, j) => j !== i))
                          }}
                          className="absolute -top-1.5 -right-1.5 rounded-full border bg-card p-0.5"
                          aria-label={t.remove}
                        >
                          <X className="size-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </Step>

              {/* 3. Contact */}
              <Step n={3} title={t.contactTitle}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t.name} required={t.required}>
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className={inputCls}
                      autoComplete="name"
                      maxLength={120}
                    />
                  </Field>
                  <Field label={t.phone} hint={t.phoneHint} required={t.required}>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className={cn(inputCls, "tabular-nums")}
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="077 123 4567"
                    />
                  </Field>
                </div>

                <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    checked={forOther}
                    onChange={(e) => setForOther(e.target.checked)}
                    className="mt-0.5 size-4 accent-[#1c5d8c]"
                  />
                  {t.forOther}
                </label>
                {forOther && (
                  <div className="mt-3 grid gap-4 rounded-lg bg-secondary/60 p-3 sm:grid-cols-2">
                    <Field label={t.otherName}>
                      <input value={otherName} onChange={(e) => setOtherName(e.target.value)} className={inputCls} maxLength={120} />
                    </Field>
                    <Field label={t.otherPhone}>
                      <input
                        value={otherPhone}
                        onChange={(e) => setOtherPhone(e.target.value)}
                        className={cn(inputCls, "tabular-nums")}
                        type="tel"
                        inputMode="tel"
                      />
                    </Field>
                  </div>
                )}

                <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 size-4 accent-[#1c5d8c]"
                  />
                  {t.consent}
                </label>
              </Step>

              {errors.length > 0 && (
                <ul role="alert" className="space-y-1 rounded-lg bg-[#fbe7e5] px-4 py-3 text-sm text-[#a3170e]">
                  {errors.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}

              <Button className="h-12 w-full text-base font-semibold" disabled={busy || recording} onClick={send}>
                {busy ? t.sending : t.submit}
              </Button>
            </div>
          </div>
        )}
      </div>

      <Situation />
    </div>
  )
}

const inputCls =
  "h-10 w-full rounded-md border border-input bg-card px-3 text-base outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-ring/20"

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-4 sm:p-5">
      <h2 className="mb-4 flex items-center gap-3 text-lg font-semibold">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
          {n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  )
}

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline gap-2 text-sm font-medium">
        {label}
        {required && <span className="text-xs font-normal text-muted-foreground">{required}</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{hint}</span>}
    </label>
  )
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition-colors",
        on ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card hover:border-primary/50",
      )}
    >
      {on && <Check className="size-3.5" aria-hidden />}
      {children}
    </button>
  )
}

function Confirmation({ result, lang, phone, onAnother }: { result: Case; lang: UiLang; phone: string; onAnother: () => void }) {
  const t = STRINGS[lang]
  const font = scriptFont(lang)
  const steps = [t.next1, t.next2.replace("{phone}", phone.trim()), t.next3]
  return (
    <div className={cn("rounded-xl border bg-card p-6", font)}>
      <div className="mb-4 flex size-11 items-center justify-center rounded-full bg-[#e3f1ef] text-[#2b6560]">
        <Check className="size-6" aria-hidden />
      </div>
      <h1 className="text-2xl font-bold tracking-tight">{t.doneTitle}</h1>
      <p className="mt-5 text-sm text-muted-foreground">{t.refLabel}</p>
      <p className="mt-1 text-4xl font-bold tracking-[0.12em] tabular-nums">{result.id.toUpperCase()}</p>
      <p className="mt-1 text-sm text-muted-foreground">{t.refHint}</p>

      <ol className="mt-6 space-y-3">
        {steps.map((s, i) => (
          <li key={s} className="flex gap-3 text-sm">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold">
              {i + 1}
            </span>
            <span className="pt-0.5">{s}</span>
          </li>
        ))}
      </ol>

      <div className="mt-6 border-t pt-5">
        {result.ai_status === "done" && (result.summary_local || result.summary_en) ? (
          <>
            <p className="mb-1.5 text-sm font-semibold">{t.understood}</p>
            <p className={cn("border-l-2 border-primary/40 pl-3 text-sm leading-relaxed", scriptFont(result.language))}>
              {result.summary_local || result.summary_en}
            </p>
          </>
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            {result.ai_status !== "failed" && <span className="reading-dot size-1.5 shrink-0 rounded-full bg-primary" />}
            {t.reading}
          </p>
        )}
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <Button asChild className="h-10">
          <Link to={`/track?ref=${result.id}`}>{t.track}</Link>
        </Button>
        <Button variant="outline" className="h-10" onClick={onAnother}>
          {t.another}
        </Button>
      </div>
    </div>
  )
}

/** Beside the form: the river situation and request totals, so people can see what's happening. */
function Situation() {
  const [stations, setStations] = useState<Station[] | null>(null)
  const [asOf, setAsOf] = useState<string | null>(null)
  const [stats, setStats] = useState<PublicStats | null>(null)

  useEffect(() => {
    fetchStations()
      .then((r) => {
        setStations(r.stations)
        setAsOf(r.latest_reading_at)
      })
      .catch(() => setStations([]))
    fetchPublicStats()
      .then(setStats)
      .catch(() => setStats(null))
  }, [])

  const flooding = (stations ?? [])
    .filter((s) => s.status === "major" || s.status === "minor" || s.status === "alert")
    .sort((a, b) => GAUGE_STATUS[a.status].rank - GAUGE_STATUS[b.status].rank || (b.pct_of_major ?? 0) - (a.pct_of_major ?? 0))
  const count = (k: Station["status"]) => (stations ?? []).filter((s) => s.status === k).length

  return (
    <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
      <section className="rounded-xl border bg-card">
        <div className="border-b px-4 py-3">
          <h2 className="text-sm font-semibold">Rivers right now</h2>
          {asOf && <p className="mt-0.5 text-xs text-muted-foreground">Latest reading {formatDateTime(asOf)}</p>}
        </div>
        <div className="grid grid-cols-3 divide-x border-b text-center">
          {(["major", "minor", "alert"] as const).map((k) => (
            <div key={k} className="px-2 py-3">
              <p className="text-xl font-bold tabular-nums" style={{ color: count(k) ? GAUGE_STATUS[k].hex : undefined }}>
                {stations ? count(k) : "–"}
              </p>
              <p className="text-xs text-muted-foreground">{GAUGE_STATUS[k].label}</p>
            </div>
          ))}
        </div>
        <ul className="divide-y">
          {flooding.slice(0, 5).map((s) => (
            <li key={s.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
              <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: GAUGE_STATUS[s.status].hex }} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{s.station}</span>
                <span className="block truncate text-xs text-muted-foreground">{s.river}</span>
              </span>
              <span className="text-right text-xs tabular-nums text-muted-foreground">
                {s.latest?.level.toFixed(2)} {s.unit}
              </span>
            </li>
          ))}
          {stations && flooding.length === 0 && (
            <li className="px-4 py-3 text-sm text-muted-foreground">No station is at alert level or above.</li>
          )}
        </ul>
        <Link to="/flood-levels" className="block border-t px-4 py-2.5 text-sm font-medium text-primary hover:bg-secondary/60">
          See all river levels
        </Link>
      </section>

      {stats && (
        <section className="rounded-xl border bg-card px-4 py-3">
          <h2 className="text-sm font-semibold">Requests</h2>
          <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
            <div>
              <dt className="text-xs text-muted-foreground">Today</dt>
              <dd className="text-lg font-bold tabular-nums">{stats.today}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Teams sent</dt>
              <dd className="text-lg font-bold tabular-nums">{stats.assigned + stats.resolved}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Helped</dt>
              <dd className="text-lg font-bold tabular-nums">{stats.resolved}</dd>
            </div>
          </dl>
        </section>
      )}

      <Link
        to="/track"
        className="block rounded-xl border bg-card px-4 py-3 text-sm hover:bg-secondary/60"
      >
        <span className="font-semibold">Already sent a request?</span>
        <span className="mt-0.5 block text-muted-foreground">Check it with your reference number.</span>
      </Link>
    </aside>
  )
}
