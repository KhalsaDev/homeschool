#!/usr/bin/env bash
# Read her saved work from the live site with the read-only code, and print what papá's view shows.
#   HS_READER='the reader code' tools/records.sh            # this week, as papá sees it
#   HS_READER='...' tools/records.sh --json                 # the raw records
# The code is never written to disk and must never be committed. Ask Ramkrishan for it if you do not have it.
set -euo pipefail
: "${HS_READER:?Set HS_READER to the read-only code (ask Ramkrishan)}"
SITE="${HS_SITE:-https://homeschool.khalsa.dev}"
here="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp)"; trap 'rm -f "$tmp"' EXIT
python3 -c 'import json,os;print(json.dumps({"action":"list","code":os.environ["HS_READER"]}))' \
  | curl -sS --max-time 30 -X POST -H 'Content-Type: application/json' --data-binary @- "$SITE/api.php" > "$tmp"
if [ "${1:-}" = "--json" ]; then cat "$tmp"; echo; exit 0; fi
node "$here/tools/report.js" "$tmp"
