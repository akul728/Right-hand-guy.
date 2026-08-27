"""SQLAlchemy engine + session factory.

SQLite is plenty for a single-user, single-device app. The DB file lives
under the platform app-data directory. We use WAL so reads don't block
writes (relevant for the dashboard polling thread).
"""
from __future__ import annotations

import threading
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from rhg.db.models import Base
from rhg.paths import db_path

_lock = threading.Lock()
_engine: Engine | None = None
_SessionLocal: sessionmaker | None = None


def get_engine() -> Engine:
    global _engine, _SessionLocal
    if _engine is None:
        with _lock:
            if _engine is None:
                path = db_path()
                path.parent.mkdir(parents=True, exist_ok=True)
                url = f"sqlite:///{path}"
                eng = create_engine(
                    url,
                    future=True,
                    connect_args={"check_same_thread": False},
                )

                @event.listens_for(eng, "connect")
                def _pragmas(dbapi_conn, _):
                    cur = dbapi_conn.cursor()
                    cur.execute("PRAGMA journal_mode=WAL")
                    cur.execute("PRAGMA foreign_keys=ON")
                    cur.execute("PRAGMA synchronous=NORMAL")
                    cur.close()

                _engine = eng
                _SessionLocal = sessionmaker(
                    bind=eng, expire_on_commit=False, autoflush=False
                )
                Base.metadata.create_all(eng)
    return _engine


def init_db() -> None:
    get_engine()


@contextmanager
def get_session() -> Iterator[Session]:
    get_engine()
    assert _SessionLocal is not None
    sess = _SessionLocal()
    try:
        yield sess
        sess.commit()
    except Exception:
        sess.rollback()
        raise
    finally:
        sess.close()
