#!/usr/bin/env bash
# Runs the OWASP ZAP full scan (crawler and active scan) against the held-out test split, as planned in Chapter 3.
# The active scan sends attack requests, so run it only against the local testbed, never a real site.
# Restart the testbed afterwards: the active scan may leave junk data in it.
# Start the testbed first in another terminal: npm run testbed -- --split=test
# Usage: bash scripts/zap-full-scan.sh            (all test apps)
#        bash scripts/zap-full-scan.sh jobs-v1    (one or more named apps)
set -euo pipefail

PORT="${TESTBED_PORT:-54321}"
OUT="$(pwd)/results/zap-full"
mkdir -p "$OUT"
chmod 777 "$OUT"

if [ ! -f results/testbed-apps.json ]; then
  echo "results/testbed-apps.json not found. Start the testbed first." >&2
  exit 1
fi

if [ "$#" -gt 0 ]; then
  APPS="$*"
else
  APPS=$(node -e "const a=require('./results/testbed-apps.json');console.log(a.filter(x=>x.split==='test').map(x=>x.appId).join(' '))")
fi

for APP in $APPS; do
  HOST="$APP.oluso.test"
  URL="http://$HOST:$PORT/"

  STATUS=$(curl -s -o /dev/null -w "%{http_code}" --resolve "$HOST:$PORT:127.0.0.1" "$URL" || echo "000")
  if [ "$STATUS" -lt 200 ] || [ "$STATUS" -ge 400 ]; then
    echo "Cannot reach $URL (HTTP $STATUS). Is the testbed running with --split=test?" >&2
    exit 1
  fi

  echo "ZAP full scan: $HOST"
  rm -f "$OUT/zap-$APP.json"
  set +e
  docker run --rm \
    --network host \
    --add-host "$HOST:127.0.0.1" \
    -v "$OUT:/zap/wrk:rw" \
    zaproxy/zap-stable zap-full-scan.py \
    -t "$URL" \
    -J "zap-$APP.json" \
    -I
  CODE=$?
  set -e

  if [ "$CODE" -gt 2 ]; then
    echo "ZAP failed on $HOST (exit code $CODE)." >&2
    exit 1
  fi

  if [ ! -s "$OUT/zap-$APP.json" ]; then
    echo "ZAP wrote no report for $HOST." >&2
    exit 1
  fi

  if ! node -e "const r=require('$OUT/zap-$APP.json');process.exit((r.site||[]).length>0?0:1)"; then
    echo "ZAP report for $HOST has no site data, so the scan did not reach the app." >&2
    exit 1
  fi
done

echo "Reports written to $OUT. Now run: npm run evaluate -- zap --full"
