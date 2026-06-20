/**
 * aequchain-tui — src/components/ActivityLog.tsx
 *
 * Renders the recent activity log inside a scrollable box. This is the
 * primary sink for ALL Julia subprocess output (stdout/stderr/rpc) plus
 * TUI-side events. It replaces the previous build's "terminal showing
 * through TUI" behaviour — every line Julia prints ends up here, NOT
 * on the parent terminal.
 *
 * The log keeps the most-recent 200 visible lines and auto-scrolls to
 * the bottom on new entries.
 */

import { useStore } from "../state/store.tsx"
import { COLORS } from "../lib/theme.ts"
import type { ActivityLineDTO } from "../lib/types.ts"
import { T } from "./T.tsx"

const VISIBLE_CAP = 200

function colorFor(line: ActivityLineDTO): string {
  if (line.stream === "stderr" && line.level === "error") return COLORS.err
  if (line.level === "error") return COLORS.err
  if (line.level === "warn") return COLORS.warn
  if (line.level === "success") return COLORS.ok
  if (line.level === "info") return line.stream === "rpc" ? COLORS.info : COLORS.text
  if (line.level === "debug") return COLORS.dim
  return COLORS.text
}

function streamTag(line: ActivityLineDTO): string {
  switch (line.stream) {
    case "stdout": return " "
    case "stderr": return "!"
    case "rpc":    return "·"
    case "tui":    return "T"
  }
}

export function ActivityLog({
  height,
  title = "Recent Activity",
}: {
  height?: number | `${number}%`
  title?: string
}) {
  const { activity } = useStore()

  // Trim to visible cap; most recent at the bottom.
  const lines = activity.length > VISIBLE_CAP
    ? activity.slice(activity.length - VISIBLE_CAP)
    : activity

  return (
    <box
      height={height}
      width="100%"
      borderStyle="rounded"
      border={true}
      borderColor={COLORS.border}
      title={title}
      titleColor={COLORS.accent}
      titleAlignment="left"
      backgroundColor={COLORS.bgPanel}
      flexDirection="column"
      overflow="hidden"
      padding={0}
    >
      <scrollbox
        flexGrow={1}
        overflow="hidden"
        stickyScroll={true}
        scrollY={true}
        scrollbarOptions={{ visible: true }}
      >
        {lines.length === 0 ? (
          <T color={COLORS.muted}>{" (no activity yet) "}</T>
        ) : (
          lines.map((line, i) => (
            <box key={i} flexDirection="row" flexShrink={0}>
              <T color={COLORS.dim}>{` ${streamTag(line)} `}</T>
              <T color={COLORS.dim}>{ts(line.ts)} </T>
              <T color={colorFor(line)}>{line.text}</T>
            </box>
          ))
        )}
      </scrollbox>
    </box>
  )
}

function ts(iso: string): string {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return "--:--:--"
  return d.toTimeString().slice(0, 8)
}
