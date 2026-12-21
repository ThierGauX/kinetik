#!/usr/bin/env bash
set -euo pipefail

# Kinetik V2 — Installation autonome en une seule ligne (macOS & Linux)
# Installe automatiquement Node.js 22 si absent, remet l'espace à zéro et compile la V2.
# Usage :
#   curl -fsSL https://raw.githubusercontent.com/ThierGauX/kinetik/main/scripts/install_v2.sh | bash

REPO_URL="${KINETIK_REPO_URL:-https://github.com/ThierGauX/kinetik.git}"
TARGET_DIR="${KINETIK_INSTALL_DIR:-$HOME/kinetik}"
BRANCH="${KINETIK_BRANCH:-main}"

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
    echo "-> Installation de Node.js 22 via nvm (sans sudo)..."
    curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
    # shellcheck disable=SC1090
    . "$NVM_DIR/nvm.sh"
    nvm install 22
    nvm use 22
    nvm alias default 22
  fi
fi

if ! command -v npm >/dev/null 2>&1 || [ "$(node_major)" -lt 20 ]; then
  echo "Erreur : impossible d'installer Node.js >= 20 automatiquement." >&2
  echo "Installe-le depuis https://nodejs.org (version LTS) puis relance cette commande." >&2
  exit 1
fi

echo "-> Node $(node -v) / npm $(npm -v) OK"

if ! command -v git >/dev/null 2>&1; then
  echo "Erreur : git est requis (sur macOS : xcode-select --install)." >&2
  exit 1
fi

# 3. Télécharge ou met à jour Kinetik V2
if [ -d "$TARGET_DIR/.git" ]; then
  echo "-> Mise à jour dans $TARGET_DIR ($BRANCH)..."
  git -C "$TARGET_DIR" fetch origin "$BRANCH"
  git -C "$TARGET_DIR" checkout "$BRANCH"
  git -C "$TARGET_DIR" reset --hard "origin/$BRANCH"
else
  echo "-> Clonage dans $TARGET_DIR ($BRANCH)..."
  rm -rf "$TARGET_DIR"
  git clone --branch "$BRANCH" --depth 1 "$REPO_URL" "$TARGET_DIR"
fi

# 4. Remise à zéro propre du workspace local pour un premier démarrage vierge
echo "-> Remise à zéro de l'espace local..."
rm -rf "$TARGET_DIR/workspace_docs"

echo "-> Installation des dépendances..."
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
PYTHONPATH=engine/python/src python3 -m kinetik_engine --host 0.0.0.0 --port 8765 &
ENGINE_PID=\$!
trap 'kill "\$ENGINE_PID" 2>/dev/null || true' EXIT
(sleep 2 && open "http://127.0.0.1:5173") &
npm run dev
EOF
  chmod +x "$LAUNCHER"
  echo "-> Lanceur créé sur le Bureau : $LAUNCHER"
fi

echo ""
echo "Kinetik V2.0 est prêt dans $TARGET_DIR !"
if [ "$(uname -s)" = "Darwin" ]; then
  echo "Double-clique sur « Lancer Kinetik V2.command » sur ton Bureau pour démarrer !"
else
  echo "Pour démarrer :"
  echo "  cd \"$TARGET_DIR\" && npm run dev:engine &"
  echo "  cd \"$TARGET_DIR\" && npm run dev"
fi
echo ""
echo "(Le stockage navigateur sera remis à zéro automatiquement au premier lancement.)"
