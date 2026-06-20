# aequchain-tui

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-blue)](https://www.typescriptlang.org/)
[![Bun](https://img.shields.io/badge/Bun-1.3-black?logo=bun)](https://bun.sh)
[![OpenTUI](https://img.shields.io/badge/OpenTUI-0.4.1-8B5CF6)](https://github.com/anomalyco/opentui)
[![React](https://img.shields.io/badge/React-19.2-61DAFB?logo=react)](https://react.dev)
[![Platform](https://img.shields.io/badge/platform-linux%20|%20macOS%20|%20windows-lightgrey)](#installation)
[![aequchain](https://img.shields.io/badge/aequchain-Universal%20Equidistribution-EC4899)](https://github.com/aequchain-dev/aequchain)

**Terminal User Interface** for the [aequchain](https://github.com/aequchain-dev/aequchain) Universal Equidistributed Blockchain ephemeral testnet.

> A rich terminal dashboard with 8 screens, live Julia backend integration, built-in TypeScript simulator, command bar, and real-time activity log — all running in your terminal with zero browser overhead.

---

## Highlights

- **8 interactive screens** — Dashboard, Identity, Networks, Businesses, Pledges, Node, Consensus, Console
- **Dual backend modes** — live Julia process (JSON-RPC over piped stdio) or built-in TypeScript simulator
- **Command bar** — `:` to open, full aequchain CLI, history navigation
- **Real-time activity** — live Julia precompilation output, transaction streaming
- **2 themes** — light (default, matches the aequchain web demo) and dark (opt-in)
- **Cross-platform** — Linux, macOS, Windows (WSL or native)
- **Auto-fallback** — if Julia isn't available, seamlessly drops to simulation mode

![Dashboard screenshot](8.png)

---

## Installation

### Prerequisites

| Dependency | Required | Notes |
|-----------|----------|-------|
| **Bun** ≥ 1.3 | ✅ Required | [Install Bun](https://bun.sh/docs/installation) |
| **Julia** ≥ 1.8 | ❌ Optional | Only needed for live backend mode |
| **Node.js** ≥ 24 | ⚠️ Recommended | Bun uses it for native bindings |

### Linux

```bash
# Install Bun
curl -fsSL https://bun.sh/install | bash

# Clone and install
git clone https://github.com/aequchain-dev/aequchain-tui.git
cd aequchain-tui
bun install

# Run (auto-detect Julia, fall back to simulation)
./bin/start-with-julia.sh

# Or directly via Bun
bun start
```

### macOS

```bash
# Install Bun
curl -fsSL https://bun.sh/install | bash

# Clone and install
git clone https://github.com/aequchain-dev/aequchain-tui.git
cd aequchain-tui
bun install

# Run (auto-detect Julia, fall back to simulation)
./bin/start-with-julia.sh

# Or directly via Bun
bun start
```

### Windows

For the best experience, use **WSL (Windows Subsystem for Linux)** with Ubuntu/Debian:

```bash
# Inside WSL terminal
curl -fsSL https://bun.sh/install | bash
git clone https://github.com/aequchain-dev/aequchain-tui.git
cd aequchain-tui
bun install
./bin/start-with-julia.sh
```

Native Windows (PowerShell / cmd) is supported via Bun directly:

```powershell
git clone https://github.com/aequchain-dev/aequchain-tui.git
cd aequchain-tui
bun install
bun start
```

> **Note:** On native Windows, `bin/start-with-julia.sh` requires Git Bash, WSL, or Cygwin. Use `bun start` (or `bun run start:sim`) for a native PowerShell experience.

---

## Usage

### Quick start

```bash
# Clone
git clone https://github.com/aequchain-dev/aequchain-tui.git
cd aequchain-tui
bun install

# Modes
bun start                 # Auto-detect Julia; fall back to simulator
bun run start:sim         # Force simulation mode (no Julia needed)
bun run start:dark        # Dark theme with live backend
bun run start:sim:dark    # Dark theme + simulation mode
```

### npm scripts

| Script | Description |
|--------|-------------|
| `bun start` | Run with Julia backend (auto-detect) |
| `bun run start:sim` | Force simulation mode |
| `bun run start:dark` | Dark theme + live Julia |
| `bun run start:sim:dark` | Dark theme + simulation mode |
| `bun run dev` | Watch mode (auto-restart on file changes) |
| `bun run typecheck` | TypeScript type checking (`tsc --noEmit`) |
| `bun run snapshot` | Render current screen to static HTML |
| `bun run snapshot:all` | Render all 8 screens to HTML |

### Launcher wrapper

```bash
./bin/start-with-julia.sh              # Auto-detect
./bin/start-with-julia.sh --sim        # Force simulation mode
./bin/start-with-julia.sh --dark       # Dark theme
./bin/start-with-julia.sh --sim --dark # Dark + simulation
./bin/start-with-julia.sh --julia /opt/julia-1.10/bin/julia  # Custom Julia path
```

### Headless / CI

```bash
AEQUCHAIN_SIMULATE=1 AEQUCHAIN_ALLOW_NO_TTY=1 bun run bin/aequchain-tui.tsx < /dev/null
```

### Themes

| Theme | Default? | Env var | Description |
|-------|----------|---------|-------------|
| **Light** | ✅ Default (since v1.1) | `AEQUCHAIN_THEME=light` or unset | White background, thin borders, matches the original aequchain web demo |
| **Dark** | Opt-in | `AEQUCHAIN_THEME=dark` | Near-black background with bright text, low-light friendly |

```bash
# Dark theme
AEQUCHAIN_THEME=dark bun start
# or
bun run start:dark
```

---

## Keybindings

| Key | Action |
|-----|--------|
| `1`–`8` | Jump to screen N |
| `←` / `→` | Cycle screens |
| `:` | Open command bar |
| `r` | Refresh snapshot |
| `q` or `Ctrl+C` | Quit (clean Julia teardown) |
| `Esc` | Close command bar |
| `↑` / `↓` (in command bar) | History navigation |
| `Enter` (in command bar) | Execute command |
| Mouse wheel | Scroll inside scrollboxes |

## The 8 Screens

| # | Screen | Description |
|---|--------|-------------|
| 1 | **Dashboard** | 6 stat panels (Treasury, Members, Your Member Value, 24h Volume, Active Pledges, 30d Spend Limit) + full-width Recent Activity log |
| 2 | **Identity** | Members table with value, networks, businesses, 30d spend, joined-at |
| 3 | **Networks** | Networks table with denom, peg rate, members |
| 4 | **Businesses** | Businesses table with EC rate, employees, allocation, 30d spend |
| 5 | **Pledges** | Pledges table with target, raised, progress %, supporters |
| 6 | **Node** | Ephemeral testnet node: config, accounts, blocks, quorum certificates, live metrics |
| 7 | **Consensus** | Equality report (verifies `member_value == treasury / member_count`) + consensus test results |
| 8 | **Console** | Full-screen live Julia output + command catalog |

![Dashboard](1.png) ![Identity](2.png)
![Networks](3.png) ![Businesses](4.png)
![Pledges](5.png) ![Node](6.png)
![Consensus](7.png) ![Console](8.png)

---

## Commands

The command bar (`:`) accepts the full aequchain CLI. Type `:` then enter any command:

```
## Identity
login <id>                       Log in as a member
logout                           Log out
join <id> [deposit]              Add a new member
exit_member <id>                 Remove a member (rebalances)
withdraw <id> <amount> [purpose] Member withdrawal

## Networks
create_net <name> <denom> <rate> Create a network
join_net <member> <net>          Join a network
transfer_net <member> <from> <to> Move between networks

## Businesses
create_bus <name> <net> [ec]     Create a business
set_ec <bus> <rate>              Set contribution rate (0–0.05)
hire <bus> <member>              Hire into business
bus_withdraw <bus> <amount> [purpose]

## Pledges
create_pledge <name> <target> <net> [purpose]
support <pledge_id> <amount>

## Node
node_init [committee] [threshold] [seed]
node_reset
node_register <acct> <balance>
node_pay <from> <to> <amount>
node_status

## System
equality_check                  Verify member_value == treasury / member_count
consensus_test                  Run micro-committee consensus test
demo                            Replay canonical demo scenario
reset                           Reset to demo defaults
status                          High-level status summary
```

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `AEQUCHAIN_THEME` | `light` | `"light"` or `"dark"` — theme selection |
| `AEQUCHAIN_SIMULATE` | unset | Set to `1` to force simulation mode |
| `AEQUCHAIN_JULIA` | `julia` | Path to the Julia binary |
| `AEQUCHAIN_RPC` | `<project>/julia/rpc-server.jl` | Path to the RPC server script |
| `AEQUCHAIN_ALLOW_NO_TTY` | unset | Set to `1` to allow headless/CI runs |
| `AEQUCHAIN_NO_SPLASH` | unset | Set to `1` to skip the startup splash screen |

---

## Architecture

```
aequchain-tui/
├── bin/
│   ├── aequchain-tui.tsx         # Entry point — spawns Julia (piped stdio) + mounts React
│   ├── start-with-julia.sh       # Convenience launcher
│   └── scripts/
│       └── runtime-plugin-support.ts
├── julia/
│   └── rpc-server.jl             # JSON-RPC stdio bridge to aequchain.jl
├── src/
│   ├── App.tsx                   # Screen router + global keyboard handler
│   ├── state/store.tsx           # BridgeProvider React context
│   ├── lib/
│   │   ├── types.ts              # DTOs mirroring aequchain.jl structs
│   │   ├── julia-bridge.ts       # JSON-RPC client; captures Julia stdout/stderr
│   │   ├── simulator.ts          # Built-in TS fallback when Julia isn't available
│   │   ├── commands.ts           # Command catalog (mirrors aequchain.jl CLI)
│   │   └── theme.ts              # Palette definitions + formatters
│   ├── components/
│   │   ├── Header.tsx            # Brand + status badge (JULIA LIVE / SIMULATION)
│   │   ├── Footer.tsx            # 8 tab indicators + keybindings + command feedback
│   │   ├── Panel.tsx             # Boxed-panel primitive
│   │   ├── T.tsx                 # Text wrapper (fg + attributes)
│   │   ├── ActivityLog.tsx       # Scrollbox capturing all Julia output
│   │   ├── LoadingBar.tsx        # Indeterminate animated bar
│   │   ├── CommandBar.tsx        # `:` command input with history
│   │   └── Splash.tsx            # Startup splash screen
│   └── screens/
│       ├── Dashboard.tsx         # 6 stat panels + activity log
│       ├── Identity.tsx          # Members table
│       ├── Networks.tsx          # Networks table
│       ├── Businesses.tsx        # Businesses table
│       ├── Pledges.tsx           # Pledges table
│       ├── Node.tsx              # Node view + metrics
│       ├── Consensus.tsx         # Equality report + consensus test
│       └── Console.tsx           # Full output + command catalog
├── files/                        # aequchain.jl backend source (Julia)
├── scripts/
│   └── snapshot.tsx              # Static HTML renderer
├── package.json
├── tsconfig.json
└── .gitignore
```

### Backend modes

```
┌──────────────────────────────────────────────────────────┐
│  aequchain-tui (TypeScript/React + OpenTUI)              │
│                                                          │
│  ┌─ JuliaBridge ───────────────────────────────────┐     │
│  │                                                  │     │
│  │  ┌──────────────────┐    ┌──────────────────┐   │     │
│  │  │  Julia subprocess │    │  TypeScript      │   │     │
│  │  │  (piped stdio)    │◄──►│  Simulator       │   │     │
│  │  │  rpc-server.jl    │    │  AequchainSimu-  │   │     │
│  │  │  + aequchain.jl   │    │  lator class     │   │     │
│  │  └──────────────────┘    └──────────────────┘   │     │
│  │         Live backend         Fallback mode       │     │
│  └──────────────────────────────────────────────────┘     │
│                                                          │
│  ┌─ BridgeProvider (React Context) ─────────────────┐     │
│  │  8 Screens  ◄──  Snapshot polling (1.5s)        │     │
│  │  CommandBar ◄──  call() → bridge                 │     │
│  │  ActivityLog ◄──  events from bridge             │     │
│  └──────────────────────────────────────────────────┘     │
└──────────────────────────────────────────────────────────┘
```

---

## How the previous build's bugs were fixed

### 1. Terminal output bleeding through TUI

**Cause:** Julia's `stdio` was inherited by the parent terminal, so precompilation logs appeared behind/over the TUI.

**Fix:** Julia is spawned with `stdio: ['pipe','pipe','pipe']`. Every byte is captured by `JuliaBridge`, parsed, classified, and routed into the `ActivityLog` component. **Nothing escapes to the parent terminal.**

### 2. "aequchain.js not found – using built-in mock state"

**Cause:** The previous build looked for a nonexistent JavaScript file and silently fell back to mock data.

**Fix:** The TUI explicitly checks for Julia availability. If Julia isn't installed, it **clearly** falls back to the built-in TypeScript simulator. The header badge shows the current mode: 🟢 **JULIA LIVE**, 🟠 **SIMULATION**, 🔵 **STARTING** / **COMPILING**, 🔴 **ERROR**.

### 3. Keyboard navigation going to terminal behind TUI

**Cause:** Julia was reading from `process.stdin` (competing with the TUI for input).

**Fix:** Julia's stdin is piped (not inherited). The OpenTUI renderer's `useKeyboard` hook is the **sole consumer** of stdin. No race for input.

### 4. Mock "Downloading 73.6%" progress bar

**Cause:** A fake progress bar that didn't reflect actual Julia startup state.

**Fix:** The **LoadingDashboard** (shown while Julia is starting/compiling) shows:
- An indeterminate animated `LoadingBar` (aequchain-pink block bouncing on a track)
- The **actual** live Julia stdout/stderr streaming into the activity log — watch precompilation in real time

---

## Development

```bash
# Clone
git clone https://github.com/aequchain-dev/aequchain-tui.git
cd aequchain-tui
bun install

# Watch mode (auto-restart on changes)
bun run dev

# Type checking
bun run typecheck

# Static snapshots
bun run snapshot:all
```

### Project scripts

| Script | Purpose |
|--------|---------|
| `scripts/snapshot.tsx` | Renders current screen to static HTML (`SCREEN` env var) |
| `files/src/` | Julia backend source (referenced by `rpc-server.jl`) |

---

## Troubleshooting

### "command not found: bun"
Install Bun: `curl -fsSL https://bun.sh/install | bash`

### Julia not starting
- Ensure Julia ≥ 1.8 is installed: `julia --version`
- Set a custom path: `AEQUCHAIN_JULIA=/path/to/julia bun start`
- The TUI will auto-fallback to simulation mode

### Terminal shows garbage / escape codes
- Ensure your terminal supports ANSI escape codes (most modern terminals do)
- Try a different terminal emulator (Kitty, Alacritty, Windows Terminal, iTerm2)

### Windows-specific issues
- The shell wrapper (`bin/start-with-julia.sh`) requires WSL, Git Bash, or Cygwin
- Use `bun start` for native Windows (cmd/PowerShell)
- Dark mode may have different rendering: `bun run start:dark`

---

## License

MIT. See the [aequchain project](https://github.com/aequchain-dev/aequchain) for full attribution.

---

*Built with [OpenTUI](https://github.com/anomalyco/opentui), React, TypeScript, and Bun.*
