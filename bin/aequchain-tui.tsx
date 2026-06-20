/**
 * aequchain-tui — bin/aequchain-tui.ts
 *
 * Entry point. Owns the terminal exclusively:
 *   1. Spawns the Julia JSON-RPC bridge (or built-in simulator) with PIPED stdio.
 *      Nothing from Julia ever touches the parent terminal — its stdout/stderr
 *      are captured and routed into the TUI's "Recent Activity" / "Loading Dashboard"
 *      blocks. This eliminates the terminal bleed-through seen in previous builds.
 *   2. Creates the OpenTUI renderer (alternate screen buffer, raw stdin, mouse).
 *   3. Mounts the React tree.
 *   4. Hooks process signals so SIGINT/SIGTERM cleanly tear down both the Julia
 *      child and the alternate screen buffer.
 */

import { createCliRenderer } from "@opentui/core"
import { createRoot } from "@opentui/react"
import "./scripts/runtime-plugin-support.ts"
import { App } from "../src/App.tsx"
import { JuliaBridge } from "../src/lib/julia-bridge.ts"
import { BridgeProvider } from "../src/state/store.tsx"

const isTTY = process.stdin.isTTY && process.stdout.isTTY
const SIMULATE = process.env.AEQUCHAIN_SIMULATE === "1"
const JULIA_BIN = process.env.AEQUCHAIN_JULIA || "julia"
const RPC_SCRIPT = process.env.AEQUCHAIN_RPC || new URL("../julia/rpc-server.jl", import.meta.url).pathname

if (!isTTY && !SIMULATE) {
  // Allow --simulate to run headless (for snapshots / CI). Otherwise require a TTY.
  if (!process.env.AEQUCHAIN_ALLOW_NO_TTY) {
    console.error("aequchain-tui: interactive TUI requires a TTY. Set AEQUCHAIN_SIMULATE=1 for headless snapshot mode.")
    process.exit(1)
  }
}

async function main() {
  // -----------------------------------------------------------------------
  // 1. Julia bridge — captures 100% of child stdout/stderr.
  // -----------------------------------------------------------------------
  const bridge = new JuliaBridge({
    juliaBin: JULIA_BIN,
    rpcScript: RPC_SCRIPT,
    simulate: SIMULATE || !isTTY,
    cwd: process.cwd(),
  })

  bridge.on("raw", (line: string, stream: "stdout" | "stderr") => {
    // Routed into the TUI by the store via bridge.subscribe().
    // Also mirrored to stderr (NOT stdout) so non-TTY runs can still see Julia.
    if (!isTTY) process.stderr.write(`[julia:${stream}] ${line}\n`)
  })

  await bridge.start()

  // -----------------------------------------------------------------------
  // 2. OpenTUI renderer — owns alternate screen buffer + raw stdin + mouse.
  // -----------------------------------------------------------------------
  const renderer = await createCliRenderer({
    stdin: process.stdin as NodeJS.ReadStream,
    stdout: process.stdout as NodeJS.WriteStream,
    exitOnCtrlC: false, // we handle Ctrl-C ourselves for clean Julia teardown
    useMouse: true,
    enableMouseMovement: false,
    screenMode: "alternate-screen",
    clearOnShutdown: true,
  })

  // -----------------------------------------------------------------------
  // 3. React mount.
  // -----------------------------------------------------------------------
  const root = createRoot(renderer)
  root.render(
    <BridgeProvider bridge={bridge}>
      <App />
    </BridgeProvider>,
  )

  // -----------------------------------------------------------------------
  // 4. Cleanup wiring.
  // -----------------------------------------------------------------------
  let tearingDown = false
  const teardown = async (signal: string) => {
    if (tearingDown) return
    tearingDown = true
    try {
      await bridge.stop()
    } catch {}
    try {
      renderer.destroy()
    } catch {}
    process.exit(0)
  }
  process.on("SIGINT", () => teardown("SIGINT"))
  process.on("SIGTERM", () => teardown("SIGTERM"))
  process.on("SIGHUP", () => teardown("SIGHUP"))
  process.on("exit", () => {
    try { bridge.kill() } catch {}
  })
}

main().catch((err) => {
  console.error("aequchain-tui fatal:", err)
  process.exit(1)
})
