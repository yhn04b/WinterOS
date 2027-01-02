import fcntl
import graphlib
import json
import os
import sqlite3
import tempfile
import uuid
import zipfile
from contextlib import closing
from datetime import date, datetime
from pathlib import Path
from typing import Annotated

import anyio
from fastapi import APIRouter, Depends, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse

from . import backup_archive, file_integrity, schemas
from .config import data_dir
from .services.papers import STORAGE_KEY_RE, pdf_dir

router = APIRouter(prefix="/backup")
DB = "winter_os.db"
MAX_PAYLOAD_BYTES = 1024**3
MAX_ATTACHMENTS = 10_000
# ZIP headers and manifest for 10,000 PDFs take ~2.56 MiB, plus multipart.
MAX_REQUEST_BYTES = MAX_PAYLOAD_BYTES + 4 * 1024**2


def check(ok):
    if not ok:
        raise ValueError("invalid backup")


def digest(path):
    # RUST-001: Rust SHA-256 by default in the experiment environment;
    # Python reference/fallback lives in file_integrity.
    return file_integrity.sha256_file(path)


def schema(conn):
    return conn.execute(
        "SELECT type,name,tbl_name,sql FROM sqlite_master ORDER BY name"
    ).fetchall()


def attachments(conn):
    files = {}
    for key, size in conn.execute("SELECT pdf_storage_key,pdf_size_bytes FROM papers"):
        if key is None:
            check(size is None)
            continue
        check(STORAGE_KEY_RE.fullmatch(key) and 5 <= size <= 52428800)
        check(key not in files)
        files[key] = size
    return files


def verify_pdf(path, size):
    check(path.is_file() and not path.is_symlink() and path.stat().st_size == size)
    with path.open("rb") as stream:
        check(stream.read(5) == b"%PDF-")


def export(path, live, folder):
    snapshot = folder / DB
    with closing(sqlite3.connect(snapshot)) as copy:
        live.backup(copy)
        validate_rows(copy)
        files = attachments(copy)
        check(len(files) <= MAX_ATTACHMENTS)
    paths = {DB: snapshot}
    for key, size in files.items():
        source = pdf_dir() / key
        verify_pdf(source, size)
        paths["pdf/" + key] = source
    check(sum(p.stat().st_size for p in paths.values()) <= MAX_PAYLOAD_BYTES)
    # RUST-004: member writing (streaming copy + CRC + SHA-256 in
    # one pass) via Rust by default; manifest stays Python-built.
    hashes = backup_archive.write_archive(path, list(paths.items()))
    with zipfile.ZipFile(path, "a") as archive:
        archive.writestr(
            "manifest.json",
            json.dumps({"version": 1, "files": hashes}),
        )


async def exclusive():
    with (data_dir() / ".backup.lock").open("a") as lock:
        while True:
            try:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
                break
            except BlockingIOError:
                await anyio.sleep(0.025)
        yield


def download_dir():
    with tempfile.TemporaryDirectory() as folder:
        yield Path(folder)


# Release the snapshot lock before sending, but keep the ZIP until disconnect.
@router.get("", dependencies=[Depends(exclusive, scope="function")])
def download(folder: Annotated[Path, Depends(download_dir, scope="request")]):
    path = folder / "winter.zip"
    try:
        with closing(sqlite3.connect(data_dir() / DB)) as live:
            export(path, live, folder)
        return FileResponse(
            path,
            filename="winter.zip",
            headers={"Cache-Control": "no-store"},
        )
    except (
        ValueError,
        OSError,
        sqlite3.Error,
        zipfile.BadZipFile,
        RuntimeError,
        KeyError,
        TypeError,
        AttributeError,
        OverflowError,
        EOFError,
    ):
        raise HTTPException(
            500, {"code": "BACKUP_ERROR", "message": "备份失败，请检查附件和磁盘空间"}
        )


