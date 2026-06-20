/**
 * aequchain-tui — src/components/LoadingBar.tsx
 *
 * Animated indeterminate-progress bar shown while Julia is starting or
 * compiling. Cycles an aequchain-pink block across a fixed-width track.
 * Eliminates the "Downloading 73.6%" mock-progress look from the previous
 * build — this is purely an indeterminate "alive" indicator.
 */

import { useEffect, useRef, useState } from "react"
import { COLORS, TIMING } from "../lib/theme.ts"
import { T } from "./T.tsx"

export function LoadingBar({
  width = 32,
  label = "loading",
}: {
  width?: number
  label?: string
}) {
  const [frame, setFrame] = useState(0)
  const ref = useRef(frame)
  ref.current = frame

  useEffect(() => {
    const id = setInterval(() => setFrame((f) => (f + 1) % (width * 2)), TIMING.spinnerMs)
    return () => clearInterval(id)
  }, [width])

  // Animated "snake" pattern — block of 6 chars that bounces left↔right.
  const blockLen = Math.min(8, Math.max(3, Math.floor(width / 4)))
  const pos = frame < width ? frame : width * 2 - frame
  const left = Math.max(0, Math.min(width - blockLen, pos))
  const track = "░".repeat(width)
  const filled = "█".repeat(blockLen)
  const before = "░".repeat(left)
  const after  = "░".repeat(Math.max(0, width - left - blockLen))

  return (
    <box flexDirection="row" alignItems="center">
      <T color={COLORS.muted}>{label} </T>
      <T color={COLORS.dim}>{before}</T>
      <T color={COLORS.brand} bold>{filled}</T>
      <T color={COLORS.dim}>{after}</T>
    </box>
  )
}
