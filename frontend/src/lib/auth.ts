// Coordinator sign-in: a DEMO GATE so the public never lands in the console by accident.
// It is NOT security: the passcode ships inside the frontend and the backend API is still open.
// Before going live, replace this with Firebase Auth (email/password) and check the user's
// ID token on every /api/cases call in the backend.

const KEY = "sahana.console"
const PASSCODE = (import.meta.env.VITE_CONSOLE_PASSCODE as string | undefined) ?? "sahana-demo"

export interface Coordinator {
  email: string
  name: string
}

export function currentCoordinator(): Coordinator | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Coordinator) : null
  } catch {
    return null
  }
}

export function signIn(email: string, password: string): Coordinator {
  if (!email.includes("@")) throw new Error("Enter the email address you use for coordination.")
  if (password !== PASSCODE) throw new Error("That password isn't right. Ask your district coordinator for access.")
  const name = email.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  const user = { email, name }
  try {
    sessionStorage.setItem(KEY, JSON.stringify(user))
  } catch {
    /* ignore */
  }
  return user
}

export function signOut() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}
