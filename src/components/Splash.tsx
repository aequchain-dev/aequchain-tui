/**
 * aequchain-tui — src/components/Splash.tsx
 *
 * Brief splash screen shown for ~1.2s on TUI startup. Displays the aequchain
 * brand mark + version + tagline, then fades into the main App.
 *
 * The splash is non-blocking: it renders over the App, and the App is fully
 * mounted underneath so by the time the splash fades, the dashboard is ready
 * (or showing the loading state if Julia is still starting).
 */

import { useEffect, useState } from "react"
import { COLORS, THEME } from "../lib/theme.ts"
import { T } from "./T.tsx"

const SPLASH_DURATION_MS = 1200

export function Splash({ onDone }: { onDone: () => void }) {
  const [opacity, setOpacity] = useState(1)

  useEffect(() => {
    // Hold at full opacity, then fade out in the last 300ms.
    const fadeStart = SPLASH_DURATION_MS - 300
    const fadeTimer = setTimeout(() => setOpacity(0), fadeStart)
    const doneTimer = setTimeout(onDone, SPLASH_DURATION_MS)
    return () => {
      clearTimeout(fadeTimer)
      clearTimeout(doneTimer)
    }
  }, [onDone])

  return (
    <box
      position="absolute"
      top={0}
      left={0}
      width="100%"
      height="100%"
      backgroundColor={COLORS.bg}
      flexDirection="column"
      alignItems="center"
      justifyContent="center"
      opacity={opacity}
      zIndex={1000}
    >
      <box flexDirection="column" alignItems="center">
        {/* Brand mark — stacked diamonds forming a stylized 'A' shape */}
        <T color={COLORS.brand} bold>
          {"                    ◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆"}
        </T>
        <box marginTop={1}>
          <T color={COLORS.brand} bold>
            {"              ◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆"}
          </T>
        </box>
        <box marginTop={1}>
          <T color={COLORS.brand} bold>
            {"                        ◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆◆"}
          </T>
        </box>
        <box marginTop={2} marginBottom={1}>
          <T color={COLORS.brand} bold>
            {"  ◆  aequchain  "}
          </T>
        </box>
        <T color={COLORS.textDim}>
          {"  Universal Equidistributed Blockchain  "}
        </T>
        <T color={COLORS.muted}>
          {"  ephemeral testnet · tui v1.0  "}
        </T>
        <box marginTop={2}>
          <T color={COLORS.accent} bold>
            {"  loading…  "}
          </T>
        </box>
        <box marginTop={1}>
          <T color={COLORS.dim}>
            {`  theme: ${THEME}  ·  press q to quit, 1-8 to switch screens  `}
          </T>
        </box>
      </box>
    </box>
  )
}
