#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
: "${OPENCODE_WEB_DIR:?OPENCODE_WEB_DIR must point to the worker metadata directory}"
PORT="${PORT:-3000}"

/usr/bin/time -p mkdir -p "$PROJECT_DIR/dist" "$OPENCODE_WEB_DIR"
/usr/bin/time -p cp -a "$PROJECT_DIR/public/." "$PROJECT_DIR/dist/"
PROJECT_DIR="$PROJECT_DIR" /usr/bin/time -p node -e 'const fs=require("node:fs"); const path=require("node:path"); fs.writeFileSync(path.join(process.env.OPENCODE_WEB_DIR,"deployment-output.json"), JSON.stringify({project:process.env.PROJECT_DIR,directory:path.resolve(process.env.PROJECT_DIR,"dist")}));'
/usr/bin/time -p env PROJECT_DIR="$PROJECT_DIR" PORT="$PORT" python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$PROJECT_DIR/dist"
