"""QApplication construction with sensible defaults for a desktop app."""
from __future__ import annotations

from PyQt6.QtCore import QCoreApplication, Qt
from PyQt6.QtGui import QFont
from PyQt6.QtWidgets import QApplication

from rhg.theme import apply_theme


def build_application() -> QApplication:
    QCoreApplication.setOrganizationName("RightHandGuy")
    QCoreApplication.setApplicationName("Right-Hand Guy")
    QCoreApplication.setApplicationVersion("0.1.0")

    # High-DPI is on by default in Qt6; this just keeps behaviour explicit.
    QApplication.setHighDpiScaleFactorRoundingPolicy(
        Qt.HighDpiScaleFactorRoundingPolicy.PassThrough
    )

    app = QApplication.instance() or QApplication([])

    # Use the system UI font where possible — that's what makes text look
    # like it belongs on the platform. We only nudge the family as a
    # fallback when the system font is the generic default.
    base_font = app.font()
    if base_font.family().lower() in ("", "ms shell dlg 2"):
        base_font = QFont("Inter")
    else:
        # Use the platform font but normalise its weight a touch.
        base_font.setWeight(QFont.Weight.Normal)
    base_font.setPointSize(max(10, base_font.pointSize()))
    app.setFont(base_font)

    apply_theme(app)
    return app
