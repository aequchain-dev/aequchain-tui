/**
 * aequchain-tui — src/screens/Pledges.tsx
 */

import { useStore } from "../state/store.tsx"
import { ActivityLog } from "../components/ActivityLog.tsx"
import { NotReady } from "../components/NotReady.tsx"
import { COLORS, fmtRat, ratToNum, timeAgo } from "../lib/theme.ts"
import { T } from "../components/T.tsx"

export function Pledges() {
  const { snapshot } = useStore()
  if (!snapshot) return <NotReady screenTitle="Pledges" />
  const pledges = snapshot.pledges

  return (
    <box flexDirection="column" flexGrow={1}>
      <box
        height={5}
        borderStyle="rounded"
        border={true}
        borderColor={COLORS.brand}
        backgroundColor={COLORS.bgPanel}
        title="Pledges"
        titleColor={COLORS.brand}
        titleAlignment="left"
        paddingX={1}
        flexDirection="column"
      >
        <box flexDirection="row" height={1}>
          <T color={COLORS.muted}>{" pledges: "}</T>
          <T color={COLORS.accent} bold>{pledges.length}</T>
          <T color={COLORS.muted}>{"  recurring: "}</T>
          <T color={COLORS.warn} bold>{pledges.filter((p) => p.recurring).length}</T>
          <T color={COLORS.muted}>{"  total raised: "}</T>
          <T color={COLORS.ok} bold>{fmtRat(pledges.reduce((a, p) => a + ratToNum(p.raised), 0).toString(), 2)}</T>
        </box>
        <box flexDirection="row" height={1}>
          <T color={COLORS.muted}>{" commands: "}</T>
          <T color={COLORS.text}>{"create_pledge <name> <target> <net> [purpose]  support <pledge_id> <amount>"}</T>
        </box>
      </box>

      <box flexGrow={1} flexDirection="row">
        <box flexGrow={2}>
          <PledgesTable pledges={pledges} />
        </box>
        <box flexGrow={1}>
          <ActivityLog title="Activity" height="100%" />
        </box>
      </box>
    </box>
  )
}

function PledgesTable({ pledges }: { pledges: ReturnType<typeof useStore>["snapshot"] extends infer S ? S extends { pledges: infer P } ? P : never : never }) {
  return (
    <box
      height="100%"
      borderStyle="rounded"
      border={true}
      borderColor={COLORS.border}
      backgroundColor={COLORS.bgPanel}
      title="Pledges"
      titleColor={COLORS.accent}
      titleAlignment="left"
      flexDirection="column"
      paddingX={1}
      paddingY={0}
      overflow="hidden"
    >
      <scrollbox flexGrow={1} overflow="hidden" stickyScroll={true} scrollY={true}>
        <box flexDirection="row" height={1} flexShrink={0}>
          <T color={COLORS.muted} bold>{" id           "}</T>
          <T color={COLORS.muted} bold>{"name          "}</T>
          <T color={COLORS.muted} bold>{"creator "}</T>
          <T color={COLORS.muted} bold>{"net  "}</T>
          <T color={COLORS.muted} bold>{"raised    "}</T>
          <T color={COLORS.muted} bold>{"prog "}</T>
          <T color={COLORS.muted} bold>{"type    "}</T>
        </box>
        {pledges.length === 0 ? (
          <T color={COLORS.muted}>{" (no pledges — run: create_pledge <name> <target> <net> [purpose])"}</T>
        ) : (
          pledges.map((p) => {
            const target = ratToNum(p.target)
            const raised = ratToNum(p.raised)
            const pct = target > 0 ? Math.min(100, (raised / target) * 100) : 0
            const pctColor = pct >= 100 ? COLORS.ok : pct > 50 ? COLORS.warn : COLORS.accent
            return (
              <box key={p.id} flexDirection="column" flexShrink={0}>
                <box flexDirection="row" height={1}>
                  <T color={COLORS.brand} bold>{` ${pad(p.id, 12)}`}</T>
                  <T color={COLORS.text}>{`${pad(p.name, 14)}`}</T>
                  <T color={COLORS.accent}>{`${pad(p.creator, 8)}`}</T>
                  <T color={COLORS.textDim}>{`${pad(p.net_id, 5)}`}</T>
                  <T color={COLORS.ok}>{`${pad(fmtRat(p.raised, 2), 10)}`}</T>
                  <T color={pctColor} bold>{`${pad(pct.toFixed(0) + "%", 5)}`}</T>
                  <text fg={p.is_business ? COLORS.warn : COLORS.info}>
                    {pad(p.recurring ? "recurring" : p.is_business ? "business" : "member", 8)}
                  </text>
                </box>
                <box flexDirection="row" height={1}>
                  <T color={COLORS.muted}>{"   purpose: "}</T>
                  <T color={COLORS.textDim}>{truncate(p.purpose, 50)}</T>
                </box>
                {p.supporters.length > 0 && (
                  <box flexDirection="row" height={1}>
                    <T color={COLORS.muted}>{"   supporters: "}</T>
                    <T color={COLORS.textDim}>
                      {p.supporters.map((s) => `${s.member}(${fmtRat(s.amount, 2)})`).join(", ")}
                    </T>
                  </box>
                )}
              </box>
            )
          })
        )}
      </scrollbox>
    </box>
  )
}

function pad(s: string, n: number): string {
  return s.length >= n ? s.slice(0, n) : s + " ".repeat(n - s.length)
}
function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + "…" : s
}
