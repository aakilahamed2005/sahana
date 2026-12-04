import { useEffect, useRef, useState } from "react"
import type { Case } from "@/lib/types"
import { submitMessage } from "@/lib/api"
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

  return (
    <div className="mx-auto h-full max-w-md overflow-y-auto p-4">
      <div className="mb-4 flex justify-end gap-1">
        {(["si", "ta", "en"] as const).map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => setLang(l)}
            className={cn(
              "rounded-md px-3 py-1 text-sm",
              lang === l ? "bg-foreground text-background" : "border text-muted-foreground",
              scriptFont(l),
            )}
          >
            {l === "si" ? "සිං" : l === "ta" ? "தமி" : "EN"}
          </button>
        ))}
      </div>

      <h1 className={cn("mb-2 text-2xl font-semibold", font)}>{t.title}</h1>
      <p className={cn("mb-6 text-sm text-muted-foreground", font)}>{t.intro}</p>

      {result ? (
        <div className="space-y-4 rounded-lg border p-4">
          <p className={font}>{t.sent}</p>
          <p className="text-3xl font-bold tracking-wider">{result.id.toUpperCase()}</p>
          <p className={cn("text-sm text-muted-foreground", scriptFont(result.language))}>
            {result.summary_local || result.summary_en}
          </p>
          <Button className={cn("w-full", font)} onClick={reset}>
            {t.again}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={toggleRecording}
              className={cn(
                "flex h-28 flex-col items-center justify-center rounded-xl border-2 text-lg font-semibold",
                recording ? "animate-pulse border-red-600 bg-red-600 text-white" : "hover:bg-muted",
                font,
              )}
            >
              <span className="text-3xl">🎤</span>
              {recording ? t.stop : t.speak}
            </button>
            <label
              className={cn(
                "flex h-28 cursor-pointer flex-col items-center justify-center rounded-xl border-2 text-lg font-semibold hover:bg-muted",
                font,
              )}
            >
              <span className="text-3xl">📷</span>
              {t.photo}
              <input
                type="file"
                accept="image/*,audio/*"
                capture="environment"
                className="hidden"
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
            <p className={cn("rounded-md bg-muted px-3 py-2 text-sm", font)}>
              {fileName.startsWith("voice.") ? `✓ ${t.recorded}` : `✓ ${fileName}`}
            </p>
          )}

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t.type}
            rows={4}
            className={cn("w-full rounded-lg border bg-background p-3 text-base", font)}
          />

          <label className={cn("flex items-center gap-2 text-sm", font)}>
            <input type="checkbox" checked={shareLocation} onChange={(e) => setShareLocation(e.target.checked)} />
            {t.location}
          </label>

          {error && <p className="rounded-md bg-red-100 px-3 py-2 text-sm text-red-900">{error}</p>}

          <Button
            className={cn("h-12 w-full text-lg", font)}
            disabled={busy || recording || (!text.trim() && !file)}
            onClick={send}
          >
            {busy ? t.sending : t.send}
          </Button>
        </div>
      )}
    </div>
  )
}
