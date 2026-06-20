/**
 * aequchain-tui — src/lib/types.ts
 *
 * DTOs that mirror the Julia aequchain.jl state structures and JSON-RPC
 * responses. Every field is documented with its Julia source so the bridge
 * layer has a 1:1 mapping.
 */

/** Treasury (aequchain.jl :: mutable struct Treasury) */
export interface TreasuryDTO {
  total: string                 // Rational{BigInt} → string for safe transport
  currency: string              // base denomination, e.g. "USD"
  peg_rate: number              // rate vs base
  reserve: string               // emergency reserve
  last_updated: string          // ISO timestamp
}

/** Per-network member coin (aequchain.jl :: mutable struct MemberCoin) */
export interface MemberCoinDTO {
  network_id: string
  denom: string
  peg_rate: number
  coin_value: string            // Rational{BigInt}
}

/** Network (aequchain.jl :: mutable struct Network) */
export interface NetworkDTO {
  id: string
  name: string
  denom: string
  peg_rate: number              // Rational{BigInt} → number
  members: string[]
  created_at: string
}

/** Member (aequchain.jl :: mutable struct Member) */
export interface MemberDTO {
  id: string
  value: string                 // Rational{BigInt} — always treasury/members
  networks: string[]
  businesses: string[]
  spend_used_30d: string
  spend_allowance_30d: string
  joined_at: string
}

/** Business (aequchain.jl :: mutable struct Business) */
export interface BusinessDTO {
  id: string
  name: string
  owner: string
  net_id: string
  contribution_rate: number     // 0.00..0.05
  employees: string[]
  treasury_allocation: string   // Rational{BigInt}
  daily_max: string
  monthly_max: string
  thirty_day_used: string
  created_at: string
}

/** Pledge (aequchain.jl :: mutable struct Pledge) */
export interface PledgeDTO {
  id: string
  name: string
  target: string
  raised: string
  creator: string
  net_id: string
  purpose: string
  is_business: boolean
  recurring: boolean
  monthly: number
  supporters: { member: string; amount: string }[]
  created_at: string
}

/** Transaction (aequchain.jl :: struct Transaction) */
export interface TransactionDTO {
  hash: string
  kind: "join" | "exit" | "withdraw" | "deposit" | "network_create" | "network_join"
      | "network_leave" | "network_transfer" | "business_create" | "business_hire"
      | "business_withdraw" | "set_ec" | "pledge_create" | "pledge_support"
      | "recurring_pledge" | "node_register" | "node_pay" | "rebalance"
  actor: string
  amount: string
  purpose: string
  timestamp: string
}

/** Block (aequchain.jl :: mutable struct Block) — canonical chain block */
export interface BlockDTO {
  index: number
  hash: string
  prev_hash: string
  timestamp: string
  transactions: TransactionDTO[]
  validator: string
  state_root: string
}

/** Node metrics (files/src/node/TestnetNode.jl :: NodeMetrics + metrics_snapshot) */
export interface NodeMetricsDTO {
  total_payments: number
  avg_latency_ms: number
  last_latency_ms: number
  throughput_tps: number
  uptime_seconds: number
  last_payment_at: string | null
  memory: {
    total_bytes: number
    accounts_bytes: number
    blocks_bytes: number
    quorum_bytes: number
  }
  projections: {
    label: string
    additional_payments: number
    remaining_bytes: number
  }[]
}

/** Testnet node summary (files/src/node/TestnetNode.jl :: InMemoryNode) */
export interface TestnetNodeDTO {
  running: boolean
  config: {
    committee_size: number
    threshold: number
    epoch_seed: string
  }
  members: string[]
  accounts: { id: string; balance: string; head_hash: string; nonce: number }[]
  blocks: BlockDTO[]
  quorum_certs: { block_hash: string; committee_id: string; signatures: number; threshold: number }[]
  state_root_hex: string
  metrics: NodeMetricsDTO | null
}

/** Equality report (aequchain.jl :: gather_equality_results) */
export interface EqualityReportDTO {
  all_passed: boolean
  total_members: number
  treasury_value: string
  expected_member_value: string
  checks: {
    member_id: string
    actual: string
    expected: string
    passed: boolean
    networks: string[]
  }[]
  duration_ms: number
}

/** Consensus test (aequchain.jl :: handle_consensus_test) */
export interface ConsensusTestDTO {
  committee_size: number
  threshold: number
  byzantine: number
  payments_sent: number
  payments_confirmed: number
  avg_latency_ms: number
  state_root_hex: string
  passed: boolean
  notes: string[]
}

/** Recent activity log line (parsed from Julia stdout) */
export interface ActivityLineDTO {
  ts: string                    // ISO timestamp
  stream: "stdout" | "stderr" | "rpc" | "tui"
  level: "info" | "warn" | "error" | "debug" | "success"
  text: string
}

/** Full snapshot of aequchain.jl state — pulled via JSON-RPC `state.snapshot`. */
export interface StateSnapshotDTO {
  ready: boolean
  block_height: number
  current_user: string
  treasury: TreasuryDTO | null
  member_coin_value: string
  member_count: number
  members: MemberDTO[]
  networks: NetworkDTO[]
  businesses: BusinessDTO[]
  pledges: PledgeDTO[]
  recent_activity: TransactionDTO[]
  node: TestnetNodeDTO | null
  last_equality_report: EqualityReportDTO | null
  last_consensus_test: ConsensusTestDTO | null
  /** Total 24h volume — derived from recent_activity amounts. */
  volume_24h: string
}

/** JSON-RPC envelope. */
export interface RpcRequest<T = unknown> {
  jsonrpc: "2.0"
  id: number
  method: string
  params?: T
}

export interface RpcResponse<T = unknown> {
  jsonrpc: "2.0"
  id: number
  result?: T
  error?: { code: number; message: string; data?: unknown }
}

/** Bridge status. */
export type BridgeStatus =
  | "starting"      // spawning Julia
  | "compiling"     // Julia is precompiling (we see +JSON3 v1.1 etc. in stderr)
  | "ready"         // Julia says hello
  | "simulating"    // No Julia — using built-in TS simulator
  | "error"         // Julia died
  | "stopped"       // we tore it down

/** A command the user can issue from the command bar. Mirrors aequchain.jl CLI. */
export interface CommandDef {
  name: string                   // e.g. "join"
  aliases?: string[]             // e.g. ["j"]
  args: { name: string; required?: boolean; description: string }[]
  description: string
  screen?: ScreenId              // screen this command belongs to (for tab-completion)
}

/** The 8 top-level screens. */
export type ScreenId =
  | "dashboard"
  | "identity"
  | "networks"
  | "businesses"
  | "pledges"
  | "node"
  | "consensus"
  | "console"
