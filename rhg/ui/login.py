"""Login / first-run dialog.

A single dialog handles two states:
- bootstrap (no user yet): ask for a username + password
- login (user exists): ask for the password of the known user
"""
from __future__ import annotations

from PyQt6.QtCore import Qt
from PyQt6.QtGui import QFont
from PyQt6.QtWidgets import (
    QDialog,
    QFormLayout,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QMessageBox,
    QPushButton,
    QVBoxLayout,
    QWidget,
)

from rhg.auth import bootstrap_user, ensure_user, login
from rhg.auth.session import current_session
from rhg.crypto.vault import VaultCipher
from rhg.db import init_db


class LoginDialog(QDialog):
    def __init__(self, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        init_db()
        self.setWindowTitle("Right-Hand Guy")
        self.setModal(True)
        self.setMinimumWidth(360)
        self.setWindowFlag(Qt.WindowType.SplashScreen, False)

        outer = QVBoxLayout(self)
        outer.setContentsMargins(20, 20, 20, 20)
        outer.setSpacing(14)

        title = QLabel("Right-Hand Guy")
        title.setProperty("role", "h1")
        outer.addWidget(title)

        self.subtitle = QLabel("")
        self.subtitle.setProperty("role", "muted")
        self.subtitle.setWordWrap(True)
        outer.addWidget(self.subtitle)

        form = QFormLayout()
        form.setLabelAlignment(Qt.AlignmentFlag.AlignRight)
        form.setHorizontalSpacing(10)
        form.setVerticalSpacing(8)
        outer.addLayout(form)

        self.username = QLineEdit()
        self.username.setPlaceholderText("username")
        self.password = QLineEdit()
        self.password.setEchoMode(QLineEdit.EchoMode.Password)
        self.password.setPlaceholderText("password")
        self.confirm = QLineEdit()
        self.confirm.setEchoMode(QLineEdit.EchoMode.Password)
        self.confirm.setPlaceholderText("confirm password")

        form.addRow("Username", self.username)
        form.addRow("Password", self.password)
        self.confirm_row_label = QLabel("Confirm")
        form.addRow(self.confirm_row_label, self.confirm)

        self.error = QLabel("")
        self.error.setStyleSheet("color: #a44545;")
        self.error.setWordWrap(True)
        outer.addWidget(self.error)

        row = QHBoxLayout()
        row.addStretch(1)
        self.submit_btn = QPushButton("Continue")
        self.submit_btn.setProperty("accent", "true")
        self.submit_btn.setDefault(True)
        self.submit_btn.clicked.connect(self._submit)
        row.addWidget(self.submit_btn)
        outer.addLayout(row)

        self._decide_mode()

    def _decide_mode(self) -> None:
        u = ensure_user("operator")
        if u is None:
            self.subtitle.setText(
                "First run — create a local operator account. This password "
                "derives the master key that protects your vault; we cannot "
                "recover it if you lose it."
            )
            self.username.setText("operator")
            self.username.setReadOnly(True)
            self.confirm_row_label.setVisible(True)
            self.confirm.setVisible(True)
            self.submit_btn.setText("Create account")
        else:
            self.subtitle.setText("Sign in to unlock the vault and continue.")
            self.username.setText(u.username)
            self.username.setReadOnly(True)
            self.confirm_row_label.setVisible(False)
            self.confirm.setVisible(False)
            self.submit_btn.setText("Unlock")

    def _submit(self) -> None:
        self.error.setText("")
        name = self.username.text().strip() or "operator"
        pw = self.password.text()
        if not pw:
            self.error.setText("Password is required.")
            return

        u = ensure_user(name)
        try:
            if u is None:
                # Bootstrap
                confirm = self.confirm.text()
                if pw != confirm:
                    self.error.setText("Passwords do not match.")
                    return
                user = bootstrap_user(name, pw, display_name=name)
                result = login(name, pw)
            else:
                result = login(name, pw)
        except Exception as ex:
            self.error.setText(str(ex))
            return

        if not result.ok or result.cipher is None or result.user is None:
            self.error.setText(result.reason or "Sign-in failed.")
            return

        sess = current_session()
        sess.username = result.user.username
        sess.display_name = result.user.display_name or result.user.username
        sess.cipher = result.cipher
        self.accept()
