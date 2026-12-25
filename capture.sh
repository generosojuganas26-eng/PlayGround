#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
: "${CAPTURE_URL:?CAPTURE_URL must be the exact public preview URL}"
: "${CAPTURE_DIR:?CAPTURE_DIR must be the evidence output directory}"
export CAPTURE_URL CAPTURE_DIR

/usr/bin/time -p mkdir -p "$CAPTURE_DIR"
/usr/bin/time -p node "$SCRIPT_DIR/capture.mjs"
