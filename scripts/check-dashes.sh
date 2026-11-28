#!/usr/bin/env bash
# Fails if any en dash (U+2013) or em dash (U+2014) appears in the repo.
# Usage: scripts/check-dashes.sh            - scan tracked and untracked files
#        scripts/check-dashes.sh --stdin    - scan text from stdin (commit message, PR body)
# AGENTS.md is generated and re-added by `next dev` (third-party text), so it is excluded.
set -euo pipefail

PATTERN=$'\xe2\x80\x93|\xe2\x80\x94'

if [[ "${1:-}" == "--stdin" ]]; then
  if grep -nE "$PATTERN" -; then
    echo "check-dashes: en/em dash found in input - use a plain hyphen '-'" >&2
    exit 1
  fi
  echo "check-dashes: ok (stdin)"
  exit 0
fi

cd "$(dirname "$0")/.."
FILES=$(git ls-files --cached --others --exclude-standard \
  | grep -vE '^(node_modules/|\.next/|docs/assignment/|AGENTS\.md$)' \
  | grep -vE '\.(png|jpe?g|webp|ico|gif|woff2?|xlsx|docx|pdf)$' || true)

if [[ -z "$FILES" ]]; then
  echo "check-dashes: no files"
  exit 0
fi

if echo "$FILES" | tr '\n' '\0' | xargs -0 grep -nE "$PATTERN" 2>/dev/null; then
  echo "check-dashes: en/em dash found - use a plain hyphen '-'" >&2
  exit 1
fi
echo "check-dashes: ok"
