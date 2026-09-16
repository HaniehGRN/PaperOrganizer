from pathlib import Path

from PySide6.QtCore import QRectF, QSize
from PySide6.QtGui import QGuiApplication, QImage, QPainter
from PySide6.QtSvg import QSvgRenderer


app = QGuiApplication([])
root = Path(__file__).parent
renderer = QSvgRenderer(str(root / "resources" / "paper-organizer.svg"))
iconset = root / "build" / "PaperOrganizer.iconset"
iconset.mkdir(parents=True, exist_ok=True)
for size in (16, 32, 128, 256, 512):
    for scale in (1, 2):
        pixels = size * scale
        image = QImage(QSize(pixels, pixels), QImage.Format_ARGB32)
        image.fill(0)
        painter = QPainter(image)
        renderer.render(painter, QRectF(0, 0, pixels, pixels))
        painter.end()
        suffix = "@2x" if scale == 2 else ""
        image.save(str(iconset / f"icon_{size}x{size}{suffix}.png"))
