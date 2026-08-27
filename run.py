#!/usr/bin/env python3
"""Entry point for Right-Hand Guy.

Run with: python run.py
"""
from __future__ import annotations

import sys
import traceback

from PyQt6.QtWidgets import QApplication, QMessageBox

from rhg.app import build_application
from rhg.paths import ensure_app_dirs, log_path
from rhg.ui.main_window import MainWindow


def _excepthook(exc_type, exc, tb):
    msg = "".join(traceback.format_exception(exc_type, exc, tb))
    sys.stderr.write(msg)
    try:
        with open(log_path(), "a", encoding="utf-8") as fh:
            fh.write("\n--- UNCAUGHT ---\n" + msg + "\n")
    except OSError:
        pass
    QMessageBox.critical(None, "Unexpected error", str(exc))


def main() -> int:
    ensure_app_dirs()
    sys.excepthook = _excepthook

    app = build_application()
    window = MainWindow()
    window.show()
    return app.exec()


if __name__ == "__main__":
    raise SystemExit(main())
