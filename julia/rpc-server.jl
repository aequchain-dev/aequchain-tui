#!/usr/bin/env julia
# ============================================================================
# aequchain-tui :: julia/rpc-server.jl
#
# JSON-RPC over stdio bridge between the @opentui/react TUI and the
# aequchain.jl reference implementation.
#
# Wire protocol (one JSON object per line on stdin/stdout):
#   → {"jsonrpc":"2.0","id":1,"method":"state.snapshot"}
#   ← {"jsonrpc":"2.0","id":1,"result":{...}}
#
# Methods exposed:
#   • state.snapshot            — full state DTO (members, networks, businesses,
#                                  pledges, recent_activity, node, equality,
#                                  consensus, treasury, block_height)
#   • cli.run {command, args}   — run any aequchain.jl CLI command
#   • shutdown                  — clean exit
#
# Everything this script prints to stderr (e.g. package precompilation,
# stack traces) is captured by the TUI's JuliaBridge and surfaced in the
# "Loading Dashboard" / "Recent Activity" panels. Nothing escapes to the
# parent terminal.
# ============================================================================

using JSON3
using Dates
using SHA
using UUIDs
using Printf

const REPO_ROOT = abspath(dirname(@__FILE__), "..")
const AEQUCHAIN_JL = joinpath(REPO_ROOT, "aequchain.jl")

# Load the full aequchain.jl reference implementation. This brings in
# BLOCKCHAIN, run_demo, all command handlers, etc. Those definitions live
# in Main after include().
if isfile(AEQUCHAIN_JL)
    include(AEQUCHAIN_JL)
else
    # The TUI archive ships aequchain.jl at the repo root. If it's missing,
    # we still want the RPC server to start so the TUI can show a clean
    # error rather than a hung subprocess.
    println(stderr, "rpc: WARNING — aequchain.jl not found at $AEQUCHAIN_JL")
    println(stderr, "rpc: TUI will see empty state. Place aequchain.jl at the repo root.")
    flush(stderr)
end

# ----------------------------------------------------------------------------
# JSON serialization helpers
# ----------------------------------------------------------------------------

function rat_str(r::Rational)::String
    return "$(numerator(r))/$(denominator(r))"
end
rat_str(x::Number) = "$x/1"
rat_str(::Nothing) = "0/1"

function treasury_to_dict()::Dict
    tr = BLOCKCHAIN.treasury
    if tr === nothing
        return Dict("total" => "0/1", "currency" => "USD", "peg_rate" => 1.0,
                    "reserve" => "0/1", "last_updated" => Dates.format(now(), dateformat"yyyy-mm-ddTHH:MM:SS"))
    end
    return Dict(
        "total"        => rat_str(tr.total),
        "currency"     => tr.currency,
        "peg_rate"     => Float64(tr.peg_rate),
        "reserve"      => rat_str(tr.reserve),
        "last_updated" => Dates.format(tr.last_updated, dateformat"yyyy-mm-ddTHH:MM:SS"),
    )
end

function member_to_dict(m)::Dict
    return Dict(
        "id"                   => m.id,
        "value"                => rat_str(get_member_coin_value()),
        "networks"             => collect(m.networks),
        "businesses"           => collect(m.businesses),
        "spend_used_30d"       => rat_str(get_spend_allowance(m.id)),
        "spend_allowance_30d"  => "50000/1",
        "joined_at"            => Dates.format(m.joined_at, dateformat"yyyy-mm-ddTHH:MM:SS"),
    )
end

function network_to_dict(n)::Dict
    return Dict(
        "id"         => n.id,
        "name"       => n.name,
        "denom"      => n.denomination,
        "peg_rate"   => Float64(n.peg_rate),
        "members"    => collect(n.members),
        "created_at" => Dates.format(n.created_at, dateformat"yyyy-mm-ddTHH:MM:SS"),
    )
end

function business_to_dict(b)::Dict
    return Dict(
        "id"                  => b.id,
        "name"                => b.name,
        "owner"               => b.owner,
        "net_id"              => b.net_id,
        "contribution_rate"   => Float64(b.contribution_rate),
        "employees"           => collect(b.employees),
        "treasury_allocation" => rat_str(b.treasury_allocation),
        "daily_max"           => rat_str(b.spending_limits.daily_max),
        "monthly_max"         => rat_str(b.spending_limits.monthly_max),
        "thirty_day_used"     => rat_str(b.spending_limits.thirty_day_used),
        "created_at"          => Dates.format(b.created_at, dateformat"yyyy-mm-ddTHH:MM:SS"),
    )
end

