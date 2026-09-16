# Paper Organizer — native macOS edition

Paper Organizer is an offline-first native desktop application built with
Python, PySide6, SQLAlchemy, Alembic, and SQLite. It does not run a web server,
embed a browser, or require Node.js.

## Development

Python 3.11–3.12 is supported. From the repository root:

```bash
python3 -m venv .venv-native
.venv-native/bin/pip install -r python_app/requirements.txt -r python_app/requirements-dev.txt
PYTHONPATH=python_app .venv-native/bin/python -m paperorganizer.main
```

Data lives in `~/Library/Application Support/Paper Organizer/`. Set
`PAPER_ORGANIZER_DATA_DIR` to use a different location during development.

## Tests and quality checks

```bash
cd python_app
QT_QPA_PLATFORM=offscreen PYTHONPATH=. ../.venv-native/bin/pytest -q
../.venv-native/bin/python -m compileall -q paperorganizer tests
../.venv-native/bin/ruff check .
PYTHONPATH=. ../.venv-native/bin/mypy paperorganizer
```

## Build the Apple Silicon application

On an Apple Silicon Mac with Xcode command-line tools installed:

```bash
./scripts/build-macos-python-app.sh
```

Outputs are `dist/Paper Organizer.app` and
`release/Paper-Organizer-macOS-arm64.zip`. Python, Qt, and all runtime
dependencies are embedded. The local build is ad-hoc signed; public distribution
requires an Apple Developer ID and notarization.

## Mind-map JSON format

The importer accepts this canonical form and compatible React Flow objects:

```json
{
  "version": 1,
  "nodes": [{
    "id": "node-1", "title": "Main idea", "node_type": "KEY IDEA",
    "content": "<p>Optional rich text</p>", "x": 100, "y": 80,
    "style_variant": "ROOT", "color_token": "muted-blue",
    "width": null, "height": null
  }],
  "edges": [{
    "id": "edge-1", "source_id": "node-1", "target_id": "node-2",
    "edge_type": "SMOOTHSTEP"
  }]
}
```

Allowed colors are `default`, `white`, `gray`, `slate`, `charcoal`,
`muted-blue`, `muted-green`, `muted-amber`, and `muted-rose`.
Article export wraps metadata, comments, custom fields, and the map under
`{ "schemaVersion": 2, "article": { ... } }`. Import previews changes and asks
for confirmation before replacing the current paper.
