/**
 * aequchain-tui — src/screens/Networks.tsx
 */

import { useStore } from "../state/store.tsx"
import { ActivityLog } from "../components/ActivityLog.tsx"
import { NotReady } from "../components/NotReady.tsx"
import { COLORS, fmtRat, timeAgo } from "../lib/theme.ts"
import { T } from "../components/T.tsx"

export function Networks() {
  const { snapshot } = useStore()
  if (!snapshot) return <NotReady screenTitle="Networks" />
  const nets = snapshot.networks

  return (
    <box flexDirection="column" flexGrow={1}>
      <box
        height={5}
        borderStyle="rounded"
        border={true}
        borderColor={COLORS.brand}
        backgroundColor={COLORS.bgPanel}
        title="Networks"
        titleColor={COLORS.brand}
        titleAlignment="left"
        paddingX={1}
        flexDirection="column"
      >
        <box flexDirection="row" height={1}>
          <T color={COLORS.muted}>{" networks: "}</T>
          <T color={COLORS.accent} bold>{nets.length}</T>
          <T color={COLORS.muted}>{"  total members across nets: "}</T>
          <T color={COLORS.text} bold>{nets.reduce((a, n) => a + n.members.length, 0)}</T>
        </box>
        <box flexDirection="row" height={1}>
          <T color={COLORS.muted}>{" commands: "}</T>
          <T color={COLORS.text}>{"create_net <name> <denom> <rate>  join_net <member> <net>  transfer_net <member> <from> <to>"}</T>
        </box>
      </box>

      <box flexGrow={1} flexDirection="row">
        <box flexGrow={2}>
          <NetworksTable nets={nets} members={snapshot.members} />
        </box>
        <box flexGrow={1}>
          <ActivityLog title="Activity" height="100%" />
        </box>
      </box>
    </box>
  )
}

function NetworksTable({ nets, members }: { nets: ReturnType<typeof useStore>["snapshot"] extends infer S ? S extends { networks: infer N } ? N : never : never; members: ReturnType<typeof useStore>["snapshot"] extends infer S ? S extends { members: infer M } ? M : never : never }) {
  return (
    <box
      height="100%"
      borderStyle="rounded"
      border={true}
      borderColor={COLORS.border}
      backgroundColor={COLORS.bgPanel}
      title="Networks"
      titleColor={COLORS.accent}
      titleAlignment="left"
      flexDirection="column"
      paddingX={1}
      paddingY={0}
      overflow="hidden"
    >
      <scrollbox flexGrow={1} overflow="hidden" stickyScroll={true} scrollY={true}>
        <box flexDirection="row" height={1} flexShrink={0}>
          <T color={COLORS.muted} bold>{"id        "}</T>
          <T color={COLORS.muted} bold>{"name        "}</T>
          <T color={COLORS.muted} bold>{"denom "}</T>
          <T color={COLORS.muted} bold>{"peg    "}</T>
          <T color={COLORS.muted} bold>{"mem "}</T>
          <T color={COLORS.muted} bold>{"created"}</T>
        </box>
        {nets.length === 0 ? (
          <T color={COLORS.muted}>{" (no networks — run: create_net <name> <denom> <rate>)"}</T>
        ) : (
          nets.map((n) => (
            <box key={n.id} flexDirection="column" flexShrink={0}>
              <box flexDirection="row" height={1}>
                <T color={COLORS.brand} bold>{`${pad(n.id, 10)}`}</T>
                <T color={COLORS.text}>{`${pad(n.name, 12)}`}</T>
                <T color={COLORS.accent}>{`${pad(n.denom, 6)}`}</T>
                <T color={COLORS.textDim}>{`${pad(n.peg_rate.toFixed(4), 7)}`}</T>
                <T color={COLORS.text}>{`${pad(String(n.members.length), 4)}`}</T>
                <T color={COLORS.muted}>{` ${timeAgo(n.created_at)}`}</T>
              </box>
              <box flexDirection="row" height={1}>
                <T color={COLORS.muted}>{"   members: "}</T>
                <T color={COLORS.textDim}>
                  {n.members.length > 0 ? n.members.join(", ") : "(none)"}
                </T>
              </box>
            </box>
          ))
        )}
      </scrollbox>
    </box>
  )
}

function pad(s: string, n: number): string {
  return s.length >= n ? s.slice(0, n) : s + " ".repeat(n - s.length)
}
