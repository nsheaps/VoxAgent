#!/usr/bin/env bash
# SessionStart hook (.claude/settings.json), adapted from nsheaps/cept.
# Makes a fresh (cloud) session able to run `mise run check`: installs mise if
# missing, installs the pinned tools from mise.toml, and installs dependencies
# from the lockfile. It never switches branches or pushes: all work goes through
# PRs (.claude/rules/pull-requests.md).
set -euo pipefail

cd "${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel)}"
log() { echo "[voxagent session-start] $*" >&2; }

if ! command -v mise >/dev/null 2>&1; then
  log "installing mise"
  curl -fsSL https://mise.run | sh
  export PATH="$HOME/.local/bin:$PATH"
fi

mise trust --yes mise.toml >/dev/null 2>&1 || true
log "installing tools from mise.toml"
if ! mise install --yes; then
  log "mise install failed (network restricted?); tools may be missing"
fi
eval "$(mise activate bash --shims)"

# Persist the mise shims for the agent's Bash tool calls.
if [ -n "${CLAUDE_ENV_FILE:-}" ]; then
  echo "export PATH=\"$HOME/.local/share/mise/shims:$HOME/.local/bin:\$PATH\"" >>"$CLAUDE_ENV_FILE"
fi

if command -v bun >/dev/null 2>&1; then
  log "installing dependencies (bun install --frozen-lockfile)"
  if ! bun install --frozen-lockfile; then
    log "bun install --frozen-lockfile failed; run it manually to see why"
  fi
else
  log "bun is not available; run 'mise install' manually"
fi
