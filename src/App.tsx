/**
 * aequchain-tui — src/App.tsx
 *
 * Top-level layout + global keyboard router. Owns:
 *   • Splash screen (1.2s on startup)
 *   • Header (persistent)
 *   • Screen router (8 screens)
 *   • Footer (persistent)
 *   • CommandBar overlay (when open)
 *
 * Keyboard:
 *   ←/→     cycle screens
 *   1-8     jump to screen N
 *   :       open command bar
 *   r       refresh snapshot
 *   ?       toggle help (TODO: future)
 *   q       quit (clean Julia teardown)
 *   Ctrl-C  quit (clean Julia teardown)
 *
 * Mouse:
 *   Click on a tab in the footer → switch screen.
 *   (Tab clicks are handled by the Footer's onClick handlers, but we also
 *    expose a screen setter via the store.)
 */

import { useState } from "react"
import { useKeyboard, useRenderer } from "@opentui/react"
import { useStore } from "./state/store.tsx"
import { Header } from "./components/Header.tsx"
import { Footer } from "./components/Footer.tsx"
import { CommandBar } from "./components/CommandBar.tsx"
import { Splash } from "./components/Splash.tsx"
import { Dashboard } from "./screens/Dashboard.tsx"
import { Identity } from "./screens/Identity.tsx"
import { Networks } from "./screens/Networks.tsx"
import { Businesses } from "./screens/Businesses.tsx"
import { Pledges } from "./screens/Pledges.tsx"
import { Node } from "./screens/Node.tsx"
import { Consensus } from "./screens/Consensus.tsx"
import { Console } from "./screens/Console.tsx"
import type { ScreenId } from "./lib/types.ts"
import { COLORS } from "./lib/theme.ts"

const SCREEN_ORDER: ScreenId[] = [
  "dashboard", "identity", "networks", "businesses",
  "pledges", "node", "consensus", "console",
]

const KEY_TO_SCREEN: Record<string, ScreenId> = {
  "1": "dashboard",
  "2": "identity",
  "3": "networks",
  "4": "businesses",
  "5": "pledges",
  "6": "node",
  "7": "consensus",
  "8": "console",
}

export function App() {
  const { screen, setScreen, setCommandBarOpen, commandBarOpen, refresh } = useStore()
  const renderer = useRenderer()
  // Splash screen — shown for ~1.2s on startup, then dismissed.
  // Disable splash via AEQUCHAIN_NO_SPLASH=1.
  const [showSplash, setShowSplash] = useState(process.env.AEQUCHAIN_NO_SPLASH !== "1")

  useKeyboard((key) => {
    // If the command bar is open, it captures all input.
    if (commandBarOpen) return

    const name = key.name

    // Quit
    if (name === "q" || (key.ctrl && name === "c")) {
      try { renderer.destroy() } catch {}
      process.exit(0)
      return
    }

    // Number keys → jump to screen
    if (KEY_TO_SCREEN[name]) {
      setScreen(KEY_TO_SCREEN[name])
      return
    }

    // Left/Right arrows → cycle screens
    if (name === "left") {
      const i = SCREEN_ORDER.indexOf(screen)
      setScreen(SCREEN_ORDER[(i - 1 + SCREEN_ORDER.length) % SCREEN_ORDER.length])
      return
    }
    if (name === "right") {
      const i = SCREEN_ORDER.indexOf(screen)
      setScreen(SCREEN_ORDER[(i + 1) % SCREEN_ORDER.length])
      return
    }

    // Open command bar
    if (name === ":" || name === ";") {
      setCommandBarOpen(true)
      return
    }

    // Refresh
    if (name === "r") {
      refresh()
      return
    }
  })

  return (
    <box
      flexDirection="column"
      width="100%"
      height="100%"
      backgroundColor={COLORS.bg}
      padding={0}
      overflow="hidden"
    >
      <Header />
      <box flexGrow={1} flexShrink={1} flexDirection="column" overflow="hidden">
        {screen === "dashboard"  && <Dashboard />}
        {screen === "identity"   && <Identity />}
        {screen === "networks"   && <Networks />}
        {screen === "businesses" && <Businesses />}
        {screen === "pledges"    && <Pledges />}
        {screen === "node"       && <Node />}
        {screen === "consensus"  && <Consensus />}
        {screen === "console"    && <Console />}
      </box>
      <Footer />
      <CommandBar />
      {showSplash && <Splash onDone={() => setShowSplash(false)} />}
    </box>
  )
}
