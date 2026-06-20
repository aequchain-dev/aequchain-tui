/**
 * aequchain-tui — src/screens/Identity.tsx
 *
 * Lists all members with their value, networks, businesses, and 30d spend.
 * Supports login/logout/join/withdraw commands via the command bar.
 */

import { useStore } from "../state/store.tsx"
import { ActivityLog } from "../components/ActivityLog.tsx"
import { NotReady } from "../components/NotReady.tsx"
import { COLORS, fmtRat, ratToNum, timeAgo } from "../lib/theme.ts"
import { T } from "../components/T.tsx"

export function Identity() {
  const { snapshot } = useStore()
  if (!snapshot) return <NotReady screenTitle="Identity" />

  const members = snapshot.members
  const me = snapshot.current_user

  return (
    <box flexDirection="column" flexGrow={1}>
      <box
        height={6}
        borderStyle="rounded"
        border={true}
        borderColor={COLORS.brand}
        backgroundColor={COLORS.bgPanel}
        title="Identity"
        titleColor={COLORS.brand}
        titleAlignment="left"
        paddingX={1}
        flexDirection="column"
      >
        <box flexDirection="row" height={1}>
          <T color={COLORS.muted}>{" members: "}</T>
          <T color={COLORS.accent} bold>{members.length}</T>
          <T color={COLORS.muted}>{"  current user: "}</T>
          <T color={me ? COLORS.ok : COLORS.warn} bold>{me || "(logged out)"}</T>
        </box>
        <box flexDirection="row" height={1}>
          <T color={COLORS.muted}>{" member coin value: "}</T>
          <T color={COLORS.text} bold>{fmtRat(snapshot.member_coin_value, 4)}</T>
          <T color={COLORS.muted}>{"  treasury: "}</T>
          <T color={COLORS.text} bold>{fmtRat(snapshot.treasury?.total, 2)} {snapshot.treasury?.currency}</T>
        </box>
        <box flexDirection="row" height={1}>
          <T color={COLORS.muted}>{" commands: "}</T>
          <T color={COLORS.text}>{"login <id>  logout  join <id> [deposit]  withdraw <id> <amount> [purpose]  exit_member <id>"}</T>
        </box>
      </box>

      <box flexGrow={1} marginTop={0} flexDirection="row">
        {/* Members table */}
        <box flexGrow={2} marginRight={0}>
          <MembersTable members={members} current={me} />
        </box>
        {/* Activity */}
        <box flexGrow={1}>
          <ActivityLog title="Activity" height="100%" />
        </box>
      </box>
    </box>
  )
}

function MembersTable({ members, current }: { members: ReturnType<typeof useStore>["snapshot"] extends infer S ? S extends { members: infer M } ? M : never : never; current: string }) {
  return (
    <box
      height="100%"
      borderStyle="rounded"
      border={true}
      borderColor={COLORS.border}
      backgroundColor={COLORS.bgPanel}
      title="Members"
      titleColor={COLORS.accent}
      titleAlignment="left"
      flexDirection="column"
      paddingX={1}
      paddingY={0}
      overflow="hidden"
    >
      <scrollbox flexGrow={1} overflow="hidden" stickyScroll={true} scrollY={true}>
        {/* Header */}
        <box flexDirection="row" height={1} flexShrink={0}>
          <T color={COLORS.muted} bold>{" id          "}</T>
          <T color={COLORS.muted} bold>{"value          "}</T>
          <T color={COLORS.muted} bold>{"networks   "}</T>
          <T color={COLORS.muted} bold>{"biz  "}</T>
          <T color={COLORS.muted} bold>{"30d used       "}</T>
          <T color={COLORS.muted} bold>{"joined    "}</T>
        </box>
        {members.length === 0 ? (
          <T color={COLORS.muted}>{" (no members — run: demo)"}</T>
        ) : (
          members.map((m) => {
            const isMe = m.id === current
            const used = ratToNum(m.spend_used_30d)
            const limit = ratToNum(m.spend_allowance_30d)
            const pct = limit > 0 ? (used / limit) * 100 : 0
            const spendColor = pct > 80 ? COLORS.err : pct > 50 ? COLORS.warn : COLORS.ok
            return (
              <box key={m.id} flexDirection="row" height={1} flexShrink={0}>
                <T color={isMe ? COLORS.brand : COLORS.text} bold={isMe}>
                  {` ${pad(m.id, 11)}`}
                </T>
                <T color={COLORS.accent}>{`${pad(fmtRat(m.value, 4), 15)}`}</T>
                <T color={COLORS.textDim}>{`${pad(m.networks.join(",") || "—", 11)}`}</T>
                <T color={COLORS.textDim}>{`${pad(String(m.businesses.length), 5)}`}</T>
                <T color={spendColor}>{`${pad(`${pct.toFixed(1)}%`, 15)}`}</T>
                <T color={COLORS.muted}>{` ${timeAgo(m.joined_at)}`}</T>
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
