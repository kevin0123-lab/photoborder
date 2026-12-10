#!/usr/bin/env bash
set -euo pipefail

# 用法：./release/update-cask.sh [可选：自定义 .dmg 路径] [可选：GitHub 用户名]
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
CASK_FILE="$ROOT_DIR/release/Casks/photoborder.rb"

VERSION="$(python3 -c "import json; print(json.load(open('$ROOT_DIR/src-tauri/tauri.conf.json'))['version'])")"

if [[ -n "${1:-}" ]]; then
  DMG_PATH="$1"
else
  UNIVERSAL_DMG="$ROOT_DIR/src-tauri/target/universal-apple-darwin/release/bundle/dmg/PhotoBorder_${VERSION}_universal.dmg"
  ARM_DMG="$ROOT_DIR/src-tauri/target/release/bundle/dmg/PhotoBorder_${VERSION}_aarch64.dmg"
  if [[ -f "$UNIVERSAL_DMG" ]]; then
    DMG_PATH="$UNIVERSAL_DMG"
  elif [[ -f "$ARM_DMG" ]]; then
    DMG_PATH="$ARM_DMG"
  else
    echo "未找到打包好的 .dmg，请先运行 npm run tauri:build:universal 或 npm run tauri:build" >&2
    exit 1
  fi
fi

SHA256="$(shasum -a 256 "$DMG_PATH" | awk '{print $1}')"
DMG_FILENAME="$(basename "$DMG_PATH")"
GITHUB_USER="${2:-}"

python3 - "$CASK_FILE" "$VERSION" "$SHA256" "$DMG_FILENAME" "$GITHUB_USER" <<'PY'
import re, sys

cask_path, version, sha256, dmg_name, gh_user = sys.argv[1:6]
text = open(cask_path, encoding="utf-8").read()
text = re.sub(r'version "[^"]+"', f'version "{version}"', text, count=1)
text = re.sub(r'sha256 "[^"]+"', f'sha256 "{sha256}"', text, count=1)
text = re.sub(r'/PhotoBorder_#\{version\}_[^"]+\.dmg', f'/{dmg_name.replace(version, "#{version}")}', text, count=1)
if gh_user:
    text = text.replace("<YOUR_GITHUB_USER>", gh_user)
open(cask_path, "w", encoding="utf-8").write(text)
PY

echo "已更新 $CASK_FILE"
echo "  version: $VERSION"
echo "  file:    $DMG_FILENAME"
echo "  sha256:  $SHA256"
