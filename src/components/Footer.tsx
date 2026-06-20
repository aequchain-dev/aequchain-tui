/**
 * aequchain-tui — src/components/Footer.tsx
 *
 * Persistent footer showing the 8 screen tabs + global keybindings. Also
 * shows the active screen name + the latest command result message (so
 * the user gets immediate feedback after issuing a command).
 */

import { useStore } from "../state/store.tsx"
import { COLORS } from "../lib/theme.ts"
import type { ScreenId } from "../lib/types.ts"
import { T } from "./T.tsx"

interface TabDef { id: ScreenId; label: string; key: string }

const TABS: TabDef[] = [
  { id: "dashboard",  label: "Dashboard",  key: "1" },
  { id: "identity",   label: "Identity",   key: "2" },
  { id: "networks",   label: "Networks",   key: "3" },
  { id: "businesses", label: "Businesses", key: "4" },
  { id: "pledges",    label: "Pledges",    key: "5" },
  { id: "node",       label: "Node",       key: "6" },
  { id: "consensus",  label: "Consensus",  key: "7" },
  { id: "console",    label: "Console",    key: "8" },
]

export function Footer() {
  const { screen, setScreen, lastCommand, setCommandBarOpen } = useStore()

  return (
    <box
      height={4}
      width="100%"
      borderStyle="single"
      border={true}
      borderColor={COLORS.border}
      backgroundColor={COLORS.bgAlt}
      flexDirection="column"
      paddingX={1}
    >
      <box flexDirection="row" height={1}>
        {TABS.map((t) => {
          const active = screen === t.id
          return (
            <box key={t.id} marginRight={1}>
              <T color={active ? COLORS.accent : COLORS.muted} bold={active}>
                {`${active ? "▸" : " "}[${t.key}] ${t.label} `}
              </T>
            </box>
          )
        })}
      </box>
      <box flexDirection="row" height={1}>
        <T color={COLORS.muted}>{" keys: "}</T>
        <T color={COLORS.text}>{"←/→ tabs  "}</T>
        <T color={COLORS.text}>{"1-8 jump  "}</T>
        <T color={COLORS.text}>{": cmd  "}</T>
        <T color={COLORS.text}>{"r refresh  "}</T>
        <T color={COLORS.text}>{"? help  "}</T>
        <T color={COLORS.text}>{"q quit"}</T>
        <box flexGrow={1} />
        <T
          color={lastCommand?.ok ? COLORS.ok : COLORS.err}
          bold
        >
          {lastCommand ? ` ${lastCommand.ok ? "✓" : "✗"} ${truncate(lastCommand.message, 60)}` : ""}
        </T>
      </box>
    </box>
  )
}

// re-export so setScreen is reachable if needed
export { TABS }

function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + "…" : s
}
