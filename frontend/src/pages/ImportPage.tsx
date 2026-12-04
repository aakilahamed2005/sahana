export default function ImportPage() {
  return (
    <div className="mx-auto max-w-xl p-8">
      <h1 className="mb-2 text-2xl font-semibold">WhatsApp import</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Drop a WhatsApp group export (.zip with media). Every message becomes a case on the command centre.
      </p>
      <div className="flex h-48 items-center justify-center rounded-xl border-2 border-dashed text-sm text-muted-foreground">
        Coming in part 7: drag and drop the exported .zip here
      </div>
    </div>
  )
}
