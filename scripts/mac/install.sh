#!/bin/bash
set -euo pipefail
curl -fL --retry 3 "https://github.com/ThierGauX/kinetik/releases/latest/download/Kinetik-Mac.dmg" -o "$HOME/Downloads/Kinetik-Mac.dmg"
open "$HOME/Downloads/Kinetik-Mac.dmg"
