"""Main window: sidebar navigation + stacked content area."""
from __future__ import annotations

from PyQt6.QtCore import Qt
from PyQt6.QtGui import QAction, QKeySequence
from PyQt6.QtWidgets import (
    QButtonGroup,
    QFrame,
    QHBoxLayout,
    QLabel,
    QMainWindow,
    QMessageBox,
    QPushButton,
    QStackedWidget,
    QVBoxLayout,
    QWidget,
)

from rhg.auth.session import current_session
from rhg.crypto.envelope import short_id
from rhg.ui.dashboard import DashboardView
from rhg.ui.login import LoginDialog
from rhg.ui.network_panel import NetworkPanel
from rhg.ui.sync_panel import SyncPanel
from rhg.ui.vault import VaultView


class MainWindow(QMainWindow):
    def __init__(self) -> None:
        super().__init__()
        self.setWindowTitle("Right-Hand Guy")
        self.resize(1180, 760)
        self.setMinimumSize(960, 600)

        # Login first.
        login = LoginDialog(self)
        if login.exec() != LoginDialog.DialogCode.Accepted:
            raise SystemExit(0)

        # Root layout: sidebar + content
        root = QWidget()
        self.setCentralWidget(root)
        root_lay = QHBoxLayout(root)
        root_lay.setContentsMargins(0, 0, 0, 0)
        root_lay.setSpacing(0)

        self.sidebar = self._build_sidebar()
        root_lay.addWidget(self.sidebar)

        # Right side: header + stacked content
        right = QWidget()
        rl = QVBoxLayout(right)
        rl.setContentsMargins(0, 0, 0, 0)
        rl.setSpacing(0)
        root_lay.addWidget(right, 1)

        rl.addWidget(self._build_header())

        self.stack = QStackedWidget()
        self.stack.setContentsMargins(0, 0, 0, 0)
        rl.addWidget(self.stack, 1)

        # Pages
        self.dashboard = DashboardView()
        self.vault = VaultView()
        self.sync = SyncPanel()
        self.network = NetworkPanel()

        for p in (self.dashboard, self.vault, self.sync, self.network):
            self.stack.addWidget(p)

        # Start things that should run continuously
        self.dashboard.start()
        self.sync.start()

        # Default to dashboard
        self._select("dashboard")

        # Menu actions
        self._build_menu()

    # ---- layout ----------------------------------------------------------

    def _build_sidebar(self) -> QWidget:
        side = QFrame()
        side.setObjectName("sidebar")
        side.setFixedWidth(196)
        v = QVBoxLayout(side)
        v.setContentsMargins(12, 14, 12, 14)
        v.setSpacing(4)

        brand = QLabel("Right-Hand Guy")
        brand.setProperty("role", "h1")
        v.addWidget(brand)
        sub = QLabel("v0.1  ·  sensitive data ops")
        sub.setProperty("role", "muted")
        v.addWidget(sub)
        v.addSpacing(10)

        self._nav_group = QButtonGroup(self)
        self._nav_group.setExclusive(True)
        nav_items = [
            ("dashboard", "Dashboard"),
            ("vault", "Vault"),
            ("sync", "Sync"),
            ("network", "Network"),
        ]
        for key, label in nav_items:
            b = QPushButton(label)
            b.setObjectName("navItem")
            b.setCheckable(True)
            b.setProperty("class", "nav")
            b.setCursor(Qt.CursorShape.PointingHandCursor)
            b.clicked.connect(lambda _=False, k=key: self._select(k))
            self._nav_group.addButton(b)
            v.addWidget(b)
        v.addStretch(1)

        # Footer: signed-in user, lock button
        sess = current_session()
        user_lbl = QLabel(f"Signed in as\n{sess.display_name or sess.username}")
        user_lbl.setProperty("role", "muted")
        v.addWidget(user_lbl)
        dev_lbl = QLabel(f"device: {short_id()}")
        dev_lbl.setProperty("role", "mono")
        v.addWidget(dev_lbl)
        lock = QPushButton("Lock")
        lock.clicked.connect(self._lock)
        v.addWidget(lock)
        return side

    def _build_header(self) -> QWidget:
        bar = QFrame()
        bar.setObjectName("headerBar")
        h = QHBoxLayout(bar)
        h.setContentsMargins(20, 0, 20, 0)
        h.setSpacing(8)
        self._header_title = QLabel("Dashboard")
        self._header_title.setObjectName("headerTitle")
        h.addWidget(self._header_title)
        h.addStretch(1)
        self._header_status = QLabel("Vault unlocked.")
        self._header_status.setObjectName("headerStatus")
        h.addWidget(self._header_status)
        return bar

    def _build_menu(self) -> None:
        m = self.menuBar()
        file_menu = m.addMenu("&File")
        lock_act = QAction("&Lock vault", self)
        lock_act.setShortcut(QKeySequence("Ctrl+L"))
        lock_act.triggered.connect(self._lock)
        file_menu.addAction(lock_act)
        quit_act = QAction("&Quit", self)
        quit_act.setShortcut(QKeySequence.StandardKey.Quit)
        quit_act.triggered.connect(self.close)
        file_menu.addAction(quit_act)
        view = m.addMenu("&View")
        for key, label in [("dashboard", "Dashboard"), ("vault", "Vault"), ("sync", "Sync"), ("network", "Network")]:
            a = QAction(label, self)
            a.triggered.connect(lambda _=False, k=key: self._select(k))
            view.addAction(a)

    # ---- nav -------------------------------------------------------------

    def _select(self, key: str) -> None:
        idx_map = {
            "dashboard": 0,
            "vault": 1,
            "sync": 2,
            "network": 3,
        }
        labels = {
            "dashboard": "Dashboard",
            "vault": "Vault",
            "sync": "Sync",
            "network": "Network",
        }
        i = idx_map.get(key, 0)
        self.stack.setCurrentIndex(i)
        self._header_title.setText(labels.get(key, ""))
        # Keep sidebar button state in sync
        for b in self._nav_group.buttons():
            txt = b.text().lower()
            b.setChecked(txt.startswith(key[:3]))

    # ---- lock ------------------------------------------------------------

    def _lock(self) -> None:
        try:
            self.sync.stop()
        except Exception:
            pass
        try:
            self.dashboard.stop()
        except Exception:
            pass
        from rhg.auth.session import lock_session
        lock_session()
        # Re-prompt for password.
        dlg = LoginDialog(self)
        if dlg.exec() != LoginDialog.DialogCode.Accepted:
            self.close()
            return
        try:
            self.dashboard.start()
            self.sync.start()
        except Exception:
            pass
        self._select("dashboard")

    def closeEvent(self, ev) -> None:
        try:
            self.sync.stop()
        except Exception:
            pass
        try:
            self.dashboard.stop()
        except Exception:
            pass
        from rhg.auth.session import lock_session
        lock_session()
        super().closeEvent(ev)
