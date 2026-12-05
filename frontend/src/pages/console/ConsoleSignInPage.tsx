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
    <div className="flex min-h-dvh flex-col bg-background">
      <div className="flex items-center justify-center gap-2.5 bg-navy py-[18px] text-white">
        <Mark className="size-[26px]" />
        <span className="text-[15px] font-bold">Sahana</span>
        <span className="text-[13px] opacity-85">Coordination</span>
      </div>

      <main className="flex flex-1 items-start justify-center px-4 pt-16 pb-10">
        <form onSubmit={submit} className="w-full max-w-[400px] rounded-[18px] border bg-card p-8" noValidate>
          <span className="flex size-11 items-center justify-center rounded-full bg-accent text-primary">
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
            className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-3.5 outline-none focus:border-primary"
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
            className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-3.5 outline-none focus:border-primary"
          />

          {error && (
            <p role="alert" className="mt-4 rounded-lg bg-emergency-tint px-3 py-2 text-sm text-emergency-text">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="mt-6 h-12 w-full rounded-xl bg-primary font-semibold text-white hover:bg-action-dark disabled:opacity-60"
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
