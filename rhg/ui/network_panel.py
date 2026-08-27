"""Network intelligence panel.

Features:
- Local interface info (IP, gateway, DNS)
- Self port scan (always allowed)
- LAN subnet scan (opt-in, explicit confirmation)
- Recent scan results table
"""
from __future__ import annotations

import ipaddress
import socket
import threading
from datetime import datetime
from typing import Optional

from PyQt6.QtCore import Qt, QTimer, pyqtSlot
from PyQt6.QtWidgets import (
    QCheckBox,
    QHBoxLayout,
    QHeaderView,
    QLabel,
    QLineEdit,
    QMessageBox,
    QPushButton,
    QSpinBox,
    QSplitter,
    QTableWidget,
    QTableWidgetItem,
    QVBoxLayout,
    QWidget,
)

from rhg.net.scan import scan_host, scan_subnet
from rhg.ui.widgets import Card, HSection, hline


def _interfaces() -> list[tuple[str, str]]:
    """Best-effort: return [(iface, address)] without taking a hard dep on psutil."""
    out: list[tuple[str, str]] = []
    try:
        import psutil  # type: ignore
        for name, addrs in psutil.net_if_addrs().items():
            for a in addrs:
                if getattr(a, "family", None) == socket.AF_INET:
                    out.append((name, a.address))
        return out
    except Exception:
        pass
    # Fallback: hostname/IP only.
    try:
        host = socket.gethostbyname(socket.gethostname())
        return [("hostname", host)]
    except Exception:
        return []


def _local_subnet() -> str:
    """Guess a /24 from the first non-loopback IPv4 interface."""
    for _iface, addr in _interfaces():
        try:
            ip = ipaddress.ip_address(addr)
            if not ip.is_loopback:
                return f"{ip}/24"
        except ValueError:
            continue
    return "127.0.0.1/32"


