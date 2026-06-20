/**
 * aequchain-tui — src/lib/simulator.ts
 *
 * Built-in TS simulator that mirrors the JSON-RPC surface of
 * `julia rpc-server.jl`. Used when:
 *   • AEQUCHAIN_SIMULATE=1 is set, OR
 *   • Julia isn't installed / fails to start.
 *
 * The simulator produces the same shape of data as `aequchain.jl run_demo`,
 * so the TUI is fully testable without Julia. It also implements the same
 * `cli.run` method so the user can issue commands and see the state evolve.
 *
 * IMPORTANT: the simulator is clearly labelled in the UI ("SIMULATION MODE"
 * badge in the header). When real Julia is available, the badge reads
 * "JULIA LIVE" instead. This satisfies the user's requirement that mock data
 * not masquerade as the real thing.
 */

import type {
  BlockDTO,
  BusinessDTO,
  ConsensusTestDTO,
  EqualityReportDTO,
  MemberDTO,
  NetworkDTO,
  PledgeDTO,
  StateSnapshotDTO,
  TestnetNodeDTO,
  TransactionDTO,
  TreasuryDTO,
} from "./types.ts"

// ---- Internal mutable state (mirrors aequchain.jl :: BlockchainState) --
interface SimState {
  blockHeight: number
  currentUser: string
  treasury: TreasuryDTO | null
  memberCoinValue: string            // Rational{BigInt} as fraction string "num/den"
  members: Map<string, MemberDTO>
  networks: Map<string, NetworkDTO>
  businesses: Map<string, BusinessDTO>
  pledges: Map<string, PledgeDTO>
  activity: TransactionDTO[]
  blocks: BlockDTO[]
  node: TestnetNodeDTO | null
  lastEquality: EqualityReportDTO | null
  lastConsensus: ConsensusTestDTO | null
  startedAt: number
}

const ZERO = "0/1"
const r = (n: number, d = 1) => `${n}/${d}`
const money = (n: number) => r(Math.round(n * 100), 100)

export class AequchainSimulator {
  private state: SimState = {
    blockHeight: 0,
    currentUser: "",
    treasury: null,
    memberCoinValue: ZERO,
    members: new Map(),
    networks: new Map(),
    businesses: new Map(),
    pledges: new Map(),
    activity: [],
    blocks: [],
    node: null,
    lastEquality: null,
    lastConsensus: null,
    startedAt: Date.now(),
  }

  /**
   * Replicates `aequchain.jl :: run_demo` — initializes treasury, members,
   * networks, businesses, pledges, and an ephemeral testnet node.
   */
  runDemo(): void {
    this.state = { ...this.state, members: new Map(), networks: new Map(), businesses: new Map(), pledges: new Map(), activity: [], blocks: [], node: null, lastEquality: null, lastConsensus: null }

    this.logTx({ kind: "deposit", actor: "founder", amount: money(150), purpose: "treasury init", timestamp: this.ts(-7 * 3600_000) })
    this.state.treasury = { total: money(150), currency: "USD", peg_rate: 1, reserve: ZERO, last_updated: new Date().toISOString() }

    this.joinMember("founder", 150)
    this.joinMember("alice", 100)
    this.joinMember("bob", 25)
    this.joinMember("carla", 75)
    this.joinMember("dave", 10)

    // alice withdraws 25 for groceries — equality must be preserved by rebalance.
    this.withdraw("alice", 25, "groceries & essentials")

    const usd = this.createNetwork("USD_Net", "USD", 1, "founder")
    const zar = this.createNetwork("ZAR_Net", "ZAR", 17.35, "alice")
    this.joinNetwork("alice", usd)
    this.joinNetwork("bob", usd)
    this.joinNetwork("carla", usd)
    this.joinNetwork("dave", zar)
    this.joinNetwork("founder", zar)
    this.transferNetwork("bob", usd, zar)

    const equi = this.createBusiness("EquiTech", "founder", usd, 0.03)
    this.hire(equi, "alice", "founder")
    this.hire(equi, "carla", "founder")
    this.businessWithdraw(equi, 2, "prototype materials", "founder")

    const ubuntu = this.createBusiness("UbuntuWorks", "alice", zar, 0.025)
    this.hire(ubuntu, "bob", "alice")
    this.hire(ubuntu, "dave", "alice")
    this.businessWithdraw(ubuntu, 1.5, "community rollout", "alice")

    const memberPledge = this.createPledge("HolidayFund", 1000, "alice", zar, "Overseas travel & immigration", false)
    this.supportPledge(memberPledge, 40, "carla")
    this.supportPledge(memberPledge, 35, "dave")
    const busPledge = this.createPledge("StartupBoost", 2000, "founder", usd, "Additional funding", true, 120)
    this.supportPledge(busPledge, 60, "alice")
    this.supportPledge(busPledge, 45, "bob")

    // Spin up ephemeral testnet node.
    this.initNode(4, 3, 42)
    for (const [acct, bal] of [["founder", 600], ["alice", 420], ["bob", 360], ["carla", 240]] as const) {
      this.nodeRegister(acct, bal)
    }
    this.nodePay("founder", "alice", 120)
    this.nodePay("alice", "bob", 75)
    this.nodePay("bob", "carla", 50)

    this.runEqualityCheck()
    this.runConsensusTest()
  }

