/**
 * aequchain-tui — src/screens/Consensus.tsx
 *
 * Two halves:
 *   • Equality report — verifies every member value == treasury / member_count.
 *   • Consensus test  — runs N payments through the micro-committee and
 *     confirms single-round finality.
 *
 * This is the screen that proves the aequchain invariant holds.
 */

import { useStore } from "../state/store.tsx"
import { ActivityLog } from "../components/ActivityLog.tsx"
import { NotReady } from "../components/NotReady.tsx"
import { COLORS, fmtRat } from "../lib/theme.ts"
import { T } from "../components/T.tsx"

export function Consensus() {
  const { snapshot } = useStore()
  if (!snapshot) return <NotReady screenTitle="Consensus & Equality" />
  const eq = snapshot.last_equality_report
  const ct = snapshot.last_consensus_test

  return (
    <box flexDirection="column" flexGrow={1}>
      <box
        height={4}
        borderStyle="rounded"
        border={true}
        borderColor={COLORS.brand}
        backgroundColor={COLORS.bgPanel}
        title="Consensus & Equality"
        titleColor={COLORS.brand}
        titleAlignment="left"
        paddingX={1}
        flexDirection="column"
      >
        <box flexDirection="row" height={1}>
          <T color={COLORS.muted}>{" commands: "}</T>
          <T color={COLORS.text}>{"equality_check  consensus_test"}</T>
        </box>
      </box>

      <box flexGrow={1} flexDirection="row">
        <box flexGrow={1} flexDirection="column">
          <EqualityPanel eq={eq} />
          <box flexGrow={1}>
            <ConsensusPanel ct={ct} />
          </box>
        </box>
        <box flexGrow={1}>
          <ActivityLog title="Activity" height="100%" />
        </box>
      </box>
    </box>
  )
}

function EqualityPanel({ eq }: { eq: ReturnType<typeof useStore>["snapshot"] extends infer S ? S extends { last_equality_report: infer E } ? E : never : never }) {
  if (!eq) {
    return (
      <box
        height={8}
        borderStyle="rounded"
        border={true}
        borderColor={COLORS.border}
        backgroundColor={COLORS.bgPanel}
        title="Equality Report"
        titleColor={COLORS.accent}
        titleAlignment="left"
        paddingX={1}
        flexDirection="column"
      >
        <T color={COLORS.muted}>{" (no report yet — run: equality_check)"}</T>
      </box>
    )
  }
  return (
    <box
      height={8}
      borderStyle="rounded"
      border={true}
      borderColor={eq.all_passed ? COLORS.ok : COLORS.err}
      backgroundColor={COLORS.bgPanel}
      title="Equality Report"
      titleColor={eq.all_passed ? COLORS.ok : COLORS.err}
      titleAlignment="left"
      paddingX={1}
      flexDirection="column"
      overflow="hidden"
    >
      <box flexDirection="row" height={1}>
        <T color={COLORS.muted}>{" result: "}</T>
        <T color={eq.all_passed ? COLORS.ok : COLORS.err} bold>
          {eq.all_passed ? "✓ EQUALITY HOLDS" : "✗ EQUALITY VIOLATED"}
        </T>
        <T color={COLORS.muted}>{"  members: "}</T>
        <T color={COLORS.text} bold>{eq.total_members}</T>
        <T color={COLORS.muted}>{"  duration: "}</T>
        <T color={COLORS.text}>{eq.duration_ms}ms</T>
      </box>
      <box flexDirection="row" height={1}>
        <T color={COLORS.muted}>{" treasury: "}</T>
        <T color={COLORS.text} bold>{fmtRat(eq.treasury_value, 4)}</T>
        <T color={COLORS.muted}>{"  expected member value: "}</T>
        <T color={COLORS.accent} bold>{fmtRat(eq.expected_member_value, 4)}</T>
      </box>
      <box flexDirection="row" height={1} flexShrink={0}>
        <T color={COLORS.muted} bold>{" member        "}</T>
        <T color={COLORS.muted} bold>{"actual          "}</T>
        <T color={COLORS.muted} bold>{"expected         "}</T>
        <T color={COLORS.muted} bold>{"networks     "}</T>
        <T color={COLORS.muted} bold>{"result"}</T>
      </box>
      <scrollbox flexGrow={1} overflow="hidden" stickyScroll={true} scrollY={true}>
        {eq.checks.map((c) => (
          <box key={c.member_id} flexDirection="row" height={1} flexShrink={0}>
            <T color={COLORS.brand} bold>{` ${pad(c.member_id, 13)}`}</T>
            <T color={COLORS.text}>{`${pad(fmtRat(c.actual, 4), 16)}`}</T>
            <T color={COLORS.textDim}>{`${pad(fmtRat(c.expected, 4), 17)}`}</T>
            <T color={COLORS.textDim}>{`${pad(c.networks.join(",") || "—", 13)}`}</T>
            <T color={c.passed ? COLORS.ok : COLORS.err} bold>
              {` ${c.passed ? "✓ PASS" : "✗ FAIL"}`}
            </T>
          </box>
        ))}
      </scrollbox>
    </box>
  )
}

