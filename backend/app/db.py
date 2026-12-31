import sqlite3
from contextlib import closing, contextmanager
from datetime import UTC, datetime
from typing import Annotated

from fastapi import Depends, Request

from .config import ROOT, data_dir


def now():
    return datetime.now(UTC).isoformat().replace("+00:00", "Z")


@contextmanager
def transaction(write=False):
    folder = data_dir()
    folder.mkdir(parents=True, exist_ok=True)
    with closing(
        sqlite3.connect(
            folder / "winter_os.db", check_same_thread=False, isolation_level=None
        )
    ) as db:
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA busy_timeout=5000")
        db.execute("PRAGMA foreign_keys=ON")
        db.execute("PRAGMA journal_mode=WAL")
        with db:
            db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            yield db


def connection(request: Request):
    with transaction(request.method not in ("GET", "HEAD")) as db:
        yield db


DB = Annotated[sqlite3.Connection, Depends(connection, scope="function")]


def version(db):
    return db.execute(
        "SELECT coalesce(max(version),0) FROM schema_migrations"
    ).fetchone()[0]


def initialize():
    from .services.tree import seed

    with transaction(True) as db:
        db.execute("""CREATE TABLE IF NOT EXISTS schema_migrations(
            version INTEGER PRIMARY KEY,name TEXT NOT NULL,applied_at TEXT NOT NULL)""")
        applied = {r[0] for r in db.execute("SELECT version FROM schema_migrations")}
        for file in sorted(
            (ROOT / "backend/migrations").glob("[0-9][0-9][0-9][0-9]_*.sql")
        ):
            number = int(file.name[:4])
            if number in applied:
                continue
            # executescript can implicitly commit the enclosing transaction.
            sql = ""
            for char in file.read_text():
                sql += char
                if char == ";" and sqlite3.complete_statement(sql):
                    db.execute(sql)
                    sql = ""
            if sql.strip():
                db.execute(sql)
            db.execute(
                "INSERT INTO schema_migrations VALUES(?,?,?)",
                (number, file.name, now()),
            )
        if (
            not applied
            and not db.execute(
                "SELECT 1 FROM knowledge_domains UNION ALL SELECT 1 FROM knowledge_nodes LIMIT 1"
            ).fetchone()
        ):
            seed(db, "merge")