  // -------------------------------------------------------------------------
  // JSON-RPC method dispatch
  // -------------------------------------------------------------------------
  async handle<T>(method: string, params: unknown): Promise<T> {
    await delay(8) // simulate round-trip latency
    switch (method) {
      case "state.snapshot": return this.snapshot() as unknown as T
      case "cli.run": return this.cliRun(params as { command: string; args: string[] }) as unknown as T
      case "shutdown": return undefined as unknown as T
      default: throw new Error(`unknown method: ${method}`)
    }
  }

  // -------------------------------------------------------------------------
  // Snapshot — the main payload the dashboard renders.
  // -------------------------------------------------------------------------
  snapshot(): StateSnapshotDTO {
    const members = [...this.state.members.values()]
    const treasuryTotal = this.state.treasury ? this.state.treasury.total : ZERO
    const memberCount = members.length
    const coinValue = memberCount > 0 ? divRat(treasuryTotal, memberCount) : ZERO

    // re-sync member values to current coin value (equality invariant)
    for (const m of members) m.value = coinValue
    this.state.memberCoinValue = coinValue

    const activity24h = this.state.activity.filter((tx) => Date.now() - new Date(tx.timestamp).getTime() < 24 * 3600_000)
    const volume24h = activity24h.reduce((acc, tx) => acc + ratToNum(tx.amount), 0)

    return {
      ready: true,
      block_height: this.state.blockHeight,
      current_user: this.state.currentUser,
      treasury: this.state.treasury,
      member_coin_value: coinValue,
      member_count: memberCount,
      members,
      networks: [...this.state.networks.values()],
      businesses: [...this.state.businesses.values()],
      pledges: [...this.state.pledges.values()],
      recent_activity: [...this.state.activity].reverse().slice(0, 50),
      node: this.state.node,
      last_equality_report: this.state.lastEquality,
      last_consensus_test: this.state.lastConsensus,
      volume_24h: money(volume24h),
    }
  }

