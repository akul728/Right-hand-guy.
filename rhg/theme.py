"""Visual theme.

Design goals:
- Flat. No gradients, no shadows beyond a single 1px hairline.
- Typography: system font stack, normal weight body, semibold for headings,
  tabular numerals for numbers.
- Restrained accent: a single desaturated teal. Status colours are muted
  so the UI feels like a tool, not a marketing site.
- Borders are the primary structural element — they tell you where things
  end without any decorative noise.
"""
from __future__ import annotations

from PyQt6.QtGui import QPalette
from PyQt6.QtWidgets import QApplication

# ---- Palette ------------------------------------------------------------
# These are intentionally desaturated. If you find yourself wanting to
# brighten one of them, the answer is probably to use a stronger weight
# of text instead.
INK_900 = "#11161c"   # primary text
INK_700 = "#3a424c"   # secondary text
INK_500 = "#5a6470"   # tertiary text / hints
INK_300 = "#9aa3ad"   # disabled text
INK_100 = "#c9cfd6"   # subtle borders on hover
INK_050 = "#e6e9ed"   # default border
INK_025 = "#f1f3f5"   # subtle row stripe
PAPER   = "#ffffff"   # main background
SURFACE = "#fafbfc"   # card / panel background
SIDE    = "#f5f6f8"   # sidebar background
ACCENT  = "#1f6f7a"   # single accent — desaturated teal
ACCENT_HOVER = "#195f69"
ACCENT_PRESS = "#134c54"
DANGER  = "#a44545"   # muted red
SUCCESS = "#2f7a52"   # muted green
WARN    = "#8a6a1f"   # muted amber

# ---- QSS ----------------------------------------------------------------
# Notes on the stylesheet:
# - We use `border: 1px solid` everywhere; no `box-shadow` (PyQt's QSS
#   doesn't render it consistently across platforms anyway).
# - We set `font-feature-settings` to enable OpenType features where the
#   font supports them; falls back silently on fonts that don't.
# - Tabular figures (`tnum`) keep dashboard numbers from dancing.

