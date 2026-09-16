#!/bin/zsh
set -euo pipefail

PROJECT_DIR="${0:A:h:h}"
PYTHON="$PROJECT_DIR/.venv-native/bin/python"
PYINSTALLER="$PROJECT_DIR/.venv-native/bin/pyinstaller"
if [[ ! -x "$PYTHON" || ! -x "$PYINSTALLER" ]]; then
  echo "Install requirements into .venv-native first (see python_app/README.md)." >&2
  exit 1
fi
if [[ "$(uname -m)" != "arm64" ]]; then
  echo "This release script must run natively on Apple Silicon." >&2
  exit 1
fi
cd "$PROJECT_DIR"
QT_QPA_PLATFORM=offscreen "$PYTHON" python_app/make_icon.py
iconutil -c icns python_app/build/PaperOrganizer.iconset -o python_app/build/paper-organizer.icns
QT_QPA_PLATFORM=offscreen PYTHONPATH=python_app "$PROJECT_DIR/.venv-native/bin/pytest" -q python_app/tests
"$PYINSTALLER" --noconfirm --clean --distpath dist --workpath python_app/build/pyinstaller "Paper Organizer.spec"
codesign --force --deep --sign - "dist/Paper Organizer.app"
mkdir -p release
ditto -c -k --sequesterRsrc --keepParent "dist/Paper Organizer.app" "release/Paper-Organizer-macOS-arm64.zip"
codesign --verify --deep --strict --verbose=2 "dist/Paper Organizer.app"
echo "Created dist/Paper Organizer.app"
echo "Created release/Paper-Organizer-macOS-arm64.zip"