  // -------------------------------------------------------------------------
  // cli.run — mirrors aequchain.jl's interactive command set.
  // -------------------------------------------------------------------------
  private cliRun({ command, args }: { command: string; args: string[] }): { ok: boolean; message: string; snapshot?: StateSnapshotDTO } {
    const c = command.toLowerCase()
    try {
      switch (c) {
        case "login":      return this.ok(this.login(args[0] ?? ""))
        case "logout":     return this.ok(this.logout())
        case "join":       return this.ok(this.joinMember(args[0] ?? "", Number(args[1] ?? 0)))
        case "exit_member":return this.ok(this.exitMember(args[0] ?? ""))
        case "withdraw":   return this.ok(this.withdraw(args[0] ?? "", Number(args[1] ?? 0), args.slice(2).join(" ")))
        case "create_net": return this.ok(this.createNetwork(args[0] ?? "", args[1] ?? "USD", Number(args[2] ?? 1), this.state.currentUser || "founder"))
        case "join_net":   return this.ok(this.joinNetwork(args[0] ?? "", args[1] ?? ""))
        case "transfer_net":return this.ok(this.transferNetwork(args[0] ?? "", args[1] ?? "", args[2] ?? ""))
        case "create_bus": return this.ok(this.createBusiness(args[0] ?? "", this.state.currentUser || "founder", args[1] ?? "", Number(args[2] ?? 0.02)))
        case "set_ec":     return this.ok(this.setEc(args[0] ?? "", Number(args[1] ?? 0), this.state.currentUser || "founder"))
        case "hire":       return this.ok(this.hire(args[0] ?? "", args[1] ?? "", this.state.currentUser || "founder"))
        case "bus_withdraw":return this.ok(this.businessWithdraw(args[0] ?? "", Number(args[1] ?? 0), args.slice(2).join(" "), this.state.currentUser || "founder"))
        case "create_pledge":return this.ok(this.createPledge(args[0] ?? "", Number(args[1] ?? 0), this.state.currentUser || "founder", args[2] ?? "", args.slice(3).join(" "), false))
        case "support":    return this.ok(this.supportPledge(args[0] ?? "", Number(args[1] ?? 0), this.state.currentUser || "founder"))
        case "node_init":  return this.ok(this.initNode(Number(args[0] ?? 8), Number(args[1] ?? 5), Number(args[2] ?? 0)))
        case "node_reset": return this.ok(this.nodeReset())
        case "node_register":return this.ok(this.nodeRegister(args[0] ?? "", Number(args[1] ?? 0)))
        case "node_pay":   return this.ok(this.nodePay(args[0] ?? "", args[1] ?? "", Number(args[2] ?? 0)))
        case "node_status":return this.ok(this.nodeStatus())
        case "equality_check":return this.ok(this.runEqualityCheck())
        case "consensus_test":return this.ok(this.runConsensusTest())
        case "reset":      this.runDemo(); return this.ok("state reset to demo defaults")
        case "demo":       this.runDemo(); return this.ok("demo replayed")
        case "status":     return this.ok(`${this.state.members.size} members | ${this.state.networks.size} networks | ${this.state.businesses.size} businesses | ${this.state.pledges.size} pledges`)
        default:           return { ok: false, message: `unknown command: ${c}` }
      }
    } catch (err) {
      return { ok: false, message: (err as Error).message }
    }
  }

  private ok(message: string): { ok: boolean; message: string; snapshot?: StateSnapshotDTO } {
    return { ok: true, message, snapshot: this.snapshot() }
  }

  // -------------------------------------------------------------------------
  // Command implementations — mirror aequchain.jl semantics.
  // -------------------------------------------------------------------------

