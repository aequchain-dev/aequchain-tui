/**
 * aequchain-tui — src/lib/theme.ts
 *
 * Centralized color palette + typography. The aequchain brand uses deep
 * aubergine (#5a1344) with cyan/green accents.
 *
 * Two themes are supported:
 *   • light (default) — white background, dark text (matches the original
 *                       aequchain web demo's white-bg-with-thin-borders look)
 *   • dark            — near-black background, bright text
 *
 * Theme is selected via the AEQUCHAIN_THEME env var ("light" | "dark") at
 * startup. Defaults to light. Set AEQUCHAIN_THEME=dark for the dark theme.
 */

interface Palette {
  bg: string
  bgPanel: string
  bgAlt: string
  border: string
  borderHi: string
  brand: string
  brandDeep: string
  accent: string
  accentHi: string
  ok: string
  warn: string
  err: string
  info: string
  muted: string
  dim: string
  text: string
  textDim: string
  textLabel: string
}

const DARK: Palette = {
  bg:        "#0d0810",   // near-black with aubergine tint
  bgPanel:   "#15101a",   // slightly lighter panel surface
  bgAlt:     "#1c1422",   // alternating row
  border:    "#3a2a44",   // muted aubergine
  borderHi:  "#7a4a8c",   // highlighted border (focused)
  brand:     "#c879b8",   // aequchain signature pink-magenta
  brandDeep: "#5a1344",   // deep aubergine (gradient end)
  accent:    "#5fd0c8",   // cyan accent (interactive)
  accentHi:  "#a0f0e8",   // hover/lighter cyan
  // Status
  ok:        "#7ee787",   // green
  warn:      "#f0a868",   // orange
  err:       "#ff6b6b",   // red
  info:      "#79c0ff",   // blue
  muted:     "#9b8aa8",   // grey-purple
  dim:       "#5e4d68",   // very dim
  // Text
  text:      "#f5e9f0",   // off-white
  textDim:   "#b9a3c2",   // dimmed text
  textLabel: "#9b8aa8",   // label color
}

const LIGHT: Palette = {
  bg:        "#ffffff",   // white background (matches original web demo)
  bgPanel:   "#faf7fb",   // very faint aubergine tint
  bgAlt:     "#f3eef5",   // alternating row
  border:    "#d4c5d8",   // light aubergine border
  borderHi:  "#7a4a8c",   // highlighted border (focused) — same as dark
  brand:     "#5a1344",   // deep aubergine (the brand color)
  brandDeep: "#3a0a2c",   // even deeper aubergine
  accent:    "#0a7a72",   // darker cyan for readability on white
  accentHi:  "#085f58",
  // Status — darker for readability on white
  ok:        "#1a7a2e",
  warn:      "#a85a00",
  err:       "#b71c1c",
  info:      "#0b5394",
  muted:     "#6b5a72",
  dim:       "#9b8aa8",
  // Text
  text:      "#1a0a14",   // near-black with aubergine tint
  textDim:   "#3a2a44",
  textLabel: "#6b5a72",
}

const THEME_NAME: "light" | "dark" =
  (process.env.AEQUCHAIN_THEME || "light").toLowerCase() === "dark" ? "dark" : "light"

export const COLORS: Palette = THEME_NAME === "light" ? LIGHT : DARK

export const THEME = THEME_NAME

export const TIMING = {
  spinnerMs: 90,
  pollMs: 1500,
  fadeMs: 180,
} as const

/** Convert a Rational string "num/den" to a human-readable decimal. */
export function fmtRat(s: string | undefined, decimals = 4): string {
  if (!s) return "—"
  const [n, d = "1"] = s.split("/")
  const v = Number(n) / Number(d)
  if (!isFinite(v)) return "—"
  const safeDecimals = Math.max(0, decimals)
  const minDigits = Math.min(2, safeDecimals)
  return v.toLocaleString("en-US", { minimumFractionDigits: minDigits, maximumFractionDigits: safeDecimals })
}

/** Convert a Rational string to a number. */
export function ratToNum(s: string | undefined): number {
  if (!s) return 0
  const [n, d = "1"] = s.split("/")
  return Number(n) / Number(d)
}

/** Human-readable byte sizes. */
export function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`
  return `${(n / 1024 ** 3).toFixed(2)} GB`
}

/** Human-readable time-ago from an ISO timestamp. */
export function timeAgo(iso: string): string {
  const then = new Date(iso).getTime()
  if (!isFinite(then)) return "—"
  const diff = Date.now() - then
  if (diff < 0) return "in the future"
  const s = Math.floor(diff / 1000)
  if (s < 60) return `${s}s ago`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  return `${d}d ago`
}

/** Format milliseconds. */
export function fmtMs(n: number): string {
  if (n < 1) return "<1ms"
  if (n < 1000) return `${Math.round(n)}ms`
  return `${(n / 1000).toFixed(2)}s`
}

/** Format throughput (transactions per second). */
export function fmtTps(n: number): string {
  if (n < 1) return n.toFixed(3)
  if (n < 100) return n.toFixed(1)
  return Math.round(n).toString()
}

/** Pad a string to a fixed visible width, accounting for double-width chars. */
export function pad(str: string, width: number, align: "left" | "right" | "center" = "left"): string {
  const len = visibleLen(str)
  if (len >= width) return str.slice(0, width)
  const pad = " ".repeat(width - len)
  if (align === "right") return pad + str
  if (align === "center") {
    const half = Math.floor(pad.length / 2)
    return pad.slice(0, half) + str + pad.slice(half)
  }
  return str + pad
}

/** Approximate visible length (treats any char as 1 cell — sufficient for ASCII UIs). */
export function visibleLen(s: string): number {
  // Strip ANSI escapes.
  // eslint-disable-next-line no-control-regex
  return s.replace(/\x1b\[[0-9;]*m/g, "").length
}

/** Truncate to visible width with an ellipsis. */
export function truncate(s: string, width: number): string {
  if (visibleLen(s) <= width) return s
  if (width <= 1) return "…"
  return s.slice(0, width - 1) + "…"
}
