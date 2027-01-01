import hashlib
import json
import os
import sqlite3
import tempfile
import uuid
import zipfile
from contextlib import closing
from pathlib import Path

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from starlette.background import BackgroundTask

from .config import data_dir
from .services.papers import pdf_dir, STORAGE_KEY_RE

router = APIRouter(prefix="/backup")
DB = "winter_os.db"


def check(ok):
    if not ok:
        raise ValueError("invalid backup")


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def schema(conn):
    return conn.execute("SELECT type,name,tbl_name,sql FROM sqlite_master ORDER BY name").fetchall()


def attachments(conn):
    files = {}
    for key, size in conn.execute("SELECT pdf_storage_key,pdf_size_bytes FROM papers"):
        if key is None:
            check(size is None)
            continue
        check(STORAGE_KEY_RE.fullmatch(key) and 5 <= size <= 52428800)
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
        files = attachments(copy)
    paths = {DB: snapshot}
    for key, size in files.items():
        source = pdf_dir() / key
        verify_pdf(source, size)
        paths["pdf/" + key] = source
    check(sum(p.stat().st_size for p in paths.values()) <= 1024**3)
    with zipfile.ZipFile(path, "w") as archive:
        for name, source in paths.items():
            archive.write(source, name)
        archive.writestr("manifest.json", json.dumps({
            "version": 1, "files": {name: digest(p) for name,p in paths.items()}
        }))


@router.get("")
def download():
    folder = tempfile.TemporaryDirectory()
    path = Path(folder.name) / "winter.zip"
    try:
        with closing(sqlite3.connect(data_dir() / DB)) as live:
            export(path, live, Path(folder.name))
        return FileResponse(path, filename="winter.zip", headers={"Cache-Control":"no-store"},
                            background=BackgroundTask(folder.cleanup))
    except Exception:
        folder.cleanup()
        raise HTTPException(500, {"code":"BACKUP_ERROR","message":"备份失败，请检查附件和磁盘空间"})


def extract(stream, folder):
    with zipfile.ZipFile(stream) as archive:
        names = archive.namelist()
        check(len(names) == len(set(names)) <= 10002)
        check(archive.getinfo("manifest.json").file_size <= 2000000)
        manifest = json.loads(archive.read("manifest.json"))
        hashes = manifest["files"]
        check(manifest["version"] == 1 and DB in hashes and set(names)==set(hashes)|{"manifest.json"})
        remaining = 1024**3
        for name in hashes:
            check(name == DB or (name.startswith("pdf/") and STORAGE_KEY_RE.fullmatch(name[4:])))
            info = archive.getinfo(name)
            check(info.compress_type == zipfile.ZIP_STORED and info.file_size == info.compress_size)
            remaining -= info.file_size
            check(remaining >= 0)
            path = folder / name
            with archive.open(info) as source, path.open("xb") as out:
                while chunk := source.read(1024**2):
                    out.write(chunk)
            check(digest(path)==hashes[name])
        return set(hashes)-{DB}


def sync(path):
    with path.open("rb") as stream:
        os.fsync(stream.fileno())


def install(source, live, folder, files):
    retained = data_dir() / ("before-" + uuid.uuid4().hex + ".zip")
    export(retained, live, folder)
    sync(retained)
    target = pdf_dir()
    target.mkdir(parents=True, exist_ok=True)
    # Publish immutable new attachments before SQLite commits the new references.
    for key in files:
        fresh = uuid.uuid4().hex + ".pdf"
        path = target / fresh
        os.link(folder / "pdf" / key, path)
        sync(path)
        source.execute("UPDATE papers SET pdf_storage_key=? WHERE pdf_storage_key=?", (fresh,key))
    for directory in (target,data_dir()):
        fd = os.open(directory, os.O_RDONLY)
        try:
            os.fsync(fd)
        finally:
            os.close(fd)
    source.commit()
    live.execute("PRAGMA synchronous=FULL")
    source.backup(live)


def process(file, restore=False, expected=None, confirm=None):
    try:
        with tempfile.TemporaryDirectory(dir=data_dir()) as temp:
            folder = Path(temp)
            (folder/"pdf").mkdir()
            sha = hashlib.file_digest(file.file,"sha256").hexdigest()
            file.file.seek(0)
            check(not restore or (expected==sha and confirm=="RESTORE"))
            entries = extract(file.file,folder)
            with closing(sqlite3.connect(folder/DB)) as source, closing(sqlite3.connect(data_dir()/DB)) as live:
                source.execute("PRAGMA trusted_schema=OFF")
                check(schema(source)==schema(live))
                check(source.execute("SELECT * FROM schema_migrations ORDER BY version").fetchall()==live.execute("SELECT * FROM schema_migrations ORDER BY version").fetchall() or
                      source.execute("SELECT version FROM schema_migrations ORDER BY version").fetchall()==live.execute("SELECT version FROM schema_migrations ORDER BY version").fetchall())
                check(source.execute("PRAGMA integrity_check").fetchall()==[("ok",)])
                check(not source.execute("PRAGMA foreign_key_check").fetchone())
                files = attachments(source)
                check(entries=={"pdf/"+key for key in files})
                for key,size in files.items():
                    verify_pdf(folder/"pdf"/key,size)
                result = dict(sha256=sha,node_count=source.execute("SELECT count(*) FROM knowledge_nodes").fetchone()[0],
                              task_count=source.execute("SELECT count(*) FROM daily_tasks").fetchone()[0],pdf_count=len(files))
                if restore:
                    install(source,live,folder,files)
                return result
    except Exception:
        raise HTTPException(422, {"code":"VALIDATION_ERROR","message":"备份校验或恢复失败，请检查文件、确认信息和磁盘空间"})


@router.post("/validate")
def validate(file: UploadFile = File()):
    return process(file)


@router.post("/restore")
def restore(file: UploadFile = File(), sha256: str = Form(), confirm: str = Form()):
    return process(file,True,sha256,confirm)
