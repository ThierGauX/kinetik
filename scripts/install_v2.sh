#!/usr/bin/env bash
set -euo pipefail

# Kinetik V2 — Installation en une seule ligne (Linux & macOS)
# Usage :
#   curl -fsSL https://raw.githubusercontent.com/ThierGauX/kinetik/main/scripts/install_v2.sh | bash

REPO_URL="${KINETIK_REPO_URL:-https://github.com/ThierGauX/kinetik.git}"
TARGET_DIR="${KINETIK_INSTALL_DIR:-$HOME/kinetik}"
BRANCH="${KINETIK_BRANCH:-main}"

echo "========================================"
echo "  Installation propre de Kinetik V2.0"
echo "========================================"

if ! command -v git >/dev/null 2>&1; then
  echo "Erreur : git est requis." >&2
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "Erreur : Node.js >= 20 et npm sont requis." >&2
  exit 1
fi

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

# Remise à zéro propre du workspace local pour un premier démarrage vierge
echo "-> Remise à zéro de l'espace local..."
rm -rf "$TARGET_DIR/workspace_docs"

echo "-> Installation des dépendances..."
cd "$TARGET_DIR"
npm install

echo "-> Build de Kinetik V2..."
npm run build

echo ""
echo "Kinetik V2.0 est prêt dans $TARGET_DIR !"
echo "Pour démarrer :"
echo "  cd \"$TARGET_DIR\" && npm run dev:engine &"
echo "  cd \"$TARGET_DIR\" && npm run dev"
echo ""
echo "(Le stockage navigateur sera remis à zéro automatiquement au premier lancement.)"
