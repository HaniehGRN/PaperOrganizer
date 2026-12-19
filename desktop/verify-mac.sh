#!/bin/bash
set -euo pipefail

if [[ $# -ne 2 || ! -f "$2" || ( "$1" != arm64 && "$1" != x86_64 ) ]]; then
  echo "Usage: bash desktop/verify-mac.sh arm64|x86_64 path/to/installer.dmg" >&2
  exit 1
fi
arch=$1
dmg=$2
hdiutil verify -quiet "$dmg"
mount_point=$(mktemp -d)
trap 'rmdir "$mount_point"' EXIT
hdiutil attach -readonly -nobrowse -mountpoint "$mount_point" "$dmg" >/dev/null
trap 'hdiutil detach -quiet "$mount_point" && rmdir "$mount_point"' EXIT

app="$mount_point/Paper Organizer.app"
codesign --verify --deep --strict --verbose=1 "$app"
signature=$(codesign -dv "$app" 2>&1)
grep -Fx 'Signature=adhoc' <<< "$signature"
grep -Fx 'Identifier=org.paperorganizer.desktop' <<< "$signature"

binary="$app/Contents/MacOS/Paper Organizer"
engine_dir="$app/Contents/Resources/app/node_modules/.prisma/client"
for executable in "$binary" "$engine_dir"/libquery_engine-darwin*.dylib.node; do
  actual=$(lipo -archs "$executable")
  if [[ "$actual" != "$arch" ]]; then
    echo "Expected $arch, found $actual in $executable" >&2
    exit 1
  fi
done
"$binary" --desktop-smoke | grep -F 'Paper Organizer desktop smoke passed.'