function pledge_to_dict(p)::Dict
    return Dict(
        "id"          => p.id,
        "name"        => p.name,
        "target"      => rat_str(p.target),
        "raised"      => rat_str(p.raised),
        "creator"     => p.creator,
        "net_id"      => p.net_id,
        "purpose"     => p.purpose,
        "is_business" => p.is_business,
        "recurring"   => p.recurring,
        "monthly"     => Float64(p.monthly),
        "supporters"  => [Dict("member" => s.member, "amount" => rat_str(s.amount)) for s in p.supporters],
        "created_at"  => Dates.format(p.created_at, dateformat"yyyy-mm-ddTHH:MM:SS"),
    )
end

function transaction_to_dict(tx)::Dict
    return Dict(
        "hash"      => string(tx.hash),
        "kind"      => String(typeof(tx).name.name),
        "actor"     => tx.actor,
        "amount"    => rat_str(tx.amount),
        "purpose"   => tx.purpose,
        "timestamp" => Dates.format(tx.timestamp, dateformat"yyyy-mm-ddTHH:MM:SS"),
    )
end

function node_to_dict()::Dict
    node = TESTNET_NODE[]
    if node === nothing
        return Dict("running" => false, "config" => Dict{String,Any}(),
                    "members" => [], "accounts" => [], "blocks" => [],
                    "quorum_certs" => [], "state_root_hex" => "0x" * "00"^32,
                    "metrics" => nothing)
    end
    accounts = [Dict(
        "id"        => k,
        "balance"   => rat_str(v.balance),
        "head_hash" => bytes2hex(v.head_hash),
        "nonce"     => v.nonce,
    ) for (k, v) in node.state.accounts]
    blocks = [Dict(
        "index"        => b.index,
        "hash"         => bytes2hex(b.hash),
        "prev_hash"    => bytes2hex(b.prev_hash),
        "timestamp"    => Dates.format(b.timestamp, dateformat"yyyy-mm-ddTHH:MM:SS"),
        "transactions" => [transaction_to_dict(tx) for tx in b.transactions],
        "validator"    => b.validator,
        "state_root"   => bytes2hex(b.state_root),
    ) for b in node.blocks]
    qcs = [Dict(
        "block_hash"   => bytes2hex(qc.block_hash),
        "committee_id" => string(qc.committee_id),
        "signatures"   => length(qc.signatures),
        "threshold"    => node.config.threshold,
    ) for qc in node.quorum_certs]
    return Dict(
        "running"        => true,
        "config"         => Dict(
            "committee_size" => node.config.committee_size,
            "threshold"      => node.config.threshold,
            "epoch_seed"     => string(node.config.epoch_seed),
        ),
        "members"        => collect(node.members),
        "accounts"       => accounts,
        "blocks"         => blocks,
        "quorum_certs"   => qcs,
        "state_root_hex" => "0x" * bytes2hex(node.state.state_root),
        "metrics"        => metrics_to_dict(node),
    )
end

function metrics_to_dict(node)::Dict
    m = node.metrics
    stats = try
        metrics_snapshot(node)
    catch
        (avg_latency_ms = 0.0, throughput_tps = 0.0, uptime_seconds = 0,
         memory = (total_bytes = 0, accounts_bytes = 0, blocks_bytes = 0, quorum_bytes = 0),
         projections = [])
    end
    return Dict(
        "total_payments"   => m.total_payments,
        "avg_latency_ms"   => Float64(stats.avg_latency_ms),
        "last_latency_ms"  => Float64(m.last_latency_ns) / 1_000_000,
        "throughput_tps"   => Float64(stats.throughput_tps),
        "uptime_seconds"   => Int(stats.uptime_seconds),
        "last_payment_at"  => m.last_payment_at === nothing ? nothing : Dates.format(m.last_payment_at, dateformat"yyyy-mm-ddTHH:MM:SS"),
        "memory"           => Dict(
            "total_bytes"    => Int(stats.memory.total_bytes),
            "accounts_bytes" => Int(stats.memory.accounts_bytes),
            "blocks_bytes"   => Int(stats.memory.blocks_bytes),
            "quorum_bytes"   => Int(stats.memory.quorum_bytes),
        ),
        "projections"      => [Dict(
            "label"               => p.label,
            "additional_payments" => Int(p.additional_payments),
            "remaining_bytes"     => Int(p.remaining_bytes),
        ) for p in stats.projections],
    )
end

# ----------------------------------------------------------------------------
# state.snapshot
# ----------------------------------------------------------------------------
function snapshot()::Dict
    members    = [member_to_dict(m) for (id, m) in BLOCKCHAIN.members]
    networks   = [network_to_dict(n) for (id, n) in BLOCKCHAIN.networks]
    businesses = [business_to_dict(b) for (id, b) in BLOCKCHAIN.businesses]
    pledges    = [pledge_to_dict(p) for (id, p) in BLOCKCHAIN.pledges]
    recent     = [transaction_to_dict(tx) for tx in Iterators.reverse(BLOCKCHAIN.transactions)]
    if length(recent) > 50
        recent = recent[1:50]
    end

    # 24h volume
    cutoff = now() - Day(1)
    vol_24h = 0//1
    for tx in BLOCKCHAIN.transactions
        if tx.timestamp >= cutoff
            vol_24h += tx.amount
        end
    end

    return Dict(
        "ready"                => true,
        "block_height"         => length(BLOCKCHAIN.blocks),
        "current_user"         => CURRENT_USER[],
        "treasury"             => treasury_to_dict(),
        "member_coin_value"    => rat_str(get_member_coin_value()),
        "member_count"         => length(BLOCKCHAIN.members),
        "members"              => members,
        "networks"             => networks,
        "businesses"           => businesses,
        "pledges"              => pledges,
        "recent_activity"      => recent,
        "node"                 => node_to_dict(),
        "last_equality_report" => nothing,
        "last_consensus_test"  => nothing,
        "volume_24h"           => rat_str(vol_24h),
    )
