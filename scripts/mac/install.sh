#!/bin/bash
set -euo pipefail

APP_NAME="Kinetik.app"
ZIP_NAME="Kinetik-Mac.zip"
RELEASE_URL="https://github.com/ThierGauX/kinetik/releases/latest/download/${ZIP_NAME}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ -d "/Applications" ] && [ -w "/Applications" ]; then
  TARGET_DIR="/Applications"
else
  TARGET_DIR="$HOME/Applications"
  mkdir -p "$TARGET_DIR"
fi

TMP_DIR="$(mktemp -d)"
cleanup() { rm -rf "$TMP_DIR"; }
trap cleanup EXIT

SOURCE_APP=""
if [ -d "${SCRIPT_DIR}/${APP_NAME}" ]; then
  SOURCE_APP="${SCRIPT_DIR}/${APP_NAME}"
elif [ -f "${SCRIPT_DIR}/${ZIP_NAME}" ]; then
  ditto -xk "${SCRIPT_DIR}/${ZIP_NAME}" "$TMP_DIR"
  SOURCE_APP="${TMP_DIR}/${APP_NAME}"
elif [ -f "$HOME/Downloads/${ZIP_NAME}" ]; then
  ditto -xk "$HOME/Downloads/${ZIP_NAME}" "$TMP_DIR"
  SOURCE_APP="${TMP_DIR}/${APP_NAME}"
else
  echo "Téléchargement de Kinetik pour macOS..."
  curl -fsSL "$RELEASE_URL" -o "${TMP_DIR}/${ZIP_NAME}"
  ditto -xk "${TMP_DIR}/${ZIP_NAME}" "$TMP_DIR"
  SOURCE_APP="${TMP_DIR}/${APP_NAME}"
fi

if [ ! -d "$SOURCE_APP" ]; then
  echo "Erreur : ${APP_NAME} introuvable." >&2
  exit 1
fi

DEST_APP="${TARGET_DIR}/${APP_NAME}"
echo "Installation dans ${DEST_APP}..."
rm -rf "$DEST_APP"
ditto "$SOURCE_APP" "$DEST_APP"
xattr -dr com.apple.quarantine "$DEST_APP" 2>/dev/null || true

echo "Kinetik est installé. Ouverture en cours..."
open "$DEST_APP"
