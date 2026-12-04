import { useEffect, useRef, useState } from "react"
import { Camera, Check, MapPin, Mic, Square } from "lucide-react"
import type { Case } from "@/lib/types"
import { fetchCase, submitMessage } from "@/lib/api"
import { scriptFont } from "@/lib/labels"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type UiLang = "si" | "ta" | "en"

const RECORD_FORMATS = [
  { mime: "audio/ogg;codecs=opus", ext: "ogg" },
  { mime: "audio/webm;codecs=opus", ext: "webm" },
  { mime: "audio/mp4", ext: "m4a" },
]

// Have a native speaker check every Sinhala and Tamil string before the demo.
const T: Record<UiLang, Record<string, string>> = {
  en: {
    title: "Ask for help",
    intro: "Speak, send a photo, or type. Say where you are, how many people, and who needs care.",
    speak: "Speak",
    stop: "Stop recording",
    photo: "Photo",
    type: "Type your message",
    location: "Share my location",
    send: "Send",
    sending: "Sending…",
    sent: "Received. Your reference number:",
    recorded: "Voice note ready",
    again: "Send another",
    understood: "What we understood",
    reading: "We're reading your message. You don't need to stay on this page.",
  },
  si: {
    title: "උදව් ඉල්ලන්න",
    intro: "කතා කරන්න, ඡායාරූපයක් යවන්න, නැත්නම් ටයිප් කරන්න. ඔබ සිටින තැන, කී දෙනෙක්ද, කාටද උදව් ඕනෑ කියන්න.",
    speak: "කතා කරන්න",
    stop: "නවත්වන්න",
    photo: "ඡායාරූපය",
    type: "ඔබේ පණිවිඩය ටයිප් කරන්න",
    location: "මගේ ස්ථානය යවන්න",
    send: "යවන්න",
    sending: "යවමින්…",
    sent: "ලැබුණා. ඔබේ යොමු අංකය:",
    recorded: "හඬ පණිවිඩය සූදානම්",
    again: "තවත් එකක් යවන්න",
    understood: "අපට තේරුණු දේ",
    reading: "අපි ඔබේ පණිවිඩය කියවමින් සිටිමු. ඔබට මෙම පිටුවේ රැඳී සිටීමට අවශ්‍ය නැත.",
  },
  ta: {
    title: "உதவி கேளுங்கள்",
    intro: "பேசுங்கள், புகைப்படம் அனுப்புங்கள் அல்லது தட்டச்சு செய்யுங்கள். நீங்கள் எங்கே இருக்கிறீர்கள், எத்தனை பேர், யாருக்கு உதவி தேவை என்று சொல்லுங்கள்.",
    speak: "பேசுங்கள்",
    stop: "நிறுத்து",
    photo: "புகைப்படம்",
    type: "உங்கள் செய்தியை தட்டச்சு செய்யுங்கள்",
    location: "என் இருப்பிடத்தை பகிர்",
    send: "அனுப்பு",
    sending: "அனுப்புகிறது…",
    sent: "பெறப்பட்டது. உங்கள் குறிப்பு எண்:",
    recorded: "குரல் செய்தி தயார்",
    again: "இன்னொன்று அனுப்பு",
    understood: "நாங்கள் புரிந்துகொண்டது",
    reading: "உங்கள் செய்தியை படிக்கிறோம். நீங்கள் இந்தப் பக்கத்தில் இருக்க வேண்டியதில்லை.",
  },
}

