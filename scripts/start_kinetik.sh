#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "⚡ Démarrage de Kinetik Studio v1.0.0 (Hi Gauthier.)"
echo "🐍 Lancement du Sidecar Python + Radar LAN sur http://0.0.0.0:8765 ..."

PYTHONPATH="$ROOT_DIR/engine/python/src" python3 -m kinetik_engine --host 0.0.0.0 --port 8765 &
ENGINE_PID=$!

cleanup() {
  echo ""
  echo "🛑 Arrêt propre du Sidecar Python (PID $ENGINE_PID)..."
  kill "$ENGINE_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "✨ Lancement de l'interface Kinetik sur http://localhost:1420 ..."
npm run dev