QSS = f"""
/* ----- Base ----- */
* {{
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI",
                 "Helvetica Neue", Arial, "Noto Sans", sans-serif;
    font-feature-settings: "tnum" 1, "cv11" 1;
    color: {INK_900};
}}

QWidget {{
    background: {PAPER};
    font-size: 13px;
}}

QMainWindow,
QDialog {{
    background: {PAPER};
}}

/* ----- Typography helpers ----- */
QLabel[role="h1"] {{
    font-size: 18px;
    font-weight: 600;
    color: {INK_900};
    letter-spacing: -0.2px;
}}
QLabel[role="h2"] {{
    font-size: 14px;
    font-weight: 600;
    color: {INK_900};
    letter-spacing: -0.1px;
}}
QLabel[role="muted"] {{
    color: {INK_500};
    font-size: 12px;
}}
QLabel[role="mono"] {{
    font-family: "JetBrains Mono", "SF Mono", Menlo, Consolas, monospace;
    font-size: 12px;
    color: {INK_700};
}}
QLabel[role="metric"] {{
    font-size: 22px;
    font-weight: 600;
    color: {INK_900};
    font-feature-settings: "tnum" 1;
}}
QLabel[role="metric-label"] {{
    color: {INK_500};
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.6px;
}}

/* ----- Sidebar ----- */
QFrame#sidebar {{
    background: {SIDE};
    border-right: 1px solid {INK_050};
}}
QPushButton#navItem {{
    background: transparent;
    border: none;
    border-radius: 4px;
    padding: 8px 10px;
    text-align: left;
    color: {INK_700};
    font-size: 13px;
}}
QPushButton#navItem:hover {{
    background: {INK_025};
    color: {INK_900};
}}
QPushButton#navItem:checked {{
    background: {PAPER};
    color: {INK_900};
    font-weight: 600;
    border: 1px solid {INK_050};
    border-left: 2px solid {ACCENT};
    padding-left: 9px; /* compensate for the 2px left bar */
}}

/* ----- Panels / cards ----- */
QFrame[role="card"] {{
    background: {SURFACE};
    border: 1px solid {INK_050};
    border-radius: 6px;
}}
QFrame[role="divider"] {{
    background: {INK_050};
    max-height: 1px;
    min-height: 1px;
    border: none;
}}

/* ----- Toolbar / header ----- */
QFrame#headerBar {{
    background: {PAPER};
    border-bottom: 1px solid {INK_050};
    min-height: 44px;
    max-height: 44px;
}}
QLabel#headerTitle {{
    font-size: 14px;
    font-weight: 600;
    color: {INK_900};
}}
QLabel#headerStatus {{
    color: {INK_500};
    font-size: 12px;
}}

/* ----- Buttons ----- */
QPushButton {{
    background: {PAPER};
    color: {INK_900};
    border: 1px solid {INK_050};
    border-radius: 4px;
    padding: 6px 12px;
    min-height: 22px;
    font-size: 13px;
}}
QPushButton:hover {{
    background: {INK_025};
    border-color: {INK_100};
}}
QPushButton:pressed {{
    background: {INK_050};
}}
QPushButton:disabled {{
    color: {INK_300};
    background: {PAPER};
    border-color: {INK_050};
}}

QPushButton[accent="true"] {{
    background: {ACCENT};
    color: white;
    border: 1px solid {ACCENT};
}}
QPushButton[accent="true"]:hover {{
    background: {ACCENT_HOVER};
    border-color: {ACCENT_HOVER};
}}
QPushButton[accent="true"]:pressed {{
    background: {ACCENT_PRESS};
    border-color: {ACCENT_PRESS};
}}

QPushButton[danger="true"] {{
    color: {DANGER};
    border-color: #d8c0c0;
}}
QPushButton[danger="true"]:hover {{
    background: #f4ecec;
    border-color: {DANGER};
}}

/* ----- Inputs ----- */
QLineEdit,
QTextEdit,
QPlainTextEdit,
QSpinBox,
QComboBox {{
    background: {PAPER};
    border: 1px solid {INK_050};
    border-radius: 4px;
    padding: 5px 8px;
    selection-background-color: {ACCENT};
    selection-color: white;
    color: {INK_900};
}}
QLineEdit:focus,
QTextEdit:focus,
QPlainTextEdit:focus,
QSpinBox:focus,
QComboBox:focus {{
    border-color: {ACCENT};
}}
QLineEdit:disabled,
QTextEdit:disabled {{
    color: {INK_300};
    background: {INK_025};
}}

/* ----- List / tree / table ----- */
QListWidget,
QTreeView,
QTreeWidget,
QTableView,
QTableWidget {{
    background: {PAPER};
    border: 1px solid {INK_050};
    border-radius: 4px;
    gridline-color: {INK_050};
    alternate-background-color: {INK_025};
}}
QHeaderView::section {{
    background: {SURFACE};
    border: none;
    border-right: 1px solid {INK_050};
    border-bottom: 1px solid {INK_050};
    padding: 6px 8px;
    color: {INK_500};
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.6px;
    font-weight: 600;
}}
QTableView::item,
QTreeView::item,
QListWidget::item {{
    padding: 6px;
}}
QTableView::item:selected,
QTreeView::item:selected,
QListWidget::item:selected {{
    background: #eaf3f4;
    color: {INK_900};
}}

/* ----- Status / chips ----- */
QLabel[chip="ok"]    {{ color: {SUCCESS}; background: #e9f1ec; border: 1px solid #cfe0d6; border-radius: 3px; padding: 1px 6px; font-size: 11px; }}
QLabel[chip="warn"]  {{ color: {WARN};   background: #f3ecdc; border: 1px solid #e1d3b0; border-radius: 3px; padding: 1px 6px; font-size: 11px; }}
QLabel[chip="err"]   {{ color: {DANGER}; background: #f1e3e3; border: 1px solid #e0c3c3; border-radius: 3px; padding: 1px 6px; font-size: 11px; }}
QLabel[chip="off"]   {{ color: {INK_500}; background: {INK_025}; border: 1px solid {INK_050}; border-radius: 3px; padding: 1px 6px; font-size: 11px; }}

/* ----- Scrollbar ----- */
QScrollBar:vertical {{
    background: transparent;
    width: 10px;
    margin: 0;
}}
QScrollBar::handle:vertical {{
    background: {INK_100};
    border-radius: 4px;
    min-height: 30px;
}}
QScrollBar::handle:vertical:hover {{
    background: {INK_300};
}}
QScrollBar::add-line:vertical,
QScrollBar::sub-line:vertical {{
    height: 0;
}}

QScrollBar:horizontal {{
    background: transparent;
    height: 10px;
    margin: 0;
}}
QScrollBar::handle:horizontal {{
    background: {INK_100};
    border-radius: 4px;
    min-width: 30px;
}}
QScrollBar::handle:horizontal:hover {{
    background: {INK_300};
}}
QScrollBar::add-line:horizontal,
QScrollBar::sub-line:horizontal {{
    width: 0;
}}

/* ----- Progress ----- */
QProgressBar {{
    background: {INK_025};
    border: none;
    border-radius: 3px;
    text-align: center;
    height: 6px;
    color: transparent;
}}
QProgressBar::chunk {{
    background: {ACCENT};
    border-radius: 3px;
}}

/* ----- Tooltips ----- */
QToolTip {{
    background: {INK_900};
    color: white;
    border: none;
    padding: 4px 8px;
    font-size: 12px;
}}

/* ----- Menu ----- */
QMenu {{
    background: {PAPER};
    border: 1px solid {INK_050};
    padding: 4px;
}}
QMenu::item {{
    padding: 5px 16px;
    border-radius: 3px;
}}
QMenu::item:selected {{
    background: {INK_025};
    color: {INK_900};
}}
QMenu::separator {{
    height: 1px;
    background: {INK_050};
    margin: 4px 6px;
}}
"""


def apply_theme(app: QApplication) -> None:
    app.setStyleSheet(QSS)
    # The QPalette handles things QSS can't reach (e.g. tooltips on some
    # platforms). Keep it minimal and aligned with the QSS values.
    pal = app.palette()
    pal.setColor(QPalette.ColorRole.Window, 0xFFFFFF)
    pal.setColor(QPalette.ColorRole.WindowText, 0x11161C)
    pal.setColor(QPalette.ColorRole.Base, 0xFFFFFF)
    pal.setColor(QPalette.ColorRole.AlternateBase, 0xF1F3F5)
    pal.setColor(QPalette.ColorRole.Text, 0x11161C)
    pal.setColor(QPalette.ColorRole.Button, 0xFFFFFF)
    pal.setColor(QPalette.ColorRole.ButtonText, 0x11161C)
    pal.setColor(QPalette.ColorRole.Highlight, 0x1F6F7A)
    pal.setColor(QPalette.ColorRole.HighlightedText, 0xFFFFFF)
    pal.setColor(QPalette.ColorRole.PlaceholderText, 0x5A6470)
    app.setPalette(pal)
