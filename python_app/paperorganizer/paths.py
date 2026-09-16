from __future__ import annotations
import os, sys
from pathlib import Path

APP_NAME="Paper Organizer"
def data_dir()->Path:
    override=os.getenv("PAPER_ORGANIZER_DATA_DIR")
    root=Path(override).expanduser() if override else Path.home()/"Library"/"Application Support"/APP_NAME
    for name in ("attachments","logs","backups"): (root/name).mkdir(parents=True,exist_ok=True)
    return root
def database_path()->Path:return data_dir()/"paper-organizer.db"
def resource_path(name:str)->Path:
    base=Path(getattr(sys,"_MEIPASS",Path(__file__).resolve().parents[1]))
    return base/name
