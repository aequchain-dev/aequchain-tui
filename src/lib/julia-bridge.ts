/**
 * aequchain-tui — src/lib/julia-bridge.ts
 *
 * The JuliaBridge owns the Julia subprocess and exposes a typed JSON-RPC
 * client to the React layer. Critical design decisions:
 *
 *   • `stdio: ['pipe', 'pipe', 'pipe']` — Julia's stdout/stderr are NEVER
 *     inherited by the parent terminal. This is what eliminates the
 *     "terminal showing through TUI" bug from previous builds: any output
 *     Julia produces (precompilation, JSON-RPC traffic, errors) goes into
 *     our pipes, gets parsed, and routed into the TUI via `on("raw", ...)`.
 *
 *   • `stdin` is also piped, so Julia never reads from the parent terminal.
 *     This eliminates the "keyboard navigation goes to Konsole behind TUI"
 *     bug: there is no race for stdin. The TUI's `useKeyboard` hook is the
 *     sole consumer of process.stdin (via @opentui/react's renderer).
 *
 *   • When Julia isn't installed (or AEQUCHAIN_SIMULATE=1), we fall back to
 *     a built-in TS simulator that produces the same JSON-RPC responses as
 *     the Julia backend. This lets the TUI be developed and snapshotted in
 *     environments without Julia, while still presenting a faithful demo.
 *
 *   • The simulator is clearly labeled in the UI ("simulation mode") so the
 *     user is never misled into thinking they're talking to a real node.
 */

import { EventEmitter } from "events"
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process"
import { AequchainSimulator } from "./simulator.ts"
import type {
  ActivityLineDTO,
  BridgeStatus,
  RpcRequest,
  RpcResponse,
  StateSnapshotDTO,
} from "./types.ts"

export interface BridgeOptions {
  juliaBin: string
  rpcScript: string
  simulate: boolean
  cwd: string
}

interface PendingRequest {
  resolve: (value: unknown) => void
  reject: (err: Error) => void
  method: string
  started: number
}

/**
 * JSON-RPC bridge to `julia rpc-server.jl`.
 *
 * Wire protocol (one JSON object per line on stdin/stdout):
 *   → {"jsonrpc":"2.0","id":1,"method":"state.snapshot"}
 *   ← {"jsonrpc":"2.0","id":1,"result":{...}}
 *
 * Anything Julia prints to stderr (or non-JSON stdout) is captured as a raw
 * activity line and surfaced in the UI's Recent Activity / Loading blocks.
 */
export class JuliaBridge extends EventEmitter {
  readonly options: BridgeOptions
  status: BridgeStatus = "starting"
  private proc: ChildProcessWithoutNullStreams | null = null
  private sim: AequchainSimulator | null = null
  private nextId = 1
  private pending = new Map<number, PendingRequest>()
  private stdoutBuf = ""
  private stderrBuf = ""
  private readonly REQUEST_TIMEOUT_MS = 30_000
  /**
   * Activity buffer — captures activity lines emitted before any listener is
   * attached, so the React store can replay them when it mounts. Without this,
   * early emissions (during `start()`) would be lost because EventEmitter
   * doesn't buffer events.
   */
  private activityBuffer: ActivityLineDTO[] = []
  private readonly ACTIVITY_BUFFER_CAP = 500

  constructor(opts: BridgeOptions) {
    super()
    this.options = opts
  }

  // -------------------------------------------------------------------------
  // Lifecycle
  // -------------------------------------------------------------------------