class NetworkPanel(QWidget):
    def __init__(self, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        outer = QVBoxLayout(self)
        outer.setContentsMargins(20, 16, 20, 16)
        outer.setSpacing(14)

        title = QLabel("Network")
        title.setProperty("role", "h1")
        outer.addWidget(title)

        info_card = Card()
        info_card.addWidget(QLabel("Local interfaces"))
        info_card.addWidget(hline())
        ifaces = _interfaces()
        if not ifaces:
            info_card.addWidget(QLabel("No interfaces detected (install psutil for richer detail)."))
        else:
            for name, addr in ifaces:
                row = HSection(name)
                row.addWidget(QLabel(addr))
                info_card.addWidget(row)
        outer.addWidget(info_card)

        scan_card = Card()
        scan_card.addWidget(QLabel("Port scan"))
        scan_card.addWidget(hline())

        row1 = QHBoxLayout()
        row1.setSpacing(8)
        self.host_edit = QLineEdit("127.0.0.1")
        self.host_edit.setPlaceholderText("host or subnet (e.g. 192.168.1.0/24)")
        self.host_edit.setMinimumWidth(280)
        self.ports_edit = QLineEdit(",".join(str(p) for p in (22, 53, 80, 139, 443, 445, 3389, 8080)))
        self.ports_edit.setPlaceholderText("ports, comma separated")
        self.ports_edit.setMinimumWidth(260)
        self.allow_remote = QCheckBox("I have authorization to scan non-loopback targets")
        self.scan_btn = QPushButton("Scan")
        self.scan_btn.setProperty("accent", "true")
        self.scan_btn.clicked.connect(self._start_scan)
        self.cancel_btn = QPushButton("Cancel")
        self.cancel_btn.setEnabled(False)
        self.cancel_btn.clicked.connect(self._cancel_scan)
        row1.addWidget(QLabel("Target"))
        row1.addWidget(self.host_edit, 1)
        row1.addWidget(QLabel("Ports"))
        row1.addWidget(self.ports_edit, 1)
        scan_card.addLayout(row1)
        scan_card.addWidget(self.allow_remote)

        btn_row = QHBoxLayout()
        btn_row.addWidget(self.scan_btn)
        btn_row.addWidget(self.cancel_btn)
        btn_row.addStretch(1)
        self.scan_status = QLabel("Idle.")
        self.scan_status.setProperty("role", "muted")
        btn_row.addWidget(self.scan_status)
        scan_card.addLayout(btn_row)
        outer.addWidget(scan_card)

        # Results table fills the rest
        results_card = Card()
        results_card.addWidget(QLabel("Results"))
        results_card.addWidget(hline())
        self.results = QTableWidget(0, 4)
        self.results.setHorizontalHeaderLabels(["Host", "Port", "Open", "Banner / Error"])
        self.results.verticalHeader().setVisible(False)
        self.results.horizontalHeader().setSectionResizeMode(3, QHeaderView.ResizeMode.Stretch)
        self.results.setEditTriggers(QTableWidget.EditTrigger.NoEditTriggers)
        self.results.setSelectionBehavior(QTableWidget.SelectionBehavior.SelectRows)
        results_card.addWidget(self.results, 1)
        outer.addWidget(results_card, 1)

        self._cancel = threading.Event()
        self._worker: Optional[threading.Thread] = None

    def _start_scan(self) -> None:
        target = self.host_edit.text().strip()
        if not target:
            return
        # Build port list.
        try:
            ports = [int(p.strip()) for p in self.ports_edit.text().split(",") if p.strip()]
        except ValueError:
            QMessageBox.warning(self, "Bad ports", "Ports must be integers separated by commas.")
            return
        allow_remote = self.allow_remote.isChecked()

        # Decide whether this is a subnet scan.
        is_subnet = "/" in target
        if is_subnet and not allow_remote:
            QMessageBox.warning(
                self,
                "Subnet scan requires confirmation",
                "Subnet scans probe many hosts. Tick the authorisation box first.",
            )
            return
        if not is_subnet and not _is_loopback_or_private(target) and not allow_remote:
            QMessageBox.warning(
                self,
                "Remote scan refused",
                "Targets outside loopback/private ranges require explicit authorisation.",
            )
            return

        self._cancel.clear()
        self.results.setRowCount(0)
        self.scan_btn.setEnabled(False)
        self.cancel_btn.setEnabled(True)
        self.scan_status.setText("Scanning…")

        def worker():
            try:
                if is_subnet:
                    res = scan_subnet(
                        target,
                        ports=ports,
                        allow_remote=allow_remote,
                        cancel=self._cancel,
                    )
                    for host, results in res.items():
                        for r in results:
                            self._add_result_row(r)
                else:
                    results = scan_host(
                        target,
                        ports=ports,
                        allow_remote=allow_remote,
                        cancel=self._cancel,
                    )
                    for r in results:
                        self._add_result_row(r)
            except PermissionError as ex:
                self._set_status(f"Refused: {ex}")
            except Exception as ex:
                self._set_status(f"Failed: {ex}")
            finally:
                self._finish_scan()

        self._worker = threading.Thread(target=worker, daemon=True)
        self._worker.start()

    def _cancel_scan(self) -> None:
        self._cancel.set()
        self._set_status("Cancelling…")

    def _add_result_row(self, r) -> None:
        # This is called from a worker thread; marshal to the GUI thread.
        from PyQt6.QtCore import QMetaObject, Qt, Q_ARG
        QMetaObject.invokeMethod(
            self,
            "_append_result_row_slot",
            Qt.ConnectionType.QueuedConnection,
            Q_ARG("QString", r.host),
            Q_ARG("QString", str(r.port)),
            Q_ARG("QString", "open" if r.open else "closed"),
            Q_ARG("QString", (r.banner or r.error or "")),
        )

    # The following slot is invoked via QMetaObject.invokeMethod and must
    # match the signature in `_add_result_row`.

    @pyqtSlot(str, str, str, str)
    def _append_result_row_slot(self, host: str, port: str, state: str, info: str) -> None:
        row = self.results.rowCount()
        self.results.insertRow(row)
        self.results.setItem(row, 0, QTableWidgetItem(host))
        self.results.setItem(row, 1, QTableWidgetItem(port))
        self.results.setItem(row, 2, QTableWidgetItem(state))
        self.results.setItem(row, 3, QTableWidgetItem(info))
        if state == "open":
            self.results.item(row, 2).setForeground(Qt.GlobalColor.darkGreen)
        else:
            self.results.item(row, 2).setForeground(Qt.GlobalColor.gray)

    def _set_status(self, text: str) -> None:
        from PyQt6.QtCore import QMetaObject, Qt, Q_ARG
        QMetaObject.invokeMethod(
            self,
            "_set_status_slot",
            Qt.ConnectionType.QueuedConnection,
            Q_ARG("QString", text),
        )

    @pyqtSlot(str)
    def _set_status_slot(self, text: str) -> None:
        self.scan_status.setText(text)

    def _finish_scan(self) -> None:
        from PyQt6.QtCore import QMetaObject, Qt
        QMetaObject.invokeMethod(
            self,
            "_finish_slot",
            Qt.ConnectionType.QueuedConnection,
        )

    @pyqtSlot()
    def _finish_slot(self) -> None:
        self.scan_btn.setEnabled(True)
        self.cancel_btn.setEnabled(False)
        if self.scan_status.text() == "Scanning…":
            self.scan_status.setText(f"Done at {datetime.now().strftime('%H:%M:%S')}.")


def _is_loopback_or_private(target: str) -> bool:
    try:
        ip = ipaddress.ip_address(target)
        return ip.is_loopback or ip.is_private or ip.is_link_local
    except ValueError:
        # Hostname: treat as "remote" and require explicit consent.
        return False
