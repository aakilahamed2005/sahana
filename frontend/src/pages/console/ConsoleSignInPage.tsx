import { useState, type FormEvent } from "react"
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom"
import { ArrowLeft, Lock } from "lucide-react"
import { Mark } from "@/components/Brand"
import { currentCoordinator, signIn } from "@/lib/auth"

/** Coordinators only. The public never needs this page. */
export default function ConsoleSignInPage() {
  const navigate = useNavigate()
  const { state } = useLocation() as { state: { from?: string } | null }
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  if (currentCoordinator()) return <Navigate to="/console" replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError("")
    setBusy(true)
    try {
      await signIn(email.trim(), password)
      navigate(state?.from?.startsWith("/console") ? state.from : "/console", { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in. Try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid-surface relative flex min-h-dvh flex-col overflow-hidden bg-background">
      <span aria-hidden className="pointer-events-none absolute top-[-200px] left-1/2 size-[520px] -translate-x-1/2 rounded-full bg-primary/15 blur-[120px]" />
      <div className="relative flex items-center justify-center gap-2.5 py-6">
        <span className="flex size-9 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#2b6fd0] to-[#123f7a] text-white shadow-[0_6px_18px_rgb(43_111_208/0.35)]">
          <Mark className="size-[22px]" />
        </span>
        <span className="text-[17px] font-bold">Sahana</span>
        <span className="rounded-md bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">Coordination</span>
      </div>

      <main className="relative flex flex-1 items-start justify-center px-4 pt-10 pb-10">
        <form
          onSubmit={submit}
          className="animate-rise w-full max-w-[400px] rounded-3xl border bg-card/90 p-8 shadow-[0_30px_80px_rgb(0_0_0/0.45)] backdrop-blur"
          noValidate
        >
          <span className="flex size-11 items-center justify-center rounded-full bg-accent text-primary ring-1 ring-primary/30">
            <Lock className="size-5" aria-hidden />
          </span>
          <h1 className="mt-4 text-2xl font-semibold">Coordinator sign in</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            For flood response coordinators. To ask for help, go to the public site.
          </p>

          <label htmlFor="email" className="mt-6 block text-sm font-medium">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background/60 px-3.5 outline-none transition-[border-color,box-shadow] focus:border-primary focus:ring-4 focus:ring-ring/15"
          />

          <label htmlFor="password" className="mt-4 block text-sm font-medium">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background/60 px-3.5 outline-none transition-[border-color,box-shadow] focus:border-primary focus:ring-4 focus:ring-ring/15"
          />

          {error && (
            <p role="alert" className="animate-in fade-in slide-in-from-top-1 mt-4 rounded-lg bg-emergency-tint px-3 py-2 text-sm text-emergency-text">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="mt-6 h-12 w-full rounded-xl bg-primary font-semibold text-primary-foreground transition-[filter,transform] hover:brightness-110 active:scale-[0.99] disabled:opacity-60"
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>

          <Link to="/" className="mt-5 flex items-center justify-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" aria-hidden />
            Back to the public site
          </Link>
        </form>
      </main>
    </div>
  )
}
