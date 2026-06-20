/**
 * aequchain-tui :: scripts/snapshot.tsx
 *
 * Headless snapshot test — renders the App in a mock renderer and captures
 * a single frame. Useful for:
 *   • CI smoke testing
 *   • Visual regression (diff against previous snapshot)
 *   • Development without a TTY
 *
 * Usage:
 *   bun run scripts/snapshot.tsx                  # default: dashboard
 *   SCREEN=pledges bun run scripts/snapshot.tsx   # any of the 8 screens
 */

import { createTestRenderer } from "@opentui/core/testing"
import { createRoot } from "@opentui/react"
import "@opentui/react/runtime-plugin-support"
import { JuliaBridge } from "../src/lib/julia-bridge.ts"
import { BridgeProvider, useStore } from "../src/state/store.tsx"
import { App } from "../src/App.tsx"

// Disable splash so snapshots show actual screens.
process.env.AEQUCHAIN_NO_SPLASH = "1"
import type { ScreenId } from "../src/lib/types.ts"

const SCREEN = (process.env.SCREEN as ScreenId) || "dashboard"

const setup = await createTestRenderer({
  width: 110,
  height: 32,
  useMouse: true,
  exitOnCtrlC: false,
  screenMode: "alternate-screen",
})

const bridge = new JuliaBridge({
  juliaBin: "julia",
  rpcScript: "/dev/null",
  simulate: true,
  cwd: process.cwd(),
})

await bridge.start()

function AppWithScreen({ screen }: { screen: ScreenId }) {
  const store = useStore()
  if (store.screen !== screen) {
    setTimeout(() => store.setScreen(screen), 0)
  }
  return <App />
}

const root = createRoot(setup.renderer)
root.render(
  <BridgeProvider bridge={bridge}>
    <AppWithScreen screen={SCREEN} />
  </BridgeProvider>,
)

// Wait for snapshot polling + React reconciliation to settle.
await new Promise((r) => setTimeout(r, 1800))
await setup.flush({ maxPasses: 20 })
await new Promise((r) => setTimeout(r, 500))

const frame = setup.captureCharFrame()
console.log(frame)

await bridge.stop()
setup.renderer.destroy()
process.exit(0)
