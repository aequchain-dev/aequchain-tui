/**
 * aequchain-tui — src/components/NotReady.tsx
 *
 * Shown when a screen is mounted but the bridge hasn't produced a snapshot
 * yet (Julia is still starting, or fell back to simulation). This replaces
 * the previous behavior of returning `null` which left screens 2-7 black.
 *
 * The component shows:
 *   • A friendly "Connecting to aequchain…" message
 *   • The current bridge status (starting / compiling / simulating / error)
 *   • The live activity log so the user sees what's happening
 */

import { useStore } from "../state/store.tsx"
import { ActivityLog } from "./ActivityLog.tsx"
import { LoadingBar } from "./LoadingBar.tsx"
import { COLORS } from "../lib/theme.ts"
import { T } from "./T.tsx"
import type { BridgeStatus } from "../lib/types.ts"

function statusMessage(status: BridgeStatus): { label: string; color: string } {
  switch (status) {
    case "starting":   return { label: "starting julia backend",      color: COLORS.info }
    case "compiling":  return { label: "julia is precompiling packages", color: COLORS.info }
    case "simulating": return { label: "switching to simulation mode",  color: COLORS.warn }
    case "error":      return { label: "julia backend unavailable — falling back", color: COLORS.err }
    case "ready":      return { label: "ready — loading state",         color: COLORS.ok }
    case "stopped":    return { label: "stopped",                       color: COLORS.muted }
  }
}

export function NotReady({ screenTitle }: { screenTitle: string }) {
  const { status } = useStore()
  const msg = statusMessage(status)

  return (
    <box flexDirection="column" flexGrow={1} padding={1} overflow="hidden">
      <box
        borderStyle="rounded"
        border={true}
        borderColor={msg.color}
        backgroundColor={COLORS.bgPanel}
        padding={2}
        flexDirection="column"
        alignItems="center"
        justifyContent="center"
        height={8}
      >
        <T color={COLORS.brand} bold>{` ◆ ${screenTitle} `}</T>
        <box marginTop={1} marginBottom={1}>
          <LoadingBar width={48} label={msg.label} />
        </box>
        <T color={COLORS.muted}>{" connecting to aequchain — capturing live output "}</T>
      </box>
      <box flexGrow={1} marginTop={1}>
        <ActivityLog title="Live Output" height="100%" />
      </box>
    </box>
  )
}