  async start(): Promise<void> {
    if (this.options.simulate) {
      this.sim = new AequchainSimulator()
      this.setStatus("simulating")
      this.emitRaw("Starting in SIMULATION mode (no Julia backend).", "stdout", "warn")
      this.emitRaw("All data is in-memory; no aequchain.jl is executed.", "stdout", "info")
      this.emitRaw("Install Julia and run without AEQUCHAIN_SIMULATE=1 for real integration.", "stdout", "info")
      this.emitRaw("rpc: hello — simulator ready", "rpc", "success")
      // Run the demo scenario in the simulator so the user sees a fully-populated dashboard.
      this.sim.runDemo()
      // Emit some synthetic activity lines so the dashboard isn't empty.
      this.emitRaw("demo: treasury initialized with 150.00 USD", "stdout", "success")
      this.emitRaw("demo: 5 members joined (founder, alice, bob, carla, dave)", "stdout", "info")
      this.emitRaw("demo: 2 networks created (USD_Net, ZAR_Net)", "stdout", "info")
      this.emitRaw("demo: 2 businesses launched (EquiTech, UbuntuWorks)", "stdout", "info")
      this.emitRaw("demo: 2 pledges created (HolidayFund, StartupBoost)", "stdout", "info")
      this.emitRaw("demo: ephemeral testnet node initialized (committee=4, threshold=3)", "stdout", "info")
      this.emitRaw("demo: 3 payments submitted, all confirmed with quorum certificates", "stdout", "success")
      this.emitRaw("demo: equality check passed — all 5 members at 97.00 USD", "stdout", "success")
      this.emitRaw("demo: consensus test passed — single-round finality achieved", "stdout", "success")
      return
    }

    this.setStatus("starting")
    this.emitRaw(`Spawning Julia: ${this.options.juliaBin} ${this.options.rpcScript}`, "stdout", "info")
    try {
      this.proc = spawn(this.options.juliaBin, [this.options.rpcScript], {
        cwd: this.options.cwd,
        stdio: ["pipe", "pipe", "pipe"],
        env: { ...process.env, JULIA_LOAD_PATH: "@:@v#.#:@stdlib" },
      })
    } catch (err) {
      this.emitRaw(`Failed to spawn Julia: ${(err as Error).message}`, "stderr", "error")
      return this.fallBackToSimulation(`spawn failed: ${(err as Error).message}`)
    }

    this.proc.stdout.setEncoding("utf8")
    this.proc.stderr.setEncoding("utf8")

    this.proc.stdout.on("data", (chunk: string) => this.onStdout(chunk))
    this.proc.stderr.on("data", (chunk: string) => this.onStderr(chunk))
    this.proc.on("error", (err: Error) => {
      this.emitRaw(`Julia process error: ${err.message}`, "stderr", "error")
      // Don't immediately fall back — wait for the "exit" event which will trigger it.
    })

    // Race: wait up to 30 seconds for Julia to say "rpc: hello" (status → ready),
    // OR for the process to exit. Whichever happens first decides what we do.
    const STARTUP_TIMEOUT_MS = 30_000
    let settled = false
    const exitHandler = (code: number | null, signal: NodeJS.Signals | null) => {
      if (settled) return
      settled = true
      this.emitRaw(
        `Julia process exited (code=${code}, signal=${signal ?? "—"})`,
        "stderr",
        code === 0 ? "info" : "warn",
      )
      if (this.status !== "stopped") {
        // Fall back to simulation so the user isn't stuck on a black screen.
        this.fallBackToSimulation(`julia exited (code=${code})`)
      }
    }
    const statusHandler = (s: BridgeStatus) => {
      if (settled) return
      if (s === "ready") {
        settled = true
        // Julia is alive and reporting ready — stop watching for exit-as-failure.
        this.proc?.removeListener("exit", exitHandler)
      }
    }
    this.proc.on("exit", exitHandler)
    this.on("status", statusHandler)

    // Also set a max timeout — if Julia takes too long to start, fall back.
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      this.emitRaw("Julia startup timed out after 30s — falling back to simulation.", "stderr", "warn")
      this.fallBackToSimulation("startup timeout")
    }, STARTUP_TIMEOUT_MS)

    // Wait at least briefly so any immediate failures (julia not found, etc.)
    // get caught by the exit handler before we return.
    await new Promise((r) => setTimeout(r, 300))
    if (settled) {
      clearTimeout(timer)
      this.off("status", statusHandler)
    } else {
      // Julia is still starting — clear the timeout only when ready/exit fires.
      this.once("status", () => {
        clearTimeout(timer)
        this.off("status", statusHandler)
      })
    }
  }

  /**
   * Fall back to simulation mode after Julia failed to start or exited
   * unexpectedly. Emits a clear warning so the user understands why the
   * badge reads SIMULATION instead of JULIA LIVE.
   */
  private async fallBackToSimulation(reason: string): Promise<void> {
    if (this.options.simulate) return // already in simulation mode
    this.options.simulate = true
    // Kill any lingering Julia process.
    try { this.proc?.kill("SIGKILL") } catch {}
    this.proc = null

    this.emitRaw("Julia backend unavailable — switching to SIMULATION mode.", "stderr", "warn")
    this.emitRaw(`Reason: ${reason}`, "stderr", "info")
    this.emitRaw("The TUI will use a built-in simulator that mirrors aequchain.jl's demo state.", "stdout", "info")
    this.emitRaw("To use the real Julia backend:", "stdout", "info")
    this.emitRaw("  1. Install Julia ≥ 1.8 from https://julialang.org", "stdout", "info")
    this.emitRaw("  2. Run: julia --project=. -e 'using Pkg; Pkg.instantiate()'", "stdout", "info")
    this.emitRaw("  3. Restart this TUI", "stdout", "info")

    this.sim = new AequchainSimulator()
    this.setStatus("simulating")
    this.sim.runDemo()

    // Emit some synthetic activity lines so the dashboard isn't empty.
    this.emitRaw("rpc: hello — simulator ready", "rpc", "success")
    this.emitRaw("demo: treasury initialized with 150.00 USD", "stdout", "success")
    this.emitRaw("demo: 5 members joined (founder, alice, bob, carla, dave)", "stdout", "info")
    this.emitRaw("demo: 2 networks created (USD_Net, ZAR_Net)", "stdout", "info")
    this.emitRaw("demo: 2 businesses launched (EquiTech, UbuntuWorks)", "stdout", "info")
    this.emitRaw("demo: 2 pledges created (HolidayFund, StartupBoost)", "stdout", "info")
    this.emitRaw("demo: ephemeral testnet node initialized (committee=4, threshold=3)", "stdout", "info")
    this.emitRaw("demo: 3 payments submitted, all confirmed with quorum certificates", "stdout", "success")
    this.emitRaw("demo: equality check passed — all 5 members at 97.00 USD", "stdout", "success")
    this.emitRaw("demo: consensus test passed — single-round finality achieved", "stdout", "success")
  }

  async stop(): Promise<void> {
    this.setStatus("stopped")
    if (this.sim) { this.sim = null }
    if (!this.proc) return
    try {
      // Politely ask the RPC server to exit.
      this.proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "shutdown" }) + "\n")
    } catch {}
    await new Promise((r) => setTimeout(r, 50))
    try { this.proc.kill("SIGTERM") } catch {}
    await new Promise((r) => setTimeout(r, 50))
    try { this.proc.kill("SIGKILL") } catch {}
    this.proc = null
  }

  kill() {
    try { this.proc?.kill("SIGKILL") } catch {}
  }

  // -------------------------------------------------------------------------
  // JSON-RPC client
  // -------------------------------------------------------------------------

  async call<T = unknown>(method: string, params?: unknown, timeoutMs = this.REQUEST_TIMEOUT_MS): Promise<T> {
    if (this.options.simulate && this.sim) {
      return this.sim.handle<T>(method, params)
    }
    if (!this.proc) throw new Error("Julia bridge not started")
    const id = this.nextId++
    const req: RpcRequest = { jsonrpc: "2.0", id, method, params }
    const promise = new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`RPC timeout: ${method} (${timeoutMs}ms)`))
      }, timeoutMs)
      this.pending.set(id, {
        resolve: (v) => { clearTimeout(timer); resolve(v as T) },
        reject: (err) => { clearTimeout(timer); reject(err) },
        method,
        started: Date.now(),
      })
    })
    this.proc.stdin.write(JSON.stringify(req) + "\n")
    return promise
  }

  /** Convenience: pull a full state snapshot for the dashboard. */
  snapshot(): Promise<StateSnapshotDTO> {
    return this.call<StateSnapshotDTO>("state.snapshot")
  }

  /** Convenience: issue a CLI command (mirrors aequchain.jl command set). */
  runCommand(command: string, args: string[] = []): Promise<{ ok: boolean; message: string; snapshot?: StateSnapshotDTO }> {
    return this.call("cli.run", { command, args })
  }

  // -------------------------------------------------------------------------
  // Output capture — feeds the TUI's activity log + loading dashboard.
  // -------------------------------------------------------------------------

  private onStdout(chunk: string) {
    this.stdoutBuf += chunk
    let nl: number
    while ((nl = this.stdoutBuf.indexOf("\n")) >= 0) {
      const line = this.stdoutBuf.slice(0, nl)
      this.stdoutBuf = this.stdoutBuf.slice(nl + 1)
      this.handleLine(line, "stdout")
    }
  }

  private onStderr(chunk: string) {
    this.stderrBuf += chunk
    let nl: number
    while ((nl = this.stderrBuf.indexOf("\n")) >= 0) {
      const line = this.stderrBuf.slice(0, nl)
      this.stderrBuf = this.stderrBuf.slice(nl + 1)
      this.handleLine(line, "stderr")
    }
  }

  private handleLine(line: string, stream: "stdout" | "stderr") {
    const trimmed = line.trim()
    if (!trimmed) return

    // Try JSON-RPC response first.
    if (trimmed.startsWith("{")) {
      try {
        const msg = JSON.parse(trimmed) as RpcResponse
        if (typeof msg.id === "number" && this.pending.has(msg.id)) {
          const pending = this.pending.get(msg.id)!
          this.pending.delete(msg.id)
          if (msg.error) pending.reject(new Error(`${msg.error.message} (code ${msg.error.code})`))
          else pending.resolve(msg.result)
          this.emitRaw(`rpc: ← ${pending.method} ok`, "rpc", "debug")
          return
        }
        // Could be a notification (no id) — surface as info.
        this.emitRaw(`rpc: ${trimmed}`, "rpc", "info")
        return
      } catch {
        // not JSON — fall through and treat as raw line
      }
    }

    // Detect Julia precompilation progress → "compiling" status.
    if (this.status === "starting" || this.status === "compiling") {
      if (/\bPrecompiling\b|\b\+ .+ v\b|Updating registry|Resolving package/i.test(trimmed)) {
        this.setStatus("compiling")
      } else if (/rpc:\s*hello|aequchain.*rpc.*ready/i.test(trimmed)) {
        this.setStatus("ready")
      }
    }

    // Classify the line for color rendering.
    const level = classifyLine(trimmed, stream)
    this.emitRaw(trimmed, stream, level)
  }

  private emitRaw(text: string, stream: "stdout" | "stderr" | "rpc" | "tui", level: ActivityLineDTO["level"]) {
    const line: ActivityLineDTO = {
      ts: new Date().toISOString(),
      stream,
      level,
      text,
    }
    // Buffer for late subscribers (the React store mounts after bridge.start()).
    if (this.activityBuffer.length >= this.ACTIVITY_BUFFER_CAP) {
      this.activityBuffer.shift()
    }
    this.activityBuffer.push(line)
    this.emit("raw", text, stream)
    this.emit("activity", line)
  }

  private setStatus(s: BridgeStatus) {
    if (this.status === s) return
    this.status = s
    this.emit("status", s)
  }

  // Expose a way to subscribe to activity lines (used by the store).
  onActivity(handler: (line: ActivityLineDTO) => void): () => void {
    // Drain the buffer of any activity lines emitted before this listener
    // was attached (e.g. during bridge.start()).
    for (const line of this.activityBuffer) {
      try { handler(line) } catch {}
    }
    // Subscribe to future emissions.
    this.on("activity", handler)
    return () => this.off("activity", handler)
  }
  onStatus(handler: (s: BridgeStatus) => void): () => void {
    // Immediately fire with current status so the subscriber doesn't miss it.
    try { handler(this.status) } catch {}
    this.on("status", handler)
    return () => this.off("status", handler)
  }
}

function classifyLine(line: string, stream: "stdout" | "stderr"): ActivityLineDTO["level"] {
  const l = line.toLowerCase()
  if (stream === "stderr") {
    if (/error|fatal|exception|traceback/.test(l)) return "error"
    if (/warn|deprecated/.test(l)) return "warn"
    return "info"
  }
  if (/✅|✓|success|passed|confirmed|ready/.test(l)) return "success"
  if (/error|fatal|failed|exception/.test(l)) return "error"
  if (/warn/.test(l)) return "warn"
  if (/debug|trace/.test(l)) return "debug"
  return "info"
}
