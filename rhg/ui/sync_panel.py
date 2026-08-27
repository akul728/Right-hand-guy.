"""LAN sync panel."""
from __future__ import annotations

from datetime import datetime, timezone

from PyQt6.QtCore import Qt, QTimer
from PyQt6.QtWidgets import (
    QHBoxLayout,
    QHeaderView,
    QLabel,
    QListWidget,
    QListWidgetItem,
    QMessageBox,
    QPlainTextEdit,
    QPushButton,
    QSplitter,
    QTreeWidget,
    QTreeWidgetItem,
    QVBoxLayout,
    QWidget,
)
from sqlalchemy import select

from rhg.crypto.envelope import device_fingerprint, short_id
from rhg.db import get_session
from rhg.db.models import PeerDevice, SyncLog, VaultItem
from rhg.net.discovery import DiscoveryService, DiscoveredPeer
from rhg.net.sync import SyncServer, sync_list, sync_push


class SyncPanel(QWidget):
    def __init__(self, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        outer = QVBoxLayout(self)
        outer.setContentsMargins(20, 16, 20, 16)
        outer.setSpacing(14)

        head = QHBoxLayout()
        title = QLabel("Sync")
        title.setProperty("role", "h1")
        head.addWidget(title)
        head.addStretch(1)
        self.device_chip = QLabel(f"this device: {short_id()}")
        self.device_chip.setProperty("chip", "off")
        head.addWidget(self.device_chip)
        outer.addLayout(head)

        toolbar = QHBoxLayout()
        toolbar.setSpacing(8)
        self.start_btn = QPushButton("Start listening")
        self.start_btn.setProperty("accent", "true")
        self.start_btn.clicked.connect(self._toggle_server)
        self.refresh_btn = QPushButton("Refresh peers")
        self.refresh_btn.clicked.connect(self._refresh)
        self.list_btn = QPushButton("List items on peer")
        self.list_btn.clicked.connect(self._list_on_selected)
        self.push_btn = QPushButton("Push selected")
        self.push_btn.clicked.connect(self._push_selected)
        for b in (self.start_btn, self.refresh_btn, self.list_btn, self.push_btn):
            toolbar.addWidget(b)
        toolbar.addStretch(1)
        outer.addLayout(toolbar)

        self.status_label = QLabel("Sync is idle. Start listening to accept incoming connections.")
        self.status_label.setProperty("role", "muted")
        outer.addWidget(self.status_label)

        split = QSplitter(Qt.Orientation.Horizontal)
        outer.addWidget(split, 1)

        # Left: peers + vault items
        left = QWidget()
        ll = QVBoxLayout(left)
        ll.setContentsMargins(0, 0, 0, 0)
        ll.setSpacing(10)
        ll.addWidget(QLabel("Discovered peers"))
        self.peer_list = QListWidget()
        self.peer_list.setAlternatingRowColors(True)
        ll.addWidget(self.peer_list, 1)
        ll.addWidget(QLabel("Vault items to push"))
        self.item_tree = QTreeWidget()
        self.item_tree.setColumnCount(2)
        self.item_tree.setHeaderLabels(["Name", "Size"])
        self.item_tree.setRootIsDecorated(False)
        self.item_tree.setUniformRowHeights(True)
        self.item_tree.setAlternatingRowColors(True)
        self.item_tree.setSelectionMode(QTreeWidget.SelectionMode.ExtendedSelection)
        ll.addWidget(self.item_tree, 1)
        split.addWidget(left)

        # Right: log
        right = QWidget()
        rl = QVBoxLayout(right)
        rl.setContentsMargins(0, 0, 0, 0)
        rl.setSpacing(8)
        rl.addWidget(QLabel("Sync log"))
        self.log = QPlainTextEdit()
        self.log.setReadOnly(True)
        self.log.setPlaceholderText("No sync activity yet.")
        rl.addWidget(self.log, 1)
        split.addWidget(right)
        split.setSizes([640, 320])

        # State
        self._server: SyncServer | None = None
        self._discovery = DiscoveryService()
        self._refresh_timer = QTimer(self)
        self._refresh_timer.setInterval(3000)
        self._refresh_timer.timeout.connect(self._refresh)
        self._load_items()

    def start(self) -> None:
        self._refresh()
        self._refresh_timer.start()

    def stop(self) -> None:
        self._refresh_timer.stop()
        try:
            self._discovery.stop()
        except Exception:
            pass
        if self._server is not None:
            self._server.stop()
            self._server = None

    # ---- server ----------------------------------------------------------

    def _toggle_server(self) -> None:
        if self._server is None:
            self._server = SyncServer()
            try:
                self._server.start()
            except Exception as ex:
                QMessageBox.critical(self, "Listen failed", str(ex))
                self._server = None
                return
            # Start mDNS advertising.
            try:
                self._discovery.start(
                    self._server.port,
                    current_display_name(),
                )
            except Exception as ex:
                self._append_log(f"mDNS start failed: {ex}")
            self.start_btn.setText("Stop listening")
            self.status_label.setText(
                f"Listening on port {self._server.port}. Other devices on this LAN "
                f"can discover you as {short_id()}."
            )
        else:
            self._server.stop()
            self._server = None
            try:
                self._discovery.stop()
            except Exception:
                pass
            self.start_btn.setText("Start listening")
            self.status_label.setText("Sync is idle. Start listening to accept incoming connections.")

    # ---- peer list -------------------------------------------------------

    def _refresh(self) -> None:
        peers = self._discovery.peers()
        self.peer_list.clear()
        if not peers:
            placeholder = QListWidgetItem("No peers discovered yet.")
            placeholder.setFlags(Qt.ItemFlag.NoItemFlags)
            self.peer_list.addItem(placeholder)
            return
        for p in sorted(peers, key=lambda x: x.peer_id):
            line = f"{p.name}  ·  {p.peer_id}  ·  {p.host or '?'}:{p.port}"
            it = QListWidgetItem(line)
            it.setData(Qt.ItemDataRole.UserRole, p)
            self.peer_list.addItem(it)
        # Mark peers in DB as last-seen.
        with get_session() as s:
            for p in peers:
                pd = s.scalar(select(PeerDevice).where(PeerDevice.peer_id == p.peer_id))
                if pd is None:
                    s.add(PeerDevice(
                        peer_id=p.peer_id,
                        display_name=p.name,
                        host=p.host or "",
                        trusted=True,
                        last_seen=datetime.now(timezone.utc),
                    ))
                else:
                    pd.last_seen = datetime.now(timezone.utc)
                    pd.display_name = p.name

    def _selected_peer(self) -> DiscoveredPeer | None:
        it = self.peer_list.currentItem()
        if it is None:
            return None
        p = it.data(Qt.ItemDataRole.UserRole)
        return p if isinstance(p, DiscoveredPeer) else None

    def _load_items(self) -> None:
        self.item_tree.clear()
        with get_session() as s:
            for it in s.scalars(select(VaultItem).order_by(VaultItem.display_name)).all():
                row = QTreeWidgetItem([it.display_name, _sz(it.size_bytes)])
                row.setData(0, Qt.ItemDataRole.UserRole, it.id)
                self.item_tree.addTopLevelItem(row)

    # ---- ops -------------------------------------------------------------

    def _list_on_selected(self) -> None:
        p = self._selected_peer()
        if p is None:
            QMessageBox.information(self, "No peer", "Select a discovered peer first.")
            return
        if not p.host:
            QMessageBox.warning(self, "No address", "Peer has no resolvable address yet.")
            return
        try:
            res = sync_list(p.host, p.port)
        except Exception as ex:
            QMessageBox.critical(self, "List failed", str(ex))
            return
        if not res.ok:
            self._append_log(f"list to {p.peer_id} failed: {res.detail}")
            return
        self._append_log(f"list {p.peer_id}: {len(res.items or [])} items")
        if res.items:
            preview = "\n".join(
                f"  - {it['rel_path']}  ({_sz(it.get('size', 0))})"
                for it in res.items[:20]
            )
            QMessageBox.information(self, f"Items on {p.peer_id}", preview or "(none)")

    def _push_selected(self) -> None:
        p = self._selected_peer()
        if p is None:
            QMessageBox.information(self, "No peer", "Select a discovered peer first.")
            return
        ids = [
            it.data(0, Qt.ItemDataRole.UserRole)
            for it in self.item_tree.selectedItems()
        ]
        if not ids:
            QMessageBox.information(self, "No item", "Select one or more vault items to push.")
            return
        ok_count = 0
        for item_id in ids:
            with get_session() as s:
                item = s.get(VaultItem, item_id)
                if item is None:
                    continue
                try:
                    res = sync_push(p.host, p.port, item)
                except Exception as ex:
                    self._append_log(f"push {item.rel_path} → {p.peer_id} failed: {ex}")
                    continue
                if res.ok:
                    ok_count += 1
                    self._append_log(f"push {item.rel_path} → {p.peer_id} ok ({_sz(item.size_bytes)})")
                else:
                    self._append_log(f"push {item.rel_path} → {p.peer_id} failed: {res.detail}")
        QMessageBox.information(self, "Push complete", f"{ok_count}/{len(ids)} pushed.")

    def _append_log(self, line: str) -> None:
        ts = datetime.now().strftime("%H:%M:%S")
        self.log.appendPlainText(f"[{ts}] {line}")


def _sz(n: int) -> str:
    from rhg.ui.widgets import fmt_bytes
    return fmt_bytes(int(n))


def current_display_name() -> str:
    from rhg.auth.session import current_session
    s = current_session()
    return s.display_name or s.username or "operator"
