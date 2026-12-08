import { Upload } from "lucide-react"

export default function ImportPage() {
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-xl px-6 py-10">
        <h1 className="text-[28px] font-bold tracking-tight">Import a WhatsApp group</h1>
        <p className="mt-2 mb-8 text-[15px] leading-relaxed text-muted-foreground">
          In WhatsApp, open the group, choose Export chat and include media. Drop the .zip here and every message
          becomes a case in the command centre.
        </p>
        <div className="flex h-56 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-input bg-card/60 text-sm text-muted-foreground transition-colors hover:border-primary/50">
          <span className="flex size-12 items-center justify-center rounded-full bg-accent text-primary">
            <Upload className="size-6" aria-hidden />
          </span>
          Import arrives in a later part
        </div>
      </div>
    </div>
  )
}
