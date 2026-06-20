#!/usr/bin/env bash
# ============================================================================
# aequchain-tui :: bin/start-with-julia.sh
#
# Convenience launcher. Sets up the environment, verifies Julia is installed
# (or falls back to simulation mode), and starts the TUI.
#
# Usage:
#   ./bin/start-with-julia.sh            # auto-detect Julia
#   ./bin/start-with-julia.sh --sim      # force simulation mode
#   ./bin/start-with-julia.sh --julia /path/to/julia
#
# Environment:
#   AEQUCHAIN_JULIA     Path to julia binary (default: julia on PATH)
#   AEQUCHAIN_RPC       Path to rpc-server.jl (default: auto-detect)
#   AEQUCHAIN_SIMULATE  "1" forces simulation mode
# ============================================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

cd "${PROJECT_ROOT}"

# Color helpers for messages to the *parent* terminal (before TUI takes over).
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
DIM='\033[2m'
NC='\033[0m'

# --- Argument parsing -------------------------------------------------------
JULIA_BIN="${AEQUCHAIN_JULIA:-julia}"
FORCE_SIM=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --sim|--simulate)
      FORCE_SIM=1
      shift
      ;;
    --dark)
      export AEQUCHAIN_THEME=dark
      shift
      ;;
    --julia)
      JULIA_BIN="$2"
      shift 2
      ;;
    --julia=*)
      JULIA_BIN="${1#*=}"
      shift
      ;;
    -h|--help)
      echo "aequchain-tui launcher"
      echo ""
      echo "Usage: $0 [--sim] [--dark] [--julia PATH]"
      echo ""
      echo "Options:"
      echo "  --sim, --simulate   Force simulation mode (no Julia backend)"
      echo "  --dark              Use dark theme instead of default light"
      echo "  --julia PATH        Path to julia binary (default: julia on PATH)"
      echo ""
      echo "Environment:"
      echo "  AEQUCHAIN_THEME     'dark' or 'light' (default: light)"
      echo "  AEQUCHAIN_JULIA     Same as --julia"
      echo "  AEQUCHAIN_RPC       Path to rpc-server.jl"
      echo "  AEQUCHAIN_SIMULATE  '1' = same as --sim"
      exit 0
      ;;
    *)
      echo -e "${RED}Unknown argument: $1${NC}" >&2
      exit 1
      ;;
  esac
done

# --- TTY check --------------------------------------------------------------
if [[ ! -t 0 || ! -t 1 ]]; then
  echo -e "${RED}Error:${NC} aequchain-tui requires an interactive TTY." >&2
  echo -e "${DIM}Run from a real terminal (Konsole, xterm, tmux, etc.).${NC}" >&2
  echo -e "${DIM}For headless snapshot testing, use: AEQUCHAIN_SIMULATE=1 AEQUCHAIN_ALLOW_NO_TTY=1 bun run bin/aequchain-tui.tsx${NC}" >&2
  exit 1
fi

# --- Check Bun is installed -------------------------------------------------
if ! command -v bun &>/dev/null; then
  echo -e "${RED}Error:${NC} Bun is not installed."
  echo -e "${DIM}Install from https://bun.sh — e.g. curl -fsSL https://bun.sh/install | bash${NC}"
  exit 1
fi

# --- Install deps if missing ------------------------------------------------
if [[ ! -d "node_modules" ]]; then
  echo -e "${YELLOW}▸${NC} Installing dependencies (first run)…"
  bun install
fi

# --- Resolve Julia / simulation mode ----------------------------------------
if [[ "${FORCE_SIM}" == "1" || "${AEQUCHAIN_SIMULATE}" == "1" ]]; then
  echo -e "${YELLOW}▸${NC} Simulation mode requested — no Julia backend will be used."
  export AEQUCHAIN_SIMULATE=1
else
  if ! command -v "${JULIA_BIN}" &>/dev/null; then
    echo -e "${YELLOW}⚠${NC}  Julia not found on PATH (${JULIA_BIN})."
    echo -e "${DIM}   Falling back to simulation mode.${NC}"
    echo -e "${DIM}   Install Julia from https://julialang.org to use the real backend.${NC}"
    export AEQUCHAIN_SIMULATE=1
  else
    JULIA_VERSION="$("${JULIA_BIN}" --version 2>/dev/null | head -1)"
    echo -e "${GREEN}✓${NC} Julia found: ${JULIA_VERSION}"
    # Verify aequchain.jl is present at the repo root (one level above the TUI).
    AEQUCHAIN_JL_CANDIDATE="${PROJECT_ROOT}/aequchain.jl"
    if [[ ! -f "${AEQUCHAIN_JL_CANDIDATE}" ]]; then
      echo -e "${YELLOW}⚠${NC}  aequchain.jl not found at ${AEQUCHAIN_JL_CANDIDATE}"
      echo -e "${DIM}   The Julia RPC server will start but show empty state.${NC}"
      echo -e "${DIM}   Place aequchain.jl at the repo root, or fall back to --sim.${NC}"
    else
      echo -e "${GREEN}✓${NC} aequchain.jl found at ${AEQUCHAIN_JL_CANDIDATE}"
    fi

    # Auto-instantiate Julia dependencies (JSON3, SHA, etc.). Without this,
    # Julia will fail with "Package JSON3 not found in current path" —
    # which is the exact error reported in the previous screenshot.
    if [[ -f "${PROJECT_ROOT}/Project.toml" ]]; then
      echo -e "${YELLOW}▸${NC} Instantiating Julia project dependencies (first run may take a while)…"
      JULIA_LOAD_PATH="@:@v#.#:@stdlib" "${JULIA_BIN}" --project="${PROJECT_ROOT}" -e 'using Pkg; Pkg.instantiate()' 2>&1 | sed 's/^/    /' || {
        echo -e "${YELLOW}⚠${NC}  Pkg.instantiate() failed — TUI will fall back to simulation mode."
        echo -e "${DIM}   You can manually run: ${JULIA_BIN} --project=. -e 'using Pkg; Pkg.instantiate()'${NC}"
        export AEQUCHAIN_SIMULATE=1
      }
      echo -e "${GREEN}✓${NC} Julia project ready"
    else
      echo -e "${YELLOW}⚠${NC}  No Project.toml found at ${PROJECT_ROOT}"
      echo -e "${DIM}   Julia will use its global environment — JSON3 may not be installed.${NC}"
      echo -e "${DIM}   If Julia fails to start, the TUI will auto-fall-back to simulation mode.${NC}"
    fi
  fi
fi

# --- Export paths for the TUI entry point -----------------------------------
export AEQUCHAIN_JULIA="${JULIA_BIN}"
# rpc-server.jl lives in the TUI's julia/ directory by default.
if [[ -z "${AEQUCHAIN_RPC}" ]]; then
  export AEQUCHAIN_RPC="${PROJECT_ROOT}/julia/rpc-server.jl"
fi

# --- Launch -----------------------------------------------------------------
echo -e "${CYAN}◆${NC} Starting aequchain-tui…"
echo -e "${DIM}   Press q to quit, 1-8 to switch screens, : to issue a command.${NC}"
echo -e "${DIM}   Use --dark for dark theme.${NC}"
echo ""

exec bun run bin/aequchain-tui.tsx