  private login(id: string): string {
    if (!id) return "usage: login <member_id>"
    if (!this.state.members.has(id)) return `no such member: ${id}`
    this.state.currentUser = id
    return `logged in as ${id}`
  }
  private logout(): string {
    this.state.currentUser = ""
    return "logged out"
  }
  private joinMember(id: string, deposit: number): string {
    if (!id) return "usage: join <id> [deposit]"
    if (this.state.members.has(id)) return `${id} already exists`
    if (!this.state.treasury) return "treasury not initialized"
    this.state.treasury.total = addRat(this.state.treasury.total, money(deposit))
    this.state.members.set(id, {
      id, value: ZERO, networks: [], businesses: [],
      spend_used_30d: ZERO, spend_allowance_30d: money(500),
      joined_at: new Date().toISOString(),
    })
    this.rebalance()
    this.logTx({ kind: "join", actor: id, amount: money(deposit), purpose: "member joined", timestamp: new Date().toISOString() })
    return `${id} joined with deposit ${deposit}`
  }
  private exitMember(id: string): string {
    if (!this.state.members.delete(id)) return `no such member: ${id}`
    this.rebalance()
    this.logTx({ kind: "exit", actor: id, amount: ZERO, purpose: "member exited", timestamp: new Date().toISOString() })
    return `${id} exited`
  }
  private withdraw(id: string, amount: number, purpose: string): string {
    if (!this.state.members.has(id)) return `no such member: ${id}`
    if (!this.state.treasury) return "no treasury"
    this.state.treasury.total = subRat(this.state.treasury.total, money(amount))
    this.rebalance()
    this.logTx({ kind: "withdraw", actor: id, amount: money(amount), purpose: purpose || "withdrawal", timestamp: new Date().toISOString() })
    return `${id} withdrew ${amount} for ${purpose || "withdrawal"}`
  }
  private createNetwork(name: string, denom: string, rate: number, creator: string): string {
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "_")
    if (this.state.networks.has(id)) return `${id} already exists`
    this.state.networks.set(id, {
      id, name, denom, peg_rate: rate, members: [], created_at: new Date().toISOString(),
    })
    this.logTx({ kind: "network_create", actor: creator, amount: ZERO, purpose: `created network ${name}`, timestamp: new Date().toISOString() })
    return id
  }
  private joinNetwork(memberId: string, netId: string): string {
    const m = this.state.members.get(memberId); const n = this.state.networks.get(netId)
    if (!m || !n) return `no such ${!m ? "member" : "network"}`
    if (!m.networks.includes(netId)) m.networks.push(netId)
    if (!n.members.includes(memberId)) n.members.push(memberId)
    this.logTx({ kind: "network_join", actor: memberId, amount: ZERO, purpose: `joined ${netId}`, timestamp: new Date().toISOString() })
    return `${memberId} joined ${netId}`
  }
  private transferNetwork(memberId: string, fromNet: string, toNet: string): string {
    const m = this.state.members.get(memberId)
    if (!m) return `no such member`
    m.networks = m.networks.filter((n) => n !== fromNet)
    if (!m.networks.includes(toNet)) m.networks.push(toNet)
    this.state.networks.get(fromNet)?.members.splice(this.state.networks.get(fromNet)!.members.indexOf(memberId), 1)
    this.state.networks.get(toNet)?.members.push(memberId)
    this.logTx({ kind: "network_transfer", actor: memberId, amount: ZERO, purpose: `${fromNet} → ${toNet}`, timestamp: new Date().toISOString() })
    return `${memberId} transferred ${fromNet} → ${toNet}`
  }
  private createBusiness(name: string, owner: string, netId: string, ec: number): string {
    if (!netId) return "usage: create_bus <name> <net_id> [ec_rate]"
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "_")
    this.state.businesses.set(id, {
      id, name, owner, net_id: netId, contribution_rate: ec,
      employees: [], treasury_allocation: ZERO,
      daily_max: money(50), monthly_max: money(500), thirty_day_used: ZERO,
      created_at: new Date().toISOString(),
    })
    this.logTx({ kind: "business_create", actor: owner, amount: ZERO, purpose: `created business ${name}`, timestamp: new Date().toISOString() })
    return id
  }
  private setEc(busId: string, rate: number, _owner: string): string {
    const b = this.state.businesses.get(busId); if (!b) return `no such business`
    b.contribution_rate = Math.max(0, Math.min(0.05, rate))
    return `${busId} EC rate set to ${b.contribution_rate}`
  }
  private hire(busId: string, memberId: string, _owner: string): string {
    const b = this.state.businesses.get(busId); const m = this.state.members.get(memberId)
    if (!b || !m) return `no such ${!b ? "business" : "member"}`
    if (!b.employees.includes(memberId)) b.employees.push(memberId)
    if (!m.businesses.includes(busId)) m.businesses.push(busId)
    this.logTx({ kind: "business_hire", actor: memberId, amount: ZERO, purpose: `hired into ${busId}`, timestamp: new Date().toISOString() })
    return `${memberId} hired into ${busId}`
  }
  private businessWithdraw(busId: string, amount: number, purpose: string, _actor: string): string {
    const b = this.state.businesses.get(busId); if (!b) return `no such business`
    b.treasury_allocation = subRat(b.treasury_allocation, money(amount))
    b.thirty_day_used = addRat(b.thirty_day_used, money(amount))
    this.logTx({ kind: "business_withdraw", actor: _actor, amount: money(amount), purpose: purpose || "business withdrawal", timestamp: new Date().toISOString() })
    return `${busId} withdrew ${amount}`
  }
  private createPledge(name: string, target: number, creator: string, netId: string, purpose: string, isBusiness: boolean, monthly = 0): string {
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "_")
    this.state.pledges.set(id, {
      id, name, target: money(target), raised: ZERO, creator, net_id: netId,
      purpose: purpose || "—", is_business: isBusiness, recurring: monthly > 0, monthly,
      supporters: [], created_at: new Date().toISOString(),
    })
    this.logTx({ kind: "pledge_create", actor: creator, amount: money(target), purpose: `pledge ${name}`, timestamp: new Date().toISOString() })
    return id
  }
  private supportPledge(id: string, amount: number, supporter: string): string {
    const p = this.state.pledges.get(id); if (!p) return `no such pledge`
    p.raised = addRat(p.raised, money(amount))
    p.supporters.push({ member: supporter, amount: money(amount) })
    this.logTx({ kind: "pledge_support", actor: supporter, amount: money(amount), purpose: `supported ${id}`, timestamp: new Date().toISOString() })
    return `${supporter} supported ${id} with ${amount}`
  }

  // Node ----------------------------------------------------------------
  private initNode(committeeSize: number, threshold: number, epochSeed: number): string {
    this.state.node = {
      running: true,
      config: { committee_size: committeeSize, threshold, epoch_seed: String(epochSeed) },
      members: [], accounts: [], blocks: [], quorum_certs: [],
      state_root_hex: "0x" + "00".repeat(32),
      metrics: {
        total_payments: 0, avg_latency_ms: 0, last_latency_ms: 0, throughput_tps: 0,
        uptime_seconds: 0, last_payment_at: null,
        memory: { total_bytes: 0, accounts_bytes: 0, blocks_bytes: 0, quorum_bytes: 0 },
        projections: [
          { label: "4GB", additional_payments: 5_000_000, remaining_bytes: 4_000_000_000 },
          { label: "8GB", additional_payments: 10_000_000, remaining_bytes: 8_000_000_000 },
        ],
      },
    }
    return `node initialized (committee=${committeeSize}, threshold=${threshold})`
  }
  private nodeReset(): string {
    if (this.state.node && this.state.node.metrics) {
      this.state.node.accounts = []; this.state.node.blocks = []; this.state.node.quorum_certs = []
      this.state.node.members = []
      this.state.node.metrics = {
        ...this.state.node.metrics,
        total_payments: 0,
        avg_latency_ms: 0,
        last_latency_ms: 0,
        throughput_tps: 0,
        uptime_seconds: 0,
        last_payment_at: null,
      }
    }
    return "node reset"
  }
  private nodeRegister(acct: string, balance: number): string {
    if (!this.state.node) return "node not initialized"
    this.state.node.members.push(acct)
    this.state.node.accounts.push({ id: acct, balance: money(balance), head_hash: "0x" + "00".repeat(32), nonce: 0 })
    return `registered ${acct} with ${balance}`
  }
  private nodePay(from: string, to: string, amount: number): string {
    if (!this.state.node) return "node not initialized"
    const f = this.state.node.accounts.find((a) => a.id === from)
    const t = this.state.node.accounts.find((a) => a.id === to)
    if (!f || !t) return `no such account`
    f.balance = subRat(f.balance, money(amount)); f.nonce++
    t.balance = addRat(t.balance, money(amount))
    const block: BlockDTO = {
      index: this.state.node.blocks.length,
      hash: "0x" + randomHex(32),
      prev_hash: this.state.node.blocks.at(-1)?.hash ?? "0x" + "00".repeat(32),
      timestamp: new Date().toISOString(),
      transactions: [{ hash: "0x" + randomHex(16), kind: "node_pay", actor: from, amount: money(amount), purpose: `→ ${to}`, timestamp: new Date().toISOString() }],
      validator: "committee#" + (this.state.node.blocks.length % this.state.node.config.committee_size),
      state_root: "0x" + randomHex(32),
    }
    this.state.node.blocks.push(block)
    this.state.node.quorum_certs.push({
      block_hash: block.hash, committee_id: `cmt#${block.index}`, signatures: this.state.node.config.threshold, threshold: this.state.node.config.threshold,
    })
    if (this.state.node.metrics) {
      this.state.node.metrics.total_payments++
      this.state.node.metrics.last_latency_ms = 12 + Math.floor(Math.random() * 30)
      this.state.node.metrics.avg_latency_ms = (this.state.node.metrics.avg_latency_ms * (this.state.node.metrics.total_payments - 1) + this.state.node.metrics.last_latency_ms) / this.state.node.metrics.total_payments
      this.state.node.metrics.last_payment_at = new Date().toISOString()
      this.state.node.metrics.uptime_seconds = Math.floor((Date.now() - this.state.startedAt) / 1000)
      this.state.node.metrics.throughput_tps = this.state.node.metrics.total_payments / Math.max(1, this.state.node.metrics.uptime_seconds)
    }
    return `paid ${from} → ${to}: ${amount}`
  }
  private nodeStatus(): string {
    if (!this.state.node) return "node not initialized"
    return `${this.state.node.accounts.length} accounts | ${this.state.node.blocks.length} blocks | ${this.state.node.quorum_certs.length} QCs`
  }

  private runEqualityCheck(): string {
    const members = [...this.state.members.values()]
    const expected = this.state.memberCoinValue
    const checks = members.map((m) => ({
      member_id: m.id, actual: m.value, expected, passed: m.value === expected, networks: m.networks,
    }))
    const allPassed = checks.every((c) => c.passed)
    this.state.lastEquality = {
      all_passed: allPassed,
      total_members: members.length,
      treasury_value: this.state.treasury?.total ?? ZERO,
      expected_member_value: expected,
      checks,
      duration_ms: 1 + Math.floor(Math.random() * 4),
    }
    return allPassed ? "equality holds for all members" : "equality violated"
  }

  private runConsensusTest(): string {
    if (!this.state.node) return "node not initialized"
    const payments = 50
    const confirmed = payments // demo: all confirmed
    this.state.lastConsensus = {
      committee_size: this.state.node.config.committee_size,
      threshold: this.state.node.config.threshold,
      byzantine: Math.floor((this.state.node.config.committee_size - 1) / 3),
      payments_sent: payments,
      payments_confirmed: confirmed,
      avg_latency_ms: 18 + Math.floor(Math.random() * 10),
      state_root_hex: this.state.node.state_root_hex,
      passed: confirmed === payments,
      notes: [
        "single-round finality via micro-committee quorum certificates",
        `byzantine tolerance: f = ⌊(n-1)/3⌋ = ${Math.floor((this.state.node.config.committee_size - 1) / 3)}`,
        "QC threshold reached for every block; no conflicts detected",
      ],
    }
    return this.state.lastConsensus.passed ? "consensus test passed" : "consensus test failed"
  }

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------
  private rebalance() {
    const members = [...this.state.members.values()]
    if (members.length === 0 || !this.state.treasury) { this.state.memberCoinValue = ZERO; return }
    this.state.memberCoinValue = divRat(this.state.treasury.total, members.length)
    for (const m of members) m.value = this.state.memberCoinValue
    this.state.blockHeight++
  }
  private logTx(tx: Omit<TransactionDTO, "hash">) {
    const hash = "0x" + randomHex(16)
    this.state.activity.push({ ...tx, hash })
    const block: BlockDTO = {
      index: this.state.blockHeight,
      hash: "0x" + randomHex(32),
      prev_hash: this.state.blocks.at(-1)?.hash ?? "0x" + "00".repeat(32),
      timestamp: tx.timestamp,
      transactions: [{ ...tx, hash }],
      validator: "solo-validator",
      state_root: "0x" + randomHex(32),
    }
    this.state.blocks.push(block)
  }
  private ts(offsetMs: number): string {
    return new Date(Date.now() + offsetMs).toISOString()
  }
}

