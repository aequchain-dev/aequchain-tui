/**
 * aequchain-tui — src/screens/Console.tsx
 *
 * The full-screen activity console. Shows every byte of output captured
 * from the Julia subprocess (stdout/stderr/rpc) plus TUI-side events.
 * This is the "I want to see what Julia is doing" screen — when Julia is
 * precompiling or starting up, this is where you watch it happen IN the
 * TUI instead of on the parent terminal.
 *
 * Also includes a quick-reference command catalog.
 */

import { useStore } from "../state/store.tsx"
import { ActivityLog } from "../components/ActivityLog.tsx"
import { COLORS } from "../lib/theme.ts"
import { COMMANDS } from "../lib/commands.ts"
import { T } from "../components/T.tsx"

export function Console() {
  const { status, statusLabel } = useStore()
  return (
    <box flexDirection="column" flexGrow={1}>
      <box
        height={3}
        borderStyle="rounded"
        border={true}
        borderColor={COLORS.brand}
        backgroundColor={COLORS.bgPanel}
        title="Console"
        titleColor={COLORS.brand}
        titleAlignment="left"
        paddingX={1}
        flexDirection="column"
      >
        <box flexDirection="row" height={1}>
          <T color={COLORS.muted}>{" bridge status: "}</T>
          <T color={status === "ready" ? COLORS.ok : status === "simulating" ? COLORS.warn : status === "error" ? COLORS.err : COLORS.info} bold>
            {statusLabel}
          </T>
          <T color={COLORS.muted}>{"  — all julia subprocess output is captured here (not on your terminal)"}</T>
        </box>
      </box>

      <box flexGrow={1} flexDirection="row">
        {/* Activity log */}
        <box flexGrow={2}>
          <ActivityLog title="Live Julia Output" height="100%" />
        </box>

        {/* Command catalog */}
        <box
          flexGrow={1}
          borderStyle="rounded"
          border={true}
          borderColor={COLORS.border}
          backgroundColor={COLORS.bgPanel}
          title="Command Catalog"
          titleColor={COLORS.accent}
          titleAlignment="left"
          paddingX={1}
          paddingY={0}
          overflow="hidden"
        >
          <scrollbox flexGrow={1} overflow="hidden" stickyScroll={false} scrollY={true}>
            <T color={COLORS.muted} bold>{"press : to issue a command\n"}</T>
            {COMMANDS.map((c) => (
              <box key={c.name} flexDirection="column" marginTop={0} flexShrink={0}>
                <box flexDirection="row" height={1}>
                  <T color={COLORS.brand} bold>{` ${c.name}`}</T>
                  {c.aliases?.map((a) => (
                    <T key={a} color={COLORS.muted}>{`  (${a})`}</T>
                  ))}
                </box>
                <box flexDirection="row" height={1}>
                  <T color={COLORS.textDim}>{`   ${c.args.map((a) => `<${a.name}>`).join(" ")}`}</T>
                </box>
                <box flexDirection="row" height={1}>
                  <T color={COLORS.muted}>{`   ${truncate(c.description, 50)}`}</T>
                </box>
              </box>
            ))}
          </scrollbox>
        </box>
      </box>
    </box>
  )
}

function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + "…" : s
}