def extract(stream, folder):
    with zipfile.ZipFile(stream) as archive:
        names = archive.namelist()
        check(len(names) == len(set(names)) <= MAX_ATTACHMENTS + 2)
        info = archive.getinfo("manifest.json")
        check(
            info.compress_type == zipfile.ZIP_STORED
            and info.file_size == info.compress_size <= 2000000
        )
        manifest = json.loads(archive.read("manifest.json"))
        hashes = manifest["files"]
        check(
            manifest["version"] == 1
            and DB in hashes
            and set(names) == set(hashes) | {"manifest.json"}
        )
        remaining = MAX_PAYLOAD_BYTES
        for name in hashes:
            check(
                name == DB
                or (name.startswith("pdf/") and STORAGE_KEY_RE.fullmatch(name[4:]))
            )
            info = archive.getinfo(name)
            check(
                info.compress_type == zipfile.ZIP_STORED
                and info.file_size == info.compress_size
            )
            remaining -= info.file_size
            check(remaining >= 0)
            path = folder / name
            with archive.open(info) as source, path.open("xb") as out:
                while chunk := source.read(1024**2):
                    out.write(chunk)
            check(digest(path) == hashes[name])
        return set(hashes) - {DB}


def sync(path):
    with path.open("rb") as stream:
        os.fsync(stream.fileno())


def install(source, live, folder, files):
    cleanup(live)
    retained = data_dir() / ("before-" + uuid.uuid4().hex + ".zip")
    rollback = folder / "rollback"
    rollback.mkdir()
    export(retained, live, rollback)
    sync(retained)
    target = pdf_dir()
    target.mkdir(parents=True, exist_ok=True)
    old = list(attachments(live))
    mapping = {key: uuid.uuid4().hex + ".pdf" for key in files}
    check(all(not os.path.lexists(target / key) for key in mapping.values()))
    journal = data_dir() / ".restore.json"
    pending = folder / "pending"
    pending.write_text(json.dumps(old + list(mapping.values())))
    sync(pending)
    pending.replace(journal)
    try:
        sync_dirs(target)
        for key, fresh in mapping.items():
            path = target / fresh
            os.link(folder / "pdf" / key, path)
            sync(path)
            source.execute(
                "UPDATE papers SET pdf_storage_key=? WHERE pdf_storage_key=?",
                (fresh, key),
            )
        sync_dirs(target)
        source.commit()
        live.execute("PRAGMA synchronous=FULL")
        source.backup(live)
    except BaseException:
        cleanup(live)
        raise


def cleanup(live):
    journal = data_dir() / ".restore.json"
    if journal.exists():
        active = attachments(live)
        for key in json.loads(journal.read_text()):
            check(STORAGE_KEY_RE.fullmatch(key))
            if key not in active:
                (pdf_dir() / key).unlink(missing_ok=True)
        sync_dirs(pdf_dir())
        journal.unlink()


