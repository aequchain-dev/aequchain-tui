/**
 * aequchain-tui — src/screens/Dashboard.tsx
 *
 * The primary overview screen. Shows:
 *   • Top row: 3 stat panels (Treasury / Members / Your Member Value)
 *   • Middle row: 3 stat panels (24h Volume / Active Pledges / 30d Spend Limit)
 *   • Bottom: Recent Activity log (full width)
 *
 * While the bridge is starting/compiling, shows a loading dashboard with
 * the live Julia precompilation output scrolling inside the activity panel
 * (rather than letting it bleed through to the parent terminal).
 */

import { useStore } from "../state/store.tsx"
import { ActivityLog } from "../components/ActivityLog.tsx"
import { LoadingBar } from "../components/LoadingBar.tsx"
import { COLORS, fmtRat, ratToNum, timeAgo } from "../lib/theme.ts"
import type { ReactNode } from "react"
import { T } from "../components/T.tsx"

export function Dashboard() {
  const { snapshot, status } = useStore()

  // Loading state — show the loading dashboard with the live activity log.
  if (status === "starting" || status === "compiling" || !snapshot) {
    return <LoadingDashboard />
  }

  const treasury = snapshot.treasury
  const me = snapshot.current_user
    ? snapshot.members.find((m) => m.id === snapshot.current_user)
    : null
  const myValue = me?.value ?? snapshot.member_coin_value
  const mySpendUsed = ratToNum(me?.spend_used_30d)
  const mySpendLimit = ratToNum(me?.spend_allowance_30d)
  const spendPct = mySpendLimit > 0 ? Math.min(100, (mySpendUsed / mySpendLimit) * 100) : 0

  const pledgesActive = snapshot.pledges.filter((p) => ratToNum(p.raised) < ratToNum(p.target)).length
  const pledgeRecurring = snapshot.pledges.filter((p) => p.recurring).length

  return (
    <box flexDirection="column" flexGrow={1} padding={0} overflow="hidden">
      {/* Top row: 3 panels */}
      <box flexDirection="row" height={7} width="100%" flexShrink={0}>
        <StatPanel
          title="Treasury"
          width="33.33%"
          primary={fmtRat(treasury?.total, 2)}
          secondary={treasury?.currency ?? "—"}
          meta={[
            ["reserve",    fmtRat(treasury?.reserve, 2)],
            ["peg rate",   (treasury?.peg_rate ?? 0).toFixed(4)],
            ["updated",    timeAgo(treasury?.last_updated ?? "")],
          ]}
          accent={COLORS.brand}
        />
        <StatPanel
          title="Members"
          width="33.33%"
          primary={String(snapshot.member_count)}
          secondary="active"
          meta={[
            ["coin value", fmtRat(snapshot.member_coin_value, 4)],
            ["block",      `#${snapshot.block_height}`],
            ["networks",   String(snapshot.networks.length)],
          ]}
          accent={COLORS.accent}
        />
        <StatPanel
          title="Your Member Value"
          width="33.33%"
          primary={fmtRat(myValue, 4)}
          secondary={me ? me.id : "logged out"}
          meta={[
            ["networks",   me ? `${me.networks.length}` : "—"],
            ["businesses", me ? `${me.businesses.length}` : "—"],
            ["auto-rebal", "ON"],
          ]}
          accent={COLORS.ok}
        />
      </box>

      {/* Middle row: 3 panels */}
      <box flexDirection="row" height={7} width="100%" flexShrink={0}>
        <StatPanel
          title="24h Volume"
          width="33.33%"
          primary={fmtRat(snapshot.volume_24h, 2)}
          secondary={treasury?.currency ?? "USD"}
          meta={[
            ["txns (24h)", String(snapshot.recent_activity.filter((t) => Date.now() - new Date(t.timestamp).getTime() < 86_400_000).length)],
            ["avg/block",  snapshot.block_height > 0 ? (snapshot.recent_activity.length / Math.max(1, snapshot.block_height)).toFixed(2) : "0"],
            ["last block", timeAgo(snapshot.recent_activity[0]?.timestamp ?? "")],
          ]}
          accent={COLORS.info}
        />
        <StatPanel
          title="Active Pledges"
          width="33.33%"
          primary={String(pledgesActive)}
          secondary={`of ${snapshot.pledges.length} total`}
          meta={[
            ["recurring",    String(pledgeRecurring)],
            ["supporters",   String(snapshot.pledges.reduce((acc, p) => acc + p.supporters.length, 0))],
            ["total raised", fmtRat(snapshot.pledges.reduce((acc, p) => acc + ratToNum(p.raised), 0).toString(), 2)],
          ]}
          accent={COLORS.warn}
        />
        <StatPanel
          title="30d Spend Limit"
          width="33.33%"
          primary={`${spendPct.toFixed(1)}%`}
          secondary={me ? `used by ${me.id}` : "log in to track"}
          progress={spendPct}
          meta={[
            ["used",     fmtRat(me?.spend_used_30d, 2)],
            ["limit",    fmtRat(me?.spend_allowance_30d, 2)],
            ["remaining", fmtRat((mySpendLimit - mySpendUsed).toString(), 2)],
          ]}
          accent={spendPct > 80 ? COLORS.err : COLORS.accent}
        />
      </box>

      {/* Bottom: full-width recent activity */}
      <box flexGrow={1} marginTop={0}>
        <ActivityLog title="Recent Activity" height="100%" />
      </box>
    </box>
  )
}

