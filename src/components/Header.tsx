/**
 * aequchain-tui — src/components/Header.tsx
 *
 * Persistent header bar shown at the top of every screen. Shows:
 *   • aequchain brand + "Universal Equidistributed Blockchain"
 *   • block height (from snapshot)
 *   • status badge (JULIA LIVE / SIMULATION / STARTING / COMPILING / ERROR)
 *   • current user (from snapshot)
 *
 * The status badge is the key "is this real?" indicator. When Julia is
 * live, it reads "JULIA LIVE" in green; when the simulator is running,
 * it reads "SIMULATION" in orange — so the user is never misled into
 * thinking mock data is real.
 */

import { useStore } from "../state/store.tsx"
import { COLORS } from "../lib/theme.ts"
import { T } from "./T.tsx"

export function Header() {
  const { statusLabel, status, snapshot } = useStore()

  const badgeColor =
    status === "ready" ? COLORS.ok :
    status === "simulating" ? COLORS.warn :
    status === "error" ? COLORS.err :
    status === "compiling" ? COLORS.info :
    status === "starting" ? COLORS.info :
    COLORS.muted

  const blockHeight = snapshot?.block_height ?? 0
  const currentUser = snapshot?.current_user || "—"

  return (
    <box
      height={3}
      width="100%"
      borderStyle="single"
      border={true}
      borderColor={COLORS.brand}
      backgroundColor={COLORS.bgAlt}
      flexDirection="row"
      alignItems="center"
      paddingX={1}
    >
      <T color={COLORS.brand} bold>
        {" ◆ aequchain "}
      </T>
      <T color={COLORS.textDim}>
        {" Universal Equidistributed Blockchain "}
      </T>
      <box flexGrow={1} />
      <T color={COLORS.textLabel}>{" block "}</T>
      <T color={COLORS.accent} bold>{`#${blockHeight} `}</T>
      <T color={COLORS.textLabel}>{" user "}</T>
      <T color={COLORS.text} bold>{`${currentUser} `}</T>
      <T color={COLORS.textLabel}>{" ["}</T>
      <T color={badgeColor} bold>{statusLabel}</T>
      <T color={COLORS.textLabel}>{"] "}</T>
    </box>
  )
}
