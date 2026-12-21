#!/usr/bin/env bash
set -euo pipefail

# Kinetik V2 — Installation autonome ZERO git (macOS & Linux)
# Télécharge l'archive GitHub avec curl + tar, installe Node.js 22 si absent,
# remet l'espace à zéro, compile la V2 et crée un lanceur sur le Bureau macOS.

ARCHIVE_URL="${KINETIK_ARCHIVE_URL:-https://github.com/ThierGauX/kinetik/archive/refs/heads/main.tar.gz}"
TARGET_DIR="${KINETIK_INSTALL_DIR:-$HOME/kinetik}"

echo "========================================"
echo "  Installation propre de Kinetik V2.0"
echo "========================================"

# 1. Ajoute les chemins standards de Node / Homebrew / Volta / fnm / nvm
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.volta/bin:$HOME/.fnm:$PATH"
export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
if [ -s "$NVM_DIR/nvm.sh" ]; then
  # shellcheck disable=SC1090
  . "$NVM_DIR/nvm.sh"
fi

node_major() {
  if command -v node >/dev/null 2>&1; then
    node -p "process.versions.node.split('.')[0]" 2>/dev/null || echo 0
  else
    echo 0
  fi
}

# 2. Installe automatiquement Node.js 22 si absent ou trop ancien (< 20)
if ! command -v npm >/dev/null 2>&1 || [ "$(node_major)" -lt 20 ]; then
  echo "-> Node.js >= 20 non détecté : installation automatique..."
  if command -v brew >/dev/null 2>&1; then
    echo "-> Installation via Homebrew..."
    brew install node@22 || brew install node
    if [ -d "/opt/homebrew/opt/node@22/bin" ]; then
      export PATH="/opt/homebrew/opt/node@22/bin:$PATH"
    elif [ -d "/usr/local/opt/node@22/bin" ]; then
      export PATH="/usr/local/opt/node@22/bin:$PATH"
    fi
  else
    echo "-> Installation de Node.js 22 via nvm (sans sudo ni git)..."
    mkdir -p "$NVM_DIR"
    TMP_NVM="$(mktemp -d)"
    curl -fsSL "https://github.com/nvm-sh/nvm/archive/refs/tags/v0.40.1.tar.gz" | tar -xz -C "$TMP_NVM"
    cp -R "$TMP_NVM"/nvm-0.40.1/. "$NVM_DIR/"
    rm -rf "$TMP_NVM"
    # shellcheck disable=SC1090
    . "$NVM_DIR/nvm.sh"
    nvm install 22
    nvm use 22
    nvm alias default 22
  fi
fi

if ! command -v npm >/dev/null 2>&1 || [ "$(node_major)" -lt 20 ]; then
  echo "Erreur : impossible d'installer Node.js >= 20 automatiquement." >&2
  echo "Installe Node.js LTS depuis https://nodejs.org puis relance cette commande." >&2
  exit 1
fi

echo "-> Node $(node -v) / npm $(npm -v) OK"

# 3. Télécharge Kinetik V2 sans git (curl + tar, préinstallés sur macOS/Linux)
echo "-> Téléchargement de Kinetik V2..."
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT
curl -fsSL "$ARCHIVE_URL" | tar -xz -C "$TMP_DIR"
EXTRACTED_DIR="$(find "$TMP_DIR" -mindepth 1 -maxdepth 1 -type d | head -n 1)"

if [ -z "$EXTRACTED_DIR" ] || [ ! -f "$EXTRACTED_DIR/package.json" ]; then
  echo "Erreur : archive Kinetik invalide." >&2
  exit 1
fi

echo "-> Remise à zéro et installation dans $TARGET_DIR..."
rm -rf "$TARGET_DIR"
mv "$EXTRACTED_DIR" "$TARGET_DIR"

# 4. Installation des dépendances & build
echo "-> Installation des dépendances npm..."
cd "$TARGET_DIR"
npm install

echo "-> Build de Kinetik V2..."
npm run build

# 5. Sur macOS, crée un lanceur double-clic sur le Bureau
if [ "$(uname -s)" = "Darwin" ]; then
  LAUNCHER="$HOME/Desktop/Lancer Kinetik V2.command"
  cat > "$LAUNCHER" <<EOF
#!/usr/bin/env bash
export PATH="/opt/homebrew/bin:/usr/local/bin:\$HOME/.volta/bin:\$PATH"
export NVM_DIR="\${NVM_DIR:-\$HOME/.nvm}"
[ -s "\$NVM_DIR/nvm.sh" ] && . "\$NVM_DIR/nvm.sh"
cd "$TARGET_DIR" || exit 1
if command -v python3 >/dev/null 2>&1; then
  PYTHONPATH=engine/python/src python3 -m kinetik_engine --host 0.0.0.0 --port 8765 &
  ENGINE_PID=\$!
  trap 'kill "\$ENGINE_PID" 2>/dev/null || true' EXIT
else
  echo "Note : python3 absent, mode P2P/sidecar local désactivé."
fi
(sleep 2 && open "http://127.0.0.1:5173") &
npm run dev
EOF
  chmod +x "$LAUNCHER"
  echo "-> Lanceur créé sur le Bureau : $LAUNCHER"
fi

echo ""
echo "Kinetik V2.0 est installé proprement dans $TARGET_DIR !"
if [ "$(uname -s)" = "Darwin" ]; then
  echo "Double-clique sur « Lancer Kinetik V2.command » sur ton Bureau pour démarrer !"
else
  echo "Pour démarrer :"
  echo "  cd \"$TARGET_DIR\" && npm run dev:engine &"
  echo "  cd \"$TARGET_DIR\" && npm run dev"
fi
echo ""
echo "(Le stockage navigateur sera remis à zéro automatiquement au premier lancement.)"
