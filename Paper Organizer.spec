from pathlib import Path

root = Path(SPECPATH)
app_root = root / "python_app"
a = Analysis(
    [str(app_root / "run_desktop.py")], pathex=[str(app_root)], binaries=[],
    datas=[(str(app_root / "alembic.ini"), "."), (str(app_root / "alembic"), "alembic"),
           (str(app_root / "build" / "paper-organizer.icns"), ".")],
    hiddenimports=["sqlalchemy.dialects.sqlite", "alembic", "bleach"],
    excludes=["tkinter", "PySide6.QtWebEngineCore", "PySide6.QtWebEngineWidgets"], noarchive=False,
)
pyz = PYZ(a.pure)
exe = EXE(pyz, a.scripts, [], exclude_binaries=True, name="Paper Organizer", debug=False,
          bootloader_ignore_signals=False, strip=False, upx=False, console=False,
          target_arch="arm64", codesign_identity="-", entitlements_file=None)
coll = COLLECT(exe, a.binaries, a.datas, strip=False, upx=False, name="Paper Organizer")
app = BUNDLE(coll, name="Paper Organizer.app", icon=str(app_root / "build" / "paper-organizer.icns"),
             bundle_identifier="com.paperorganizer.desktop", version="1.0.0", target_arch="arm64",
             codesign_identity="-", info_plist={"NSHighResolutionCapable": True, "LSMinimumSystemVersion": "13.0"})
