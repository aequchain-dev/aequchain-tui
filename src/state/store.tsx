/**
 * aequchain-tui — src/state/store.tsx
 *
 * Global React context that bridges the React tree to the JuliaBridge.
 * Exposes:
 *   • status (starting / compiling / ready / simulating / error / stopped)
 *   • snapshot (the current StateSnapshotDTO — auto-refreshed)
 *   • activity (recent activity log lines, capped at 1000)
 *   • call(command, args) — issue a CLI command, get result + refreshed snapshot
 *   • screen / setScreen — the active top-level screen
 *   • commandBar open/close state
 */

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import type { JuliaBridge } from "../lib/julia-bridge.ts"
import type {
  ActivityLineDTO,
  BridgeStatus,
  ScreenId,
  StateSnapshotDTO,
} from "../lib/types.ts"

const ACTIVITY_CAP = 1000

export interface CommandResult {
  ok: boolean
  message: string
  snapshot?: StateSnapshotDTO
}

interface StoreValue {
  bridge: JuliaBridge
  status: BridgeStatus
  snapshot: StateSnapshotDTO | null
  activity: ActivityLineDTO[]
  screen: ScreenId
  setScreen: (s: ScreenId) => void
  commandBarOpen: boolean
  setCommandBarOpen: (open: boolean) => void
  lastCommand: CommandResult | null
  call: (command: string, args?: string[]) => Promise<CommandResult>
  refresh: () => Promise<void>
  /** human-readable status badge label */
  statusLabel: string
}

const Ctx = createContext<StoreValue | null>(null)

export function BridgeProvider({
  bridge,
  children,
}: {
  bridge: JuliaBridge
  children: ReactNode
}) {
  const [status, setStatus] = useState<BridgeStatus>(bridge.status)
  const [snapshot, setSnapshot] = useState<StateSnapshotDTO | null>(null)
  const [activity, setActivity] = useState<ActivityLineDTO[]>([])
  const [screen, setScreen] = useState<ScreenId>("dashboard")
  const [commandBarOpen, setCommandBarOpen] = useState(false)
  const [lastCommand, setLastCommand] = useState<CommandResult | null>(null)
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mounted = useRef(true)

  // Bridge status + activity subscriptions
  useEffect(() => {
    mounted.current = true
    const offStatus = bridge.onStatus((s) => {
      setStatus(s)
      // When status transitions to ready/simulating, do an immediate snapshot.
      if (s === "ready" || s === "simulating") {
        bridge.snapshot().then((snap) => {
          if (mounted.current) setSnapshot(snap)
        }).catch(() => {})
      }
    })
    const offActivity = bridge.onActivity((line) => {
      setActivity((prev) => {
        const next = prev.length >= ACTIVITY_CAP ? prev.slice(prev.length - ACTIVITY_CAP + 1) : prev.slice()
        next.push(line)
        return next
      })
    })
    return () => {
      mounted.current = false
      offStatus()
      offActivity()
    }
  }, [bridge])

  // Periodic snapshot polling (every 1.5s once ready/simulating).
  useEffect(() => {
    if (status !== "ready" && status !== "simulating") return
    const tick = async () => {
      try {
        const snap = await bridge.snapshot()
        if (mounted.current) setSnapshot(snap)
      } catch {}
    }
    tick() // immediate
    refreshTimer.current = setInterval(tick, 1500)
    return () => {
      if (refreshTimer.current) clearInterval(refreshTimer.current)
    }
  }, [bridge, status])

  const call = useMemo(() => async (command: string, args: string[] = []): Promise<CommandResult> => {
    try {
      const result = await bridge.runCommand(command, args)
      setLastCommand(result)
      if (result.snapshot) setSnapshot(result.snapshot)
      else await Promise.resolve() // no-op
      return result
    } catch (err) {
      const r: CommandResult = { ok: false, message: (err as Error).message }
      setLastCommand(r)
      return r
    }
  }, [bridge])

  const refresh = useMemo(() => async () => {
    try {
      const snap = await bridge.snapshot()
      if (mounted.current) setSnapshot(snap)
    } catch {}
  }, [bridge])

  const statusLabel = useMemo(() => {
    switch (status) {
      case "starting":   return "STARTING"
      case "compiling":  return "COMPILING"
      case "ready":      return "JULIA LIVE"
      case "simulating": return "SIMULATION"
      case "error":      return "ERROR"
      case "stopped":    return "STOPPED"
    }
  }, [status])

  const value: StoreValue = {
    bridge,
    status,
    snapshot,
    activity,
    screen,
    setScreen,
    commandBarOpen,
    setCommandBarOpen,
    lastCommand,
    call,
    refresh,
    statusLabel,
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore(): StoreValue {
  const v = useContext(Ctx)
  if (!v) throw new Error("useStore must be used inside <BridgeProvider>")
  return v
}