def recover():
    with (data_dir() / ".backup.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        with closing(sqlite3.connect(data_dir() / DB)) as live:
            cleanup(live)


def validate_rows(conn):
    graph = graphlib.TopologicalSorter()
    for source, target in conn.execute(
        "SELECT source_id,target_id FROM knowledge_edges"
    ):
        graph.add(target, source)
    graph.prepare()
    models = {
        "knowledge_nodes": schemas.ImportNode,
        "knowledge_domains": schemas.Domain,
        "papers": schemas.Paper,
        "daily_tasks": schemas.Task,
        "study_logs": schemas.Log,
        "weekly_goals": schemas.WeeklyGoal,
        "focus_sessions": schemas.FocusStart,
        "reflections": schemas.ReflectionInput,
        "node_notes": schemas.NodeNote,
    }
    for table, model in models.items():
        cursor = conn.execute(f"SELECT * FROM {table}")
        for values in cursor:
            row = {}
            for (name, *_), value in zip(cursor.description, values):
                if name.endswith("_json"):
                    name = name[:-5]
                    value = json.loads(value)
                    check(isinstance(value, list))
                if name.endswith("_at") and value is not None:
                    datetime.fromisoformat(value)
                if name in ("period_key", "week_start"):
                    day = date.fromisoformat(value)
                    if name == "week_start" or values[0] == "weekly":
                        check(day.weekday() == 0)
                row[name] = value
            if "id" in row:
                check(row["id"])
            if table == "knowledge_nodes":
                row["prerequisite_ids"] = []
            if table == "focus_sessions":
                start = datetime.fromisoformat(row["started_at"])
                check(start.utcoffset() is not None)
                status = row["status"]
                check((status == "running") == (row["ended_at"] is None))
                if row["ended_at"] is not None:
                    end = datetime.fromisoformat(row["ended_at"])
                    check(end.utcoffset() is not None and end >= start)
                if status == "completed":
                    check(type(row["duration_minutes"]) is int)
                else:
                    check(
                        row["duration_minutes"] is None and row["study_log_id"] is None
                    )
            if table == "papers":
                check(
                    (row["pdf_storage_key"] is None)
                    == (row["pdf_filename"] is None)
                    == (row["pdf_uploaded_at"] is None)
                )
            model.model_validate({k: row[k] for k in model.model_fields if k in row})


def sync_dirs(target):
    for directory in (target, data_dir()):
        fd = os.open(directory, os.O_RDONLY)
        try:
            os.fsync(fd)
        finally:
            os.close(fd)


def process(file, restore=False, expected=None, confirm=None):
    committed = False
    try:
        with tempfile.TemporaryDirectory(dir=data_dir()) as temp:
            folder = Path(temp)
            (folder / "pdf").mkdir()
            sha = file_integrity.sha256_stream(file.file)
            file.file.seek(0)
            check(not restore or (expected == sha and confirm == "RESTORE"))
            entries = extract(file.file, folder)
            with (
                closing(sqlite3.connect(folder / DB)) as source,
                closing(sqlite3.connect(data_dir() / DB)) as live,
            ):
                source.execute("PRAGMA trusted_schema=OFF")
                check(schema(source) == schema(live))
                check(
                    source.execute(
                        "SELECT * FROM schema_migrations ORDER BY version"
                    ).fetchall()
                    == live.execute(
                        "SELECT * FROM schema_migrations ORDER BY version"
                    ).fetchall()
                    or source.execute(
                        "SELECT version FROM schema_migrations ORDER BY version"
                    ).fetchall()
                    == live.execute(
                        "SELECT version FROM schema_migrations ORDER BY version"
                    ).fetchall()
                )
                check(source.execute("PRAGMA integrity_check").fetchall() == [("ok",)])
                check(not source.execute("PRAGMA foreign_key_check").fetchone())
                validate_rows(source)
                files = attachments(source)
                check(entries == {"pdf/" + key for key in files})
                for key, size in files.items():
                    verify_pdf(folder / "pdf" / key, size)
                result = {
                    "sha256": sha,
                    "node_count": source.execute(
                        "SELECT count(*) FROM knowledge_nodes"
                    ).fetchone()[0],
                    "task_count": source.execute(
                        "SELECT count(*) FROM daily_tasks"
                    ).fetchone()[0],
                    "pdf_count": len(files),
                }
                if restore:
                    install(source, live, folder, files)
                    committed = True
                    cleanup(live)
                return result
    except (
        ValueError,
        OSError,
        sqlite3.Error,
        zipfile.BadZipFile,
        RuntimeError,
        KeyError,
        TypeError,
        AttributeError,
        OverflowError,
        EOFError,
    ):
        if committed:
            # SQLite has committed. Leave the journal for startup recovery.
            return {**result, "cleanup_pending": True}
        raise HTTPException(
            422,
            {
                "code": "VALIDATION_ERROR",
                "message": "备份校验或恢复失败，请检查文件、确认信息和磁盘空间",
            },
        )


@router.post("/validate", dependencies=[Depends(exclusive)])
def validate(file: UploadFile):
    return process(file)


@router.post("/restore", dependencies=[Depends(exclusive)])
def restore(file: UploadFile, sha256: str = Form(), confirm: str = Form()):
    return process(file, True, sha256, confirm)