/**
 * Loading dashboard — shown while Julia is starting / precompiling.
 * Replaces the previous build's "Downloading 73.6%" mock-progress with
 * a clean indeterminate loading bar + the actual Julia stdout/stderr
 * streaming live into the activity panel.
 */
function LoadingDashboard() {
  const { status } = useStore()
  const label =
    status === "starting"  ? "starting julia" :
    status === "compiling" ? "compiling packages" :
    "connecting"

  return (
    <box flexDirection="column" flexGrow={1} padding={1}>
      <box
        borderStyle="double"
        border={true}
        borderColor={COLORS.brand}
        backgroundColor={COLORS.bgPanel}
        padding={2}
        flexDirection="column"
        alignItems="center"
        justifyContent="center"
        height={12}
      >
        <T color={COLORS.brand} bold>
          {" ◆ aequchain — ephemeral testnet "}
        </T>
        <box marginTop={1} marginBottom={1}>
          <LoadingBar width={48} label={label} />
        </box>
        <T color={COLORS.muted}>
          {" capturing julia output — this is the loading dashboard "}
        </T>
      </box>
      <box flexGrow={1} marginTop={1}>
        <ActivityLog title="Loading Dashboard — Live Julia Output" height="100%" />
      </box>
    </box>
  )
}

// ---------------------------------------------------------------------------
// Stat panel sub-component
// ---------------------------------------------------------------------------

function StatPanel({
  title,
  primary,
  secondary,
  meta,
  progress,
  accent,
  width,
}: {
  title: string
  primary: string
  secondary: string
  meta?: [string, string][]
  progress?: number
  accent: string
  width?: number | `${number}%`
}) {
  return (
    <box
      width={width}
      borderStyle="rounded"
      border={true}
      borderColor={COLORS.border}
      backgroundColor={COLORS.bgPanel}
      title={title}
      titleColor={accent}
      titleAlignment="left"
      paddingX={1}
      paddingY={0}
      flexDirection="column"
      margin={0}
    >
      <box flexDirection="row" height={2} alignItems="center">
        <T color={accent} bold>
          {primary}
        </T>
        <T color={COLORS.textDim}> {secondary}</T>
      </box>
      {typeof progress === "number" && (
        <ProgressBar pct={progress} color={accent} />
      )}
      {meta && meta.length > 0 && (
        <box flexDirection="column" marginTop={0}>
          {meta.slice(0, 4).map(([k, v]) => (
            <box key={k} flexDirection="row" height={1}>
              <T color={COLORS.muted}>{` ${truncate(k, 12).padEnd(12)} `}</T>
              <T color={COLORS.text}>{truncate(v, 22)}</T>
            </box>
          ))}
        </box>
      )}
    </box>
  )
}

function ProgressBar({ pct, color }: { pct: number; color: string }) {
  const width = 24
  const filled = Math.round((pct / 100) * width)
  return (
    <box flexDirection="row" height={1}>
      <T color={COLORS.muted}>{" ["}</T>
      <T color={color} bold>{"█".repeat(filled)}</T>
      <T color={COLORS.dim}>{"░".repeat(width - filled)}</T>
      <T color={COLORS.muted}>{"] "}</T>
    </box>
  )
}

function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + "…" : s
}
