/**
 * aequchain-tui — src/screens/Node.tsx
 *
 * Ephemeral testnet node view — shows config, accounts, blocks, quorum
 * certificates, and live metrics. This is the "aequchain node TUI" view.
 */

import { useStore } from "../state/store.tsx"
import { ActivityLog } from "../components/ActivityLog.tsx"
import { NotReady } from "../components/NotReady.tsx"
import { COLORS, fmtBytes, fmtMs, fmtRat, fmtTps, ratToNum, timeAgo } from "../lib/theme.ts"
import { T } from "../components/T.tsx"

export function Node() {
  const { snapshot } = useStore()
  if (!snapshot) return <NotReady screenTitle="Ephemeral Testnet Node" />
  const node = snapshot.node

  return (
    <box flexDirection="column" flexGrow={1}>
      <box
        height={5}
        borderStyle="rounded"
        border={true}
        borderColor={COLORS.brand}
        backgroundColor={COLORS.bgPanel}
        title="Ephemeral Testnet Node"
        titleColor={COLORS.brand}
        titleAlignment="left"
        paddingX={1}
        flexDirection="column"
      >
        <box flexDirection="row" height={1}>
          <T color={COLORS.muted}>{" status: "}</T>
          <T color={node?.running ? COLORS.ok : COLORS.warn} bold>
            {node?.running ? "● RUNNING" : "○ STOPPED"}
          </T>
          <T color={COLORS.muted}>{"  state root: "}</T>
          <T color={COLORS.textDim}>{node?.state_root_hex?.slice(0, 24) ?? "—"}…</T>
        </box>
        <box flexDirection="row" height={1}>
          <T color={COLORS.muted}>{" commands: "}</T>
          <T color={COLORS.text}>{"node_init [committee] [threshold] [seed]  node_register <acct> <balance>  node_pay <from> <to> <amount>  node_reset  node_status"}</T>
        </box>
      </box>

      <box flexGrow={1} flexDirection="row">
        {/* Left: node config + accounts + metrics */}
        <box flexGrow={1} flexDirection="column">
          <NodeConfigPanel node={node} />
          <box flexGrow={1}>
            <NodeMetricsPanel node={node} />
          </box>
        </box>
        {/* Middle: blocks + quorum certs */}
        <box flexGrow={2} flexDirection="column">
          <box flexGrow={1}>
            <BlocksPanel node={node} />
          </box>
          <box flexGrow={1}>
            <QuorumPanel node={node} />
          </box>
        </box>
        {/* Right: activity */}
        <box flexGrow={1}>
          <ActivityLog title="Activity" height="100%" />
        </box>
      </box>
    </box>
  )
}

function NodeConfigPanel({ node }: { node: ReturnType<typeof useStore>["snapshot"] extends infer S ? S extends { node: infer N } ? N : never : never }) {
  return (
    <box
      height={7}
      borderStyle="rounded"
      border={true}
      borderColor={COLORS.border}
      backgroundColor={COLORS.bgPanel}
      title="Config & Accounts"
      titleColor={COLORS.accent}
      titleAlignment="left"
      flexDirection="column"
      paddingX={1}
      paddingY={0}
      overflow="hidden"
    >
      <box flexDirection="row" height={1}>
        <T color={COLORS.muted}>{" committee: "}</T>
        <T color={COLORS.text} bold>{String(node?.config.committee_size ?? "—")}</T>
        <T color={COLORS.muted}>{" threshold: "}</T>
        <T color={COLORS.text} bold>{String(node?.config.threshold ?? "—")}</T>
        <T color={COLORS.muted}>{" f="}</T>
        <T color={COLORS.warn} bold>
          {node ? `${Math.floor((node.config.committee_size - 1) / 3)}` : "—"}
        </T>
      </box>
      <box flexDirection="row" height={1}>
        <T color={COLORS.muted}>{" epoch: "}</T>
        <T color={COLORS.textDim}>{node?.config.epoch_seed ?? "—"}</T>
      </box>
      <box flexDirection="row" height={1}>
        <T color={COLORS.muted}>{" accts "}</T>
        <T color={COLORS.accent} bold>{node?.accounts.length ?? 0}</T>
        <T color={COLORS.muted}>{" blocks "}</T>
        <T color={COLORS.accent} bold>{node?.blocks.length ?? 0}</T>
        <T color={COLORS.muted}>{" qcs "}</T>
        <T color={COLORS.accent} bold>{node?.quorum_certs.length ?? 0}</T>
      </box>
      <box flexDirection="row" height={1}>
        <T color={COLORS.muted}>{" members: "}</T>
        <T color={COLORS.textDim}>{node?.members.join(", ") || "(none)"}</T>
      </box>
    </box>
  )
}