export default function ReportPage() {
  const [lang, setLang] = useState<UiLang>("si")
  const [text, setText] = useState("")
  const [file, setFile] = useState<File | Blob | null>(null)
  const [fileName, setFileName] = useState<string>("")
  const [recording, setRecording] = useState(false)
  const [shareLocation, setShareLocation] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [result, setResult] = useState<Case | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])
  const t = T[lang]

  useEffect(() => () => recorder.current?.stream.getTracks().forEach((tr) => tr.stop()), [])

  // The backend replies before the AI has read the message. Check back for a couple of
  // minutes so the sender can see what was understood, in their own language.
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

  async function toggleRecording() {
    if (recording) {
      recorder.current?.stop()
      return
    }
    setError("")
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      // Prefer Ogg (Gemini reads it directly); otherwise the browser's own format,
      // which the backend converts with ffmpeg.
      const choice = RECORD_FORMATS.find((f) => MediaRecorder.isTypeSupported(f.mime))
      const rec = choice ? new MediaRecorder(stream, { mimeType: choice.mime }) : new MediaRecorder(stream)
      chunks.current = []
      rec.ondataavailable = (e) => chunks.current.push(e.data)
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop())
        setFile(new Blob(chunks.current, { type: rec.mimeType || choice?.mime || "audio/webm" }))
        setFileName(`voice.${choice?.ext ?? "webm"}`)
        setRecording(false)
      }
      recorder.current = rec
      rec.start()
      setRecording(true)
    } catch {
      setError("Microphone not available. Please type your message instead.")
    }
  }

  function getPosition(): Promise<{ lat: number; lng: number } | null> {
    if (!shareLocation || !navigator.geolocation) return Promise.resolve(null)
    return new Promise((resolve) =>
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
        () => resolve(null),
        { timeout: 8000 },
      ),
    )
  }

  async function send() {
    if (!text.trim() && !file) return
    setBusy(true)
    setError("")
    try {
      const pos = await getPosition()
      const c = await submitMessage({
        text,
        file: file ?? undefined,
        fileName,
        lat: pos?.lat,
        lng: pos?.lng,
      })
      setResult(c)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  function reset() {
    setText("")
    setFile(null)
    setFileName("")
    setResult(null)
  }

  const font = scriptFont(lang)
  const canSend = !busy && !recording && (text.trim().length > 0 || file !== null)

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex min-h-full max-w-md flex-col px-5 py-6">
        {/* Language first: someone in a flood shouldn't have to read English to find it */}
        <div className="mb-8 grid grid-cols-3 rounded-lg border bg-card p-1" role="radiogroup" aria-label="Language">
          {(["si", "ta", "en"] as const).map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={lang === l}
              onClick={() => setLang(l)}
              className={cn(
                "rounded-md py-2 text-sm transition-colors",
                lang === l ? "bg-primary font-semibold text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                scriptFont(l),
              )}
            >
              {l === "si" ? "සිංහල" : l === "ta" ? "தமிழ்" : "English"}
            </button>
          ))}
        </div>

        <h1 className={cn("text-[28px] font-bold leading-tight tracking-tight", font)}>{t.title}</h1>
        <p className={cn("mt-2 mb-7 text-[15px] leading-relaxed text-muted-foreground", font)}>{t.intro}</p>

        {result ? (
          <div className="rounded-lg border bg-card p-5">
            <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-[#e3f1ef] text-[#2b6560]">
              <Check className="size-5" aria-hidden />
            </div>
            <p className={cn("text-sm text-muted-foreground", font)}>{t.sent}</p>
            <p className="mt-1 text-4xl font-bold tracking-wider tabular-nums">{result.id.toUpperCase()}</p>
            {result.ai_status === "done" && (result.summary_local || result.summary_en) ? (
              <div className="mt-5">
                <p className={cn("mb-1 text-sm font-semibold", font)}>{t.understood}</p>
                <p className={cn("border-l-2 border-primary/40 pl-3 text-sm leading-relaxed", scriptFont(result.language))}>
                  {result.summary_local || result.summary_en}
                </p>
              </div>
            ) : (
              <p className={cn("mt-5 flex items-center gap-2 text-sm text-muted-foreground", font)}>
                {result.ai_status !== "failed" && <span className="reading-dot size-1.5 shrink-0 rounded-full bg-primary" />}
                {t.reading}
              </p>
            )}
            <Button variant="outline" className={cn("mt-6 h-11 w-full", font)} onClick={reset}>
              {t.again}
            </Button>
          </div>
        ) : (
          <div className="flex flex-1 flex-col gap-4">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={toggleRecording}
                aria-pressed={recording}
                className={cn(
                  "flex h-32 flex-col items-center justify-center gap-2 rounded-xl border-2 text-base font-semibold transition-colors",
                  recording
                    ? "border-[#d42a1f] bg-[#d42a1f] text-white"
                    : "border-border bg-card hover:border-primary hover:text-primary",
                  font,
                )}
              >
                {recording ? <Square className="size-7 fill-current" aria-hidden /> : <Mic className="size-8" aria-hidden />}
                {recording ? t.stop : t.speak}
              </button>
              <label
                className={cn(
                  "flex h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-border bg-card text-base font-semibold transition-colors hover:border-primary hover:text-primary focus-within:border-primary",
                  font,
                )}
              >
                <Camera className="size-8" aria-hidden />
                {t.photo}
                <input
                  type="file"
                  accept="image/*,audio/*"
                  capture="environment"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) {
                      setFile(f)
                      setFileName(f.name)
                    }
                  }}
                />
              </label>
            </div>

            {file && (
              <p className={cn("flex items-center gap-2 rounded-md bg-accent px-3 py-2 text-sm text-primary", font)}>
                <Check className="size-4 shrink-0" aria-hidden />
                {fileName.startsWith("voice.") ? t.recorded : fileName}
              </p>
            )}

            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t.type}
              rows={4}
              className={cn(
                "w-full resize-none rounded-xl border-2 border-border bg-card p-3.5 text-base leading-relaxed placeholder:text-muted-foreground focus:border-primary focus:outline-none",
                font,
              )}
            />

            <label className={cn("flex cursor-pointer items-center gap-2.5 text-sm", font)}>
              <input
                type="checkbox"
                checked={shareLocation}
                onChange={(e) => setShareLocation(e.target.checked)}
                className="size-4 accent-[#1c5d8c]"
              />
              <MapPin className="size-4 text-muted-foreground" aria-hidden />
              {t.location}
            </label>

            {error && (
              <p role="alert" className="rounded-md bg-[#fbe7e5] px-3 py-2 text-sm text-[#a3170e]">
                {error}
              </p>
            )}

            <Button className={cn("mt-auto h-13 w-full text-base font-semibold", font)} disabled={!canSend} onClick={send}>
              {busy ? t.sending : t.send}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
