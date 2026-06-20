/**
 * aequchain-tui — src/screens/Businesses.tsx
 */

import { useStore } from "../state/store.tsx"
import { ActivityLog } from "../components/ActivityLog.tsx"
import { NotReady } from "../components/NotReady.tsx"
import { COLORS, fmtRat, ratToNum, timeAgo } from "../lib/theme.ts"
import { T } from "../components/T.tsx"

export function Businesses() {
  const { snapshot } = useStore()
  if (!snapshot) return <NotReady screenTitle="Businesses" />
  const bus = snapshot.businesses

  return (
    <box flexDirection="column" flexGrow={1}>
      <box
        height={5}
        borderStyle="rounded"
        border={true}
        borderColor={COLORS.brand}
        backgroundColor={COLORS.bgPanel}
        title="Businesses"
        titleColor={COLORS.brand}
        titleAlignment="left"
        paddingX={1}
        flexDirection="column"
      >
        <box flexDirection="row" height={1}>
          <T color={COLORS.muted}>{" businesses: "}</T>
          <T color={COLORS.accent} bold>{bus.length}</T>
          <T color={COLORS.muted}>{"  total employees: "}</T>
          <T color={COLORS.text} bold>{bus.reduce((a, b) => a + b.employees.length, 0)}</T>
          <T color={COLORS.muted}>{"  avg EC: "}</T>
          <T color={COLORS.text} bold>
            {bus.length > 0 ? `${(bus.reduce((a, b) => a + b.contribution_rate, 0) / bus.length * 100).toFixed(2)}%` : "—"}
          </T>
        </box>
        <box flexDirection="row" height={1}>
          <T color={COLORS.muted}>{" commands: "}</T>
          <T color={COLORS.text}>{"create_bus <name> <net> [ec]  set_ec <bus> <rate>  hire <bus> <member>  bus_withdraw <bus> <amount> [purpose]"}</T>
        </box>
      </box>

      <box flexGrow={1} flexDirection="row">
        <box flexGrow={2}>
          <BusinessesTable bus={bus} />
        </box>
        <box flexGrow={1}>
          <ActivityLog title="Activity" height="100%" />
        </box>
      </box>
    </box>
  )
}

function BusinessesTable({ bus }: { bus: ReturnType<typeof useStore>["snapshot"] extends infer S ? S extends { businesses: infer B } ? B : never : never }) {
  return (
    <box
      height="100%"
      borderStyle="rounded"
      border={true}
      borderColor={COLORS.border}
      backgroundColor={COLORS.bgPanel}
      title="Businesses"
      titleColor={COLORS.accent}
      titleAlignment="left"
      flexDirection="column"
      paddingX={1}
      paddingY={0}
      overflow="hidden"
    >
      <scrollbox flexGrow={1} overflow="hidden" stickyScroll={true} scrollY={true}>
        <box flexDirection="row" height={1} flexShrink={0}>
          <T color={COLORS.muted} bold>{" id          "}</T>
          <T color={COLORS.muted} bold>{"name         "}</T>
          <T color={COLORS.muted} bold>{"owner  "}</T>
          <T color={COLORS.muted} bold>{"net  "}</T>
          <T color={COLORS.muted} bold>{"ec    "}</T>
          <T color={COLORS.muted} bold>{"emp"}</T>
        </box>
        {bus.length === 0 ? (
          <T color={COLORS.muted}>{" (no businesses — run: create_bus <name> <net> [ec])"}</T>
        ) : (
          bus.map((b) => (
            <box key={b.id} flexDirection="column" flexShrink={0}>
              <box flexDirection="row" height={1}>
                <T color={COLORS.brand} bold>{` ${pad(b.id, 12)}`}</T>
                <T color={COLORS.text}>{`${pad(b.name, 13)}`}</T>
                <T color={COLORS.accent}>{`${pad(b.owner, 7)}`}</T>
                <T color={COLORS.textDim}>{`${pad(b.net_id, 5)}`}</T>
                <T color={COLORS.warn}>{`${pad((b.contribution_rate * 100).toFixed(2) + "%", 5)}`}</T>
                <T color={COLORS.text}>{`${pad(String(b.employees.length), 3)}`}</T>
              </box>
              <box flexDirection="row" height={1}>
                <T color={COLORS.muted}>{"   employees: "}</T>
                <T color={COLORS.textDim}>
                  {b.employees.length > 0 ? b.employees.join(", ") : "(none)"}
                </T>
              </box>
              <box flexDirection="row" height={1}>
                <T color={COLORS.muted}>{"   spend 30d: "}</T>
                <T color={COLORS.warn}>
                  {fmtRat(b.thirty_day_used, 2)}{" / "}{fmtRat(b.monthly_max, 2)}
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