end

# ----------------------------------------------------------------------------
# cli.run — dispatch a CLI command (mirrors run_minimal_cli's command set)
# ----------------------------------------------------------------------------
function cli_run(command::String, args::Vector{String})::Dict
    try
        cmd = lowercase(command)
        msg = ""

        if cmd == "login"
            handle_login(args); msg = "logged in as $(args[1])"
        elseif cmd == "logout"
            handle_logout(); msg = "logged out"
        elseif cmd == "join"
            handle_join(args); msg = "$(args[1]) joined"
        elseif cmd == "exit_member"
            handle_exit_member(args); msg = "$(args[1]) exited"
        elseif cmd == "withdraw"
            handle_withdraw(args); msg = "withdrawal complete"
        elseif cmd == "create_net"
            handle_create_network(args); msg = "network created"
        elseif cmd == "join_net"
            handle_join_network(args); msg = "joined network"
        elseif cmd == "transfer_net"
            handle_transfer_network(args); msg = "transferred"
        elseif cmd == "create_bus"
            handle_create_business(args); msg = "business created"
        elseif cmd == "set_ec"
            handle_set_ec(args); msg = "EC rate set"
        elseif cmd == "hire"
            handle_hire_member(args); msg = "hired"
        elseif cmd == "bus_withdraw"
            handle_business_withdraw(args); msg = "business withdrawal complete"
        elseif cmd == "create_pledge"
            handle_create_pledge(args); msg = "pledge created"
        elseif cmd == "support"
            handle_support_pledge(args); msg = "pledge supported"
        elseif cmd == "node_init"
            handle_node_init(args); msg = "node initialized"
        elseif cmd == "node_reset"
            handle_node_reset(args); msg = "node reset"
        elseif cmd == "node_register"
            handle_node_register(args); msg = "registered"
        elseif cmd == "node_pay"
            handle_node_pay(args); msg = "payment submitted"
        elseif cmd == "node_status"
            handle_node_status(args); msg = "node status"
        elseif cmd == "equality_check"
            handle_equality_check(args); msg = "equality check complete"
        elseif cmd == "consensus_test"
            handle_consensus_test(args); msg = "consensus test complete"
        elseif cmd == "demo"
            run_demo(); msg = "demo replayed"
        elseif cmd == "reset"
            reset_state!(); msg = "state reset"
        elseif cmd == "status"
            msg = "$(length(BLOCKCHAIN.members)) members"
        else
            return Dict("ok" => false, "message" => "unknown command: $cmd")
        end

        return Dict("ok" => true, "message" => msg, "snapshot" => snapshot())
    catch err
        return Dict("ok" => false, "message" => string(err))
    end
end

# ----------------------------------------------------------------------------
# Main loop
# ----------------------------------------------------------------------------
function main()
    println(stdout, "rpc: hello — aequchain rpc-server ready")
    flush(stdout)

    # Auto-seed with the demo scenario so the dashboard isn't empty.
    try
        run_demo()
        println(stderr, "rpc: demo scenario loaded")
    catch err
        println(stderr, "rpc: warning — run_demo failed: $err")
    end
    flush(stderr)

    for line in eachline(stdin)
        line = strip(line)
        if isempty(line)
            continue
        end

        req = try
            JSON3.read(line)
        catch err
            println(stderr, "rpc: bad JSON: $err")
            flush(stderr)
            continue
        end

        method = String(get(req, "method", ""))
        id = Int(get(req, "id", 0))
        params = get(req, "params", Dict{String,Any}())

        result = try
            if method == "state.snapshot"
                snapshot()
            elseif method == "cli.run"
                cmd = String(get(params, "command", ""))
                args = [String(a) for a in get(params, "args", [])]
                cli_run(cmd, args)
            elseif method == "shutdown"
                println(stderr, "rpc: shutdown received")
                flush(stderr)
                exit(0)
            else
                Dict("error" => "unknown method: $method")
            end
        catch err
            Dict("error" => string(err))
        end

        response = Dict("jsonrpc" => "2.0", "id" => id, "result" => result)
        println(stdout, JSON3.write(response))
        flush(stdout)
    end
end

main()