function ConsensusPanel({ ct }: { ct: ReturnType<typeof useStore>["snapshot"] extends infer S ? S extends { last_consensus_test: infer C } ? C : never : never }) {
  if (!ct) {
    return (
      <box
        height="100%"
        borderStyle="rounded"
        border={true}
        borderColor={COLORS.border}
        backgroundColor={COLORS.bgPanel}
        title="Consensus Test"
        titleColor={COLORS.accent}
        titleAlignment="left"
        paddingX={1}
        flexDirection="column"
      >
        <T color={COLORS.muted}>{" (no test yet — run: consensus_test)"}</T>
      </box>
    )
  }
  return (
    <box
      height="100%"
      borderStyle="rounded"
      border={true}
      borderColor={ct.passed ? COLORS.ok : COLORS.err}
      backgroundColor={COLORS.bgPanel}
      title="Consensus Test"
      titleColor={ct.passed ? COLORS.ok : COLORS.err}
      titleAlignment="left"
      paddingX={1}
      flexDirection="column"
      overflow="hidden"
    >
      <box flexDirection="row" height={1}>
        <T color={COLORS.muted}>{" result: "}</T>
        <T color={ct.passed ? COLORS.ok : COLORS.err} bold>
          {ct.passed ? "✓ PASSED" : "✗ FAILED"}
        </T>
        <T color={COLORS.muted}>{"  committee: "}</T>
        <T color={COLORS.text} bold>{ct.committee_size}</T>
        <T color={COLORS.muted}>{"  threshold: "}</T>
        <T color={COLORS.text} bold>{ct.threshold}</T>
        <T color={COLORS.muted}>{"  byzantine: "}</T>
        <T color={COLORS.warn} bold>{ct.byzantine}</T>
      </box>
      <box flexDirection="row" height={1}>
        <T color={COLORS.muted}>{" payments: "}</T>
        <T color={COLORS.text} bold>{ct.payments_confirmed}</T>
        <T color={COLORS.muted}>{" / "}</T>
        <T color={COLORS.textDim}>{ct.payments_sent}</T>
        <T color={COLORS.muted}>{"  avg latency: "}</T>
        <T color={COLORS.text} bold>{ct.avg_latency_ms}ms</T>
        <T color={COLORS.muted}>{"  state root: "}</T>
        <T color={COLORS.textDim}>{ct.state_root_hex.slice(0, 16)}…</T>
      </box>
      <box flexDirection="column" marginTop={1}>
        <T color={COLORS.muted} bold>{" notes:"}</T>
        {ct.notes.map((n, i) => (
          <box key={i} flexDirection="row" height={1} flexShrink={0}>
            <T color={COLORS.muted}>{"  • "}</T>
            <T color={COLORS.textDim}>{n}</T>
          </box>
        ))}
      </box>
    </box>
  )
}

function pad(s: string, n: number): string {
  return s.length >= n ? s.slice(0, n) : s + " ".repeat(n - s.length)
}
