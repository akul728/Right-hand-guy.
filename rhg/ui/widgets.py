"""Reusable widgets shared across screens.

These are intentionally small — keeping the look consistent without
reaching for a UI library.
"""
from __future__ import annotations

from PyQt6.QtCore import Qt
from PyQt6.QtGui import QFont
from PyQt6.QtWidgets import (
    QFrame,
    QHBoxLayout,
    QLabel,
    QSizePolicy,
    QVBoxLayout,
    QWidget,
)


def hline() -> QFrame:
    f = QFrame()
    f.setProperty("role", "divider")
    f.setFrameShape(QFrame.Shape.HLine)
    f.setFixedHeight(1)
    return f


def vline() -> QFrame:
    f = QFrame()
    f.setProperty("role", "divider")
    f.setFrameShape(QFrame.Shape.VLine)
    f.setFixedWidth(1)
    return f


class Card(QFrame):
    """A bordered surface that holds a section of content.

    Use the `body` attribute to add children. Padding is 14px by default.
    """

    def __init__(self, parent: QWidget | None = None, padding: int = 14) -> None:
        super().__init__(parent)
        self.setProperty("role", "card")
        lay = QVBoxLayout(self)
        lay.setContentsMargins(padding, padding, padding, padding)
        lay.setSpacing(10)
        self.body: QVBoxLayout = lay

    def add_layout(self, layout) -> None:
        self.body.addLayout(layout)

    def addWidget(self, w: QWidget) -> None:  # noqa: N802 (Qt naming)
        self.body.addWidget(w)


class HSection(QWidget):
    """A horizontal section: small label on the left, body on the right."""

    def __init__(self, label: str, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        lay = QHBoxLayout(self)
        lay.setContentsMargins(0, 0, 0, 0)
        lay.setSpacing(10)
        self._label = QLabel(label)
        self._label.setProperty("role", "muted")
        self._label.setMinimumWidth(140)
        self._label.setMaximumWidth(180)
        self._body = QHBoxLayout()
        self._body.setSpacing(8)
        self._body.setContentsMargins(0, 0, 0, 0)
        lay.addWidget(self._label, 0, Qt.AlignmentFlag.AlignTop)
        lay.addLayout(self._body, 1)

    def addWidget(self, w: QWidget) -> None:  # noqa: N802
        self._body.addWidget(w)

    def addLayout(self, l) -> None:
        self._body.addLayout(l)


def make_metric(label: str) -> tuple[QLabel, QLabel]:
    """Return (value_label, sub_label) for a big-number metric card."""
    val = QLabel("—")
    val.setProperty("role", "metric")
    val.setAlignment(Qt.AlignmentFlag.AlignLeft | Qt.AlignmentFlag.AlignVCenter)
    sub = QLabel(label)
    sub.setProperty("role", "metric-label")
    return val, sub


def fmt_bytes(n: float) -> str:
    units = ("B", "KiB", "MiB", "GiB", "TiB")
    i = 0
    n = float(n)
    while n >= 1024 and i < len(units) - 1:
        n /= 1024
        i += 1
    if i == 0:
        return f"{int(n)} {units[i]}"
    return f"{n:.1f} {units[i]}"


def fmt_rate(bps: float) -> str:
    return fmt_bytes(bps) + "/s"
