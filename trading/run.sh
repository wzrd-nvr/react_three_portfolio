#!/usr/bin/env bash
# Cron entrypoint for one trading run. See docs/phases/step-08 for the flow.
set -euo pipefail
cd "$(dirname "$0")"

export RUN_ID="$(date -u +%Y%m%dT%H%M%SZ)-$RANDOM"
export MODEL="${MODEL:-sonnet}"
MAX_TURNS="${MAX_TURNS:-15}"
export MAX_BUDGET_USD="${MAX_BUDGET_USD:-0.50}"

# Python alerts cover expected failures. This covers the script dying before Python can.
alert() {
  if [ -n "${NTFY_TOPIC:-}" ]; then
    curl -fsS -m 10 -H "Title: Trading run error" -d "Run $RUN_ID: $1" "https://ntfy.sh/$NTFY_TOPIC" >/dev/null || true
  fi
}

if [ -f .env ]; then
  set -a
  . ./.env
  set +a
fi
# The VM sets TRADING_SECRETS=gcloud in its crontab; local runs use the signed-in session.
if [ "${TRADING_SECRETS:-}" = gcloud ]; then
  if [ -z "${CLAUDE_CODE_OAUTH_TOKEN:-}" ]; then
    CLAUDE_CODE_OAUTH_TOKEN="$(gcloud secrets versions access latest --secret=claude-auth)"
    export CLAUDE_CODE_OAUTH_TOKEN
  fi
  if [ -z "${NTFY_TOPIC:-}" ]; then
    NTFY_TOPIC="$(gcloud secrets versions access latest --secret=ntfy-topic)"
    export NTFY_TOPIC
  fi
fi

mkdir -p .state
preflight=0
.venv/bin/python -m lib.preflight || preflight=$?
if [ "$preflight" -eq 3 ]; then
  exit 0
elif [ "$preflight" -ne 0 ]; then
  alert "preflight exited with $preflight"
  exit "$preflight"
fi

# CLAUDE.md in this folder is not loaded when the repo root is the project, so the
# procedure and the strategy go into the system prompt explicitly.
cat procedure.md strategy.md > ".state/$RUN_ID.prompt.md"
limit=()
if command -v timeout >/dev/null 2>&1; then
  limit=(timeout 600)
fi
${limit[@]+"${limit[@]}"} claude -p "Execute the trading run procedure in your system prompt." \
  --model "$MODEL" --max-turns "$MAX_TURNS" --max-budget-usd "$MAX_BUDGET_USD" \
  --permission-mode dontAsk --permission-prompts none \
  --append-system-prompt-file ".state/$RUN_ID.prompt.md" \
  --json-schema "$(cat result.schema.json)" \
  --output-format json < /dev/null > ".state/$RUN_ID.json" || true
.venv/bin/python -m lib.postflight ".state/$RUN_ID.json" || {
  code=$?
  alert "postflight exited with $code"
  exit "$code"
}
