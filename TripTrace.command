#!/bin/zsh
set -eu
cd -- "${0:A:h}"
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
if ! command -v node >/dev/null; then
  echo '请先安装 Node.js 18 或更高版本。'
  read -k 1
  exit 1
fi
exec node dev.mjs --open
