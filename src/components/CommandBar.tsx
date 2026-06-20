/**
 * aequchain-tui — src/components/CommandBar.tsx
 *
 * Bottom-overlay command input. Press `:` to open, type a command (mirrors
 * the aequchain.jl interactive CLI: `join alice 100`, `node_pay founder alice 120`,
 * `equality_check`, etc.), press Enter to execute. Esc closes.
 *
 * This is the single command surface — every screen can issue every command.
 * The result is shown in the footer (lastCommand) and a fresh snapshot is
 * pulled immediately.
 */

import { useEffect, useRef, useState } from "react"
import { useStore } from "../state/store.tsx"
import { COLORS } from "../lib/theme.ts"
import { COMMANDS } from "../lib/commands.ts"
import { T } from "./T.tsx"

const HISTORY_CAP = 50

export function CommandBar() {
  const { commandBarOpen, setCommandBarOpen, call, lastCommand } = useStore()
  const [value, setValue] = useState("")
  const [history, setHistory] = useState<string[]>([])
  const [histIdx, setHistIdx] = useState(-1)
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [running, setRunning] = useState(false)
  const inputRef = useRef<any>(null)

  // Focus when opening
  useEffect(() => {
    if (commandBarOpen) {
      setValue("")
      setHistIdx(-1)
      setSuggestions([])
      // Defer focus to next tick so the input is mounted
      const id = setTimeout(() => {
        try { inputRef.current?.focus?.() } catch {}
      }, 0)
      return () => clearTimeout(id)
    }
  }, [commandBarOpen])

  if (!commandBarOpen) return null

  const submit = async () => {
    const v = value.trim()
    if (!v) { setCommandBarOpen(false); return }
    setHistory((h) => [...h.slice(-HISTORY_CAP + 1), v])
    setRunning(true)
    try {
      const [cmd, ...args] = v.split(/\s+/)
      await call(cmd, args)
    } finally {
      setRunning(false)
      setCommandBarOpen(false)
    }
  }

  const onInput = (v: string) => {
    setValue(v)
    // Compute suggestions based on the first token.
    const firstToken = v.split(/\s+/)[0]?.toLowerCase() ?? ""
    if (firstToken && !v.includes(" ")) {
      const sg = COMMANDS
        .filter((c) => c.name.startsWith(firstToken) || c.aliases?.some((a) => a.startsWith(firstToken)))
        .slice(0, 6)
        .map((c) => `${c.name}  ${c.args.map((a) => `<${a.name}>`).join(" ")}`.trim())
      setSuggestions(sg)
    } else {
      setSuggestions([])
    }
  }

  const onKey = (key: { name: string; ctrl?: boolean; shift?: boolean; meta?: boolean }) => {
    if (key.name === "escape") { setCommandBarOpen(false); return }
    if (key.name === "return" || key.name === "enter") { submit(); return }
    if (key.name === "up") {
      setHistIdx((i) => {
        const idx = i < 0 ? history.length - 1 : Math.max(0, i - 1)
        const v = history[idx] ?? ""
        setValue(v)
        return idx
      })
    }
    if (key.name === "down") {
      setHistIdx((i) => {
        const idx = Math.min(history.length, i + 1)
        const v = history[idx] ?? ""
        setValue(v)
        return idx
      })
    }
    if (key.ctrl && key.name === "c") { setCommandBarOpen(false); return }
  }

  return (
    <box
      position="absolute"
      bottom={0}
      left={0}
      right={0}
      height={Math.min(8, 3 + suggestions.length)}
      borderStyle="double"
      border={true}
      borderColor={COLORS.brand}
      backgroundColor={COLORS.bgAlt}
      flexDirection="column"
      paddingX={1}
      paddingY={0}
    >
      <box flexDirection="row" height={1} alignItems="center">
        <T color={COLORS.brand} bold>{running ? " ⟳ " : " : "}</T>
        <input
          ref={inputRef}
          value={value}
          onInput={onInput}
          onKeyDown={onKey as any}
          placeholder={running ? "running..." : "command (e.g. join alice 100) — Esc to close"}
          flexGrow={1}
          textColor={COLORS.text}
          backgroundColor={COLORS.bgAlt}
          placeholderColor={COLORS.muted}
        />
      </box>
      {suggestions.length > 0 && (
        <box flexDirection="column" marginTop={0}>
          {suggestions.map((s, i) => (
            <T key={i} color={COLORS.muted}>{`  ${s}`}</T>
          ))}
        </box>
      )}
      {lastCommand && (
        <T color={lastCommand.ok ? COLORS.ok : COLORS.err} bold>
          {` ${lastCommand.ok ? "✓" : "✗"} ${truncate(lastCommand.message, 100)}`}
        </T>
      )}
    </box>
  )
}

function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + "…" : s
}
