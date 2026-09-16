from __future__ import annotations
import sys,traceback
from PySide6.QtGui import QIcon
from PySide6.QtWidgets import QApplication,QMessageBox
from .database import migrate
from .paths import resource_path
from .services import Library
from .ui import MainWindow
def main():
 app=QApplication(sys.argv);app.setApplicationName("Paper Organizer");app.setOrganizationName("Paper Organizer");icon=resource_path("paper-organizer.icns")
 if icon.exists():app.setWindowIcon(QIcon(str(icon)))
 try:library=Library(migrate());window=MainWindow(library);window.show();return app.exec()
 except Exception as exc:QMessageBox.critical(None,"Paper Organizer could not start",f"{exc}\n\n{traceback.format_exc()}");return 1
if __name__=="__main__":raise SystemExit(main())
