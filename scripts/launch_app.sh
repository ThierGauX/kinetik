#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST_DIR="$ROOT_DIR/apps/desktop/dist"
URL="http://127.0.0.1:17420/"

if [ "${1:-}" = "--reset" ]; then
  URL="http://127.0.0.1:17420/?reset=1"
fi

if [ ! -f "$DIST_DIR/index.html" ]; then
  cd "$ROOT_DIR"
  npm run build
fi

# Start Python sidecar if port 8765 is free
if ! python3 -c "import socket; s=socket.socket(); s.settimeout(0.3); s.connect(('127.0.0.1', 8765)); s.close()" 2>/dev/null; then
  PYTHONPATH="$ROOT_DIR/engine/python/src" nohup python3 -m kinetik_engine --host 127.0.0.1 --port 8765 >/tmp/kinetik-engine.log 2>&1 &
fi

# Start local static server if port 17420 is free
if ! python3 -c "import socket; s=socket.socket(); s.settimeout(0.3); s.connect(('127.0.0.1', 17420)); s.close()" 2>/dev/null; then
  nohup python3 -m http.server 17420 --bind 127.0.0.1 --directory "$DIST_DIR" >/tmp/kinetik-web.log 2>&1 &
  sleep 0.4
fi

# Open in app-window mode if a Chromium-based browser is installed, otherwise default browser
for browser in chromium google-chrome brave microsoft-edge; do
  if command -v "$browser" >/dev/null 2>&1; then
    exec "$browser" --app="$URL"
  fi
done

exec xdg-open "$URL"