// ---- Rational helpers (operate on "num/den" strings) -------------------
function parseRat(s: string): [number, number] {
  const [n, d = "1"] = s.split("/")
  return [Number(n), Number(d)]
}
function addRat(a: string, b: string): string {
  const [an, ad] = parseRat(a); const [bn, bd] = parseRat(b)
  const n = an * bd + bn * ad; const d = ad * bd
  return simplify(n, d)
}
function subRat(a: string, b: string): string {
  const [an, ad] = parseRat(a); const [bn, bd] = parseRat(b)
  const n = an * bd - bn * ad; const d = ad * bd
  return simplify(n, d)
}
function divRat(a: string, k: number): string {
  const [an, ad] = parseRat(a)
  return simplify(an, ad * k)
}
function simplify(n: number, d: number): string {
  if (d === 0) return "0/1"
  if (n === 0) return "0/1"
  const g = gcd(Math.abs(n), Math.abs(d))
  const sign = (n < 0) !== (d < 0) ? -1 : 1
  return `${sign * Math.abs(n) / g}/${Math.abs(d) / g}`
}
function gcd(a: number, b: number): number {
  while (b) { [a, b] = [b, a % b] }
  return a || 1
}
function ratToNum(s: string): number {
  const [n, d] = parseRat(s); return d === 0 ? 0 : n / d
}
function randomHex(bytes: number): string {
  let s = ""
  for (let i = 0; i < bytes; i++) s += Math.floor(Math.random() * 256).toString(16).padStart(2, "0")
  return s
}
function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}