function NodeMetricsPanel({ node }: { node: ReturnType<typeof useStore>["snapshot"] extends infer S ? S extends { node: infer N } ? N : never : never }) {
  const m = node?.metrics
  return (
    <box
      height="100%"
      borderStyle="rounded"
      border={true}
      borderColor={COLORS.border}
      backgroundColor={COLORS.bgPanel}
      title="Metrics & Accounts"
      titleColor={COLORS.accent}
      titleAlignment="left"
      flexDirection="column"
      paddingX={1}
      paddingY={0}
      overflow="hidden"
    >
      <box flexDirection="row" height={1} flexShrink={0}>
        <T color={COLORS.muted} bold>{" pays "}</T>
        <T color={COLORS.text}>{m?.total_payments ?? 0}</T>
        <T color={COLORS.muted} bold>{" avg "}</T>
        <T color={COLORS.text}>{m ? fmtMs(m.avg_latency_ms) : "—"}</T>
        <T color={COLORS.muted} bold>{" tps "}</T>
        <T color={COLORS.text}>{m ? fmtTps(m.throughput_tps) : "—"}</T>
      </box>
      <box flexDirection="row" height={1} flexShrink={0}>
        <T color={COLORS.muted} bold>{" up "}</T>
        <T color={COLORS.text}>{m ? `${m.uptime_seconds}s` : "—"}</T>
        <T color={COLORS.muted} bold>{" mem "}</T>
        <T color={COLORS.text}>{m ? fmtBytes(m.memory.total_bytes) : "—"}</T>
        <T color={COLORS.muted} bold>{" last "}</T>
        <T color={COLORS.textDim}>{m?.last_payment_at ? timeAgo(m.last_payment_at) : "—"}</T>
      </box>
      <box flexGrow={1} marginTop={0} overflow="hidden">
        <scrollbox flexGrow={1} overflow="hidden" stickyScroll={true} scrollY={true}>
          <T color={COLORS.muted} bold>{" accounts:"}</T>
          {(node?.accounts ?? []).map((a) => (
            <box key={a.id} flexDirection="row" height={1} flexShrink={0}>
              <T color={COLORS.brand} bold>{`  ${pad(a.id, 8)}`}</T>
              <T color={COLORS.accent}>{`${pad(fmtRat(a.balance, 2), 10)}`}</T>
              <T color={COLORS.textDim}>{` n=${a.nonce}`}</T>
            </box>
          ))}
          {(node?.accounts ?? []).length === 0 && (
            <T color={COLORS.muted}>{"  (no accounts — run: node_register <acct> <balance>)"}</T>
          )}
        </scrollbox>
      </box>
    </box>
  )
}

function BlocksPanel({ node }: { node: ReturnType<typeof useStore>["snapshot"] extends infer S ? S extends { node: infer N } ? N : never : never }) {
  const blocks = [...(node?.blocks ?? [])].reverse()
  return (
    <box
      height="100%"
      borderStyle="rounded"
      border={true}
      borderColor={COLORS.border}
      backgroundColor={COLORS.bgPanel}
      title="Blocks (canonical chain)"
      titleColor={COLORS.accent}
      titleAlignment="left"
      flexDirection="column"
      paddingX={1}
      paddingY={0}
      overflow="hidden"
    >
      <scrollbox flexGrow={1} overflow="hidden" stickyScroll={true} scrollY={true}>
        <box flexDirection="row" height={1} flexShrink={0}>
          <T color={COLORS.muted} bold>{" #  "}</T>
          <T color={COLORS.muted} bold>{"hash          "}</T>
          <T color={COLORS.muted} bold>{"tx time  "}</T>
        </box>
        {blocks.length === 0 ? (
          <T color={COLORS.muted}>{" (no blocks — run: node_pay <from> <to> <amount>)"}</T>
        ) : (
          blocks.map((b) => (
            <box key={b.index} flexDirection="row" height={1} flexShrink={0}>
              <T color={COLORS.brand} bold>{` ${pad(String(b.index), 3)}`}</T>
              <T color={COLORS.accent}>{` ${pad(b.hash.slice(2, 14), 13)}`}</T>
              <T color={COLORS.text}>{`${pad(String(b.transactions.length), 2)}`}</T>
              <T color={COLORS.muted}>{` ${b.timestamp.slice(11, 19)}`}</T>
            </box>
          ))
        )}
      </scrollbox>
    </box>
  )
}

function QuorumPanel({ node }: { node: ReturnType<typeof useStore>["snapshot"] extends infer S ? S extends { node: infer N } ? N : never : never }) {
  const qcs = [...(node?.quorum_certs ?? [])].reverse()
  return (
    <box
      height="100%"
      borderStyle="rounded"
      border={true}
      borderColor={COLORS.border}
      backgroundColor={COLORS.bgPanel}
      title="Quorum Certificates"
      titleColor={COLORS.accent}
      titleAlignment="left"
      flexDirection="column"
      paddingX={1}
      paddingY={0}
      overflow="hidden"
    >
      <scrollbox flexGrow={1} overflow="hidden" stickyScroll={true} scrollY={true}>
        <box flexDirection="row" height={1} flexShrink={0}>
          <T color={COLORS.muted} bold>{" committee "}</T>
          <T color={COLORS.muted} bold>{"hash         "}</T>
          <T color={COLORS.muted} bold>{"sig "}</T>
          <T color={COLORS.muted} bold>{"status"}</T>
        </box>
        {qcs.length === 0 ? (
          <T color={COLORS.muted}>{" (no quorum certificates)"}</T>
        ) : (
          qcs.map((qc, i) => {
            const ok = qc.signatures >= qc.threshold
            return (
              <box key={i} flexDirection="row" height={1} flexShrink={0}>
                <T color={COLORS.brand} bold>{` ${pad(qc.committee_id, 10)}`}</T>
                <T color={COLORS.accent}>{`${pad(qc.block_hash.slice(2, 14), 13)}`}</T>
                <T color={COLORS.text}>{`${pad(String(qc.signatures), 4)}`}</T>
                <T color={ok ? COLORS.ok : COLORS.err} bold>
                  {` ${ok ? "✓ FINAL" : "✗ PEND"}`}
                </T>
              </box>
            )
          })
        )}
      </scrollbox>
    </box>
  )
}

function pad(s: string, n: number): string {
  return s.length >= n ? s.slice(0, n) : s + " ".repeat(n - s.length)
}
