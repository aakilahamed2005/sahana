import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

/** Join class names; later Tailwind classes win over earlier ones (e.g. a page's h-12 over a button's h-8). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
