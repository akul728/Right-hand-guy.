"""Encrypted vault view.

Operations:
- Add a file (encrypts with the session master key)
- Export (decrypt to a user-chosen location)
- Delete (remove encrypted blob + DB row)
- Add a text note (encrypted in-band as a file under the vault)
"""
from __future__ import annotations

import os
import shutil
from pathlib import Path

from PyQt6.QtCore import Qt, QSize
from PyQt6.QtGui import QAction
from PyQt6.QtWidgets import (
    QFileDialog,
    QHBoxLayout,
    QInputDialog,
    QLabel,
    QLineEdit,
    QMenu,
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

from rhg.auth.session import current_session
from rhg.db import get_session
from rhg.db.models import VaultItem
from rhg.paths import vault_dir
from rhg.ui.widgets import Card, HSection, hline


class VaultView(QWidget):
    def __init__(self, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        outer = QVBoxLayout(self)
        outer.setContentsMargins(20, 16, 20, 16)
        outer.setSpacing(14)

        header = QHBoxLayout()
        title = QLabel("Vault")
        title.setProperty("role", "h1")
        header.addWidget(title)
        header.addStretch(1)
        outer.addLayout(header)

        toolbar = QHBoxLayout()
        toolbar.setSpacing(8)
        self.add_file_btn = QPushButton("Add file")
        self.add_file_btn.setProperty("accent", "true")
        self.add_file_btn.clicked.connect(self._add_file)
        self.add_note_btn = QPushButton("New note")
        self.add_note_btn.clicked.connect(self._add_note)
        self.export_btn = QPushButton("Export")
        self.export_btn.clicked.connect(self._export_selected)
        self.delete_btn = QPushButton("Delete")
        self.delete_btn.setProperty("danger", "true")
        self.delete_btn.clicked.connect(self._delete_selected)
        self.refresh_btn = QPushButton("Refresh")
        self.refresh_btn.clicked.connect(self._reload)
        for b in (self.add_file_btn, self.add_note_btn, self.export_btn, self.delete_btn, self.refresh_btn):
            toolbar.addWidget(b)
        toolbar.addStretch(1)
        outer.addLayout(toolbar)

        split = QSplitter(Qt.Orientation.Horizontal)
        split.setHandleWidth(1)
        outer.addWidget(split, 1)

        # Left: list of items
        left = QWidget()
        ll = QVBoxLayout(left)
        ll.setContentsMargins(0, 0, 0, 0)
        ll.setSpacing(8)
        ll.addWidget(QLabel("Items"))
        self.tree = QTreeWidget()
        self.tree.setColumnCount(3)
        self.tree.setHeaderLabels(["Name", "Size", "Updated"])
        self.tree.setRootIsDecorated(False)
        self.tree.setAlternatingRowColors(True)
        self.tree.setUniformRowHeights(True)
        self.tree.setSelectionMode(QTreeWidget.SelectionMode.SingleSelection)
        self.tree.setContextMenuPolicy(Qt.ContextMenuPolicy.CustomContextMenu)
        self.tree.customContextMenuRequested.connect(self._context_menu)
        self.tree.itemDoubleClicked.connect(lambda *_: self._export_selected())
        ll.addWidget(self.tree, 1)
        split.addWidget(left)

        # Right: preview / metadata
        right = Card()
        right.setMinimumWidth(280)
        head = QLabel("Details")
        head.setProperty("role", "h2")
        right.addWidget(head)
        right.addWidget(hline())

        self.lbl_name = QLabel("—")
        self.lbl_name.setProperty("role", "h2")
        right.addWidget(self.lbl_name)
        self.lbl_meta = QLabel("Select an item.")
        self.lbl_meta.setProperty("role", "muted")
        self.lbl_meta.setWordWrap(True)
        right.addWidget(self.lbl_meta)
        right.addWidget(hline())
        self.notes = QPlainTextEdit()
        self.notes.setPlaceholderText("Local notes (not encrypted).")
        self.notes.setEnabled(False)
        right.addWidget(self.notes, 1)
        self.save_notes_btn = QPushButton("Save notes")
        self.save_notes_btn.setEnabled(False)
        self.save_notes_btn.clicked.connect(self._save_notes)
        right.addWidget(self.save_notes_btn)

        split.addWidget(right)
        split.setSizes([520, 320])
        self.tree.currentItemChanged.connect(self._on_selection)

        self._current_id: int | None = None
        self._reload()

    # ---- public ----------------------------------------------------------

    def refresh(self) -> None:
        self._reload()

    # ---- list ------------------------------------------------------------

    def _reload(self) -> None:
        self.tree.blockSignals(True)
        self.tree.clear()
        with get_session() as s:
            items = s.scalars(select(VaultItem).order_by(VaultItem.updated_at.desc())).all()
            for it in items:
                q = QTreeWidgetItem([it.display_name, _fmt_size(it.size_bytes), _fmt_time(it.updated_at)])
                q.setData(0, Qt.ItemDataRole.UserRole, it.id)
                self.tree.addTopLevelItem(q)
        self.tree.blockSignals(False)
        self._update_actions()

    def _update_actions(self) -> None:
        has = self.tree.currentItem() is not None
        self.export_btn.setEnabled(has)
        self.delete_btn.setEnabled(has)
        self.save_notes_btn.setEnabled(self._current_id is not None)
        self.notes.setEnabled(self._current_id is not None)

    def _on_selection(self, current, _previous) -> None:
        if current is None:
            self._current_id = None
            self.lbl_name.setText("—")
            self.lbl_meta.setText("Select an item.")
            self.notes.blockSignals(True)
            self.notes.setPlainText("")
            self.notes.blockSignals(False)
            self._update_actions()
            return
        item_id = current.data(0, Qt.ItemDataRole.UserRole)
        self._current_id = item_id
        with get_session() as s:
            it = s.get(VaultItem, item_id)
            if it is None:
                return
            self.lbl_name.setText(it.display_name)
            self.lbl_meta.setText(
                f"Path: {it.rel_path}\n"
                f"Size: {_fmt_size(it.size_bytes)}   Type: {it.mime_hint}\n"
                f"Replicate: {'yes' if it.replicate else 'no'}"
            )
            self.notes.blockSignals(True)
            self.notes.setPlainText(it.notes or "")
            self.notes.blockSignals(False)
        self._update_actions()

    # ---- actions ---------------------------------------------------------

    def _add_file(self) -> None:
        path, _ = QFileDialog.getOpenFileName(self, "Add file to vault")
        if not path:
            return
        cipher = current_session().cipher
        if cipher is None:
            QMessageBox.warning(self, "Locked", "Unlock the vault first.")
            return
        src = Path(path)
        try:
            blob = cipher.encrypt_bytes(src.read_bytes())
        except Exception as ex:
            QMessageBox.critical(self, "Encrypt failed", str(ex))
            return
        rel = _make_unique_rel(src.name)
        target = vault_dir() / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        tmp = target.with_suffix(target.suffix + ".tmp")
        with open(tmp, "wb") as fh:
            fh.write(blob)
        os.replace(tmp, target)
        with get_session() as s:
            s.add(VaultItem(
                rel_path=rel,
                display_name=src.name,
                size_bytes=target.stat().st_size,
                mime_hint=_guess_mime(src),
            ))
        self._reload()

    def _add_note(self) -> None:
        name, ok = QInputDialog.getText(self, "New note", "Name:", text="note.txt")
        if not ok or not name.strip():
            return
        cipher = current_session().cipher
        if cipher is None:
            return
        body, ok = QInputDialog.getMultiLineText(self, "Note content", "Content:", "")
        if not ok:
            return
        blob = cipher.encrypt_bytes(body.encode("utf-8"))
        rel = _make_unique_rel(name.strip())
        target = vault_dir() / rel
        with open(target, "wb") as fh:
            fh.write(blob)
        with get_session() as s:
            s.add(VaultItem(
                rel_path=rel,
                display_name=name.strip(),
                size_bytes=target.stat().st_size,
                mime_hint="text/plain",
            ))
        self._reload()

    def _export_selected(self) -> None:
        item_id = self._current_id
        if item_id is None:
            return
        cipher = current_session().cipher
        if cipher is None:
            return
        with get_session() as s:
            it = s.get(VaultItem, item_id)
            if it is None:
                return
            blob = (vault_dir() / it.rel_path).read_bytes()
            try:
                plain = cipher.decrypt_bytes(blob)
            except Exception as ex:
                QMessageBox.critical(self, "Decrypt failed", str(ex))
                return
            default_name = it.display_name
        out, _ = QFileDialog.getSaveFileName(self, "Export decrypted", default_name)
        if not out:
            return
        with open(out, "wb") as fh:
            fh.write(plain)

    def _delete_selected(self) -> None:
        item_id = self._current_id
        if item_id is None:
            return
        if QMessageBox.question(
            self, "Delete?", "Permanently delete the encrypted blob for this item?"
        ) != QMessageBox.StandardButton.Yes:
            return
        with get_session() as s:
            it = s.get(VaultItem, item_id)
            if it is None:
                return
            try:
                (vault_dir() / it.rel_path).unlink()
            except FileNotFoundError:
                pass
            s.delete(it)
        self._current_id = None
        self._reload()

    def _save_notes(self) -> None:
        if self._current_id is None:
            return
        with get_session() as s:
            it = s.get(VaultItem, self._current_id)
            if it is None:
                return
            it.notes = self.notes.toPlainText()

    def _context_menu(self, pos) -> None:
        item = self.tree.itemAt(pos)
        if item is None:
            return
        menu = QMenu(self)
        a1 = menu.addAction("Export…")
        a2 = menu.addAction("Delete")
        chosen = menu.exec(self.tree.viewport().mapToGlobal(pos))
        if chosen == a1:
            self._export_selected()
        elif chosen == a2:
            self._delete_selected()


def _make_unique_rel(name: str) -> str:
    base = name.replace("\\", "/").lstrip("/")
    if ".." in base.split("/"):
        raise ValueError("invalid name")
    target = vault_dir() / base
    if not target.exists():
        return base
    stem, dot, ext = base.partition(".")
    i = 2
    while True:
        new = f"{stem}-{i}{dot and ('.' + ext) or ''}"
        if not (vault_dir() / new).exists():
            return new
        i += 1


def _fmt_size(n: int) -> str:
    from rhg.ui.widgets import fmt_bytes
    return fmt_bytes(n)


def _fmt_time(dt) -> str:
    if dt is None:
        return ""
    return dt.strftime("%Y-%m-%d %H:%M")


def _guess_mime(p: Path) -> str:
    import mimetypes
    m, _ = mimetypes.guess_type(p.name)
    return m or "application/octet-stream"
