import json
import logging
import os
import re
from contextlib import ExitStack
from pathlib import Path
from threading import Lock
from urllib.parse import quote
from uuid import uuid4

import anyio
from fastapi import UploadFile

from .. import config
from ..db import now, transaction
from .common import fail, references, require, save, unmet

MAX_PDF_BYTES = 52_428_800  # 50 MiB
CHUNK_SIZE = 65_536  # 64 KiB
PDF_MAGIC = b"%PDF-"
STORAGE_KEY_RE = re.compile(r"^[0-9a-f]{32}\.pdf$")
ASCII_SAFE_RE = re.compile(r"^[A-Za-z0-9._ -]+$")


def pdf_dir() -> Path:
    return (config.data_dir() / "uploads" / "pdfs").resolve()


def pdf_path(storage_key: str) -> Path:
    if not STORAGE_KEY_RE.fullmatch(storage_key):
        fail("非法的附件存储键", 404, "NOT_FOUND")
    base = pdf_dir()
    target = (base / storage_key).resolve()
    if not target.is_relative_to(base) or target.parent != base:
        fail("非法的附件路径", 404, "NOT_FOUND")
    return target


def remove_pdf_file(storage_key: str | None) -> None:
    if storage_key and STORAGE_KEY_RE.fullmatch(storage_key):
        pdf_path(storage_key).unlink(missing_ok=True)


def sanitize_display_filename(raw: str | None, fallback_id: str) -> str:
    name = (raw or "").replace("\\", "/").rsplit("/", 1)[-1]
    name = re.sub(r'[\x00-\x1f\x7f";]', "", name).strip().lstrip(".")
    if not name:
        return f"{fallback_id}.pdf"
    if not name.lower().endswith(".pdf"):
        name += ".pdf"
    if len(name) > 200:
        stem = name[:-4][:196].rstrip(". ")
        name = f"{stem or fallback_id}.pdf"
    return name


def content_disposition(display_filename: str, fallback_id: str) -> str:
    if ASCII_SAFE_RE.fullmatch(display_filename) and display_filename.lower().endswith(
        ".pdf"
    ):
        return f'inline; filename="{display_filename}"'
    raw_stem = (
        display_filename[:-4]
        if display_filename.lower().endswith(".pdf")
        else display_filename
    )
    ascii_stem = re.sub(r"[^A-Za-z0-9._ -]", "_", raw_stem).strip("._ ")
    ascii_name = f"{ascii_stem}.pdf" if ascii_stem else f"{fallback_id}.pdf"
    return f"inline; filename=\"{ascii_name}\"; filename*=UTF-8''{quote(display_filename)}"


def format_paper(row, refs, warnings) -> dict:
    ref = refs.get(row["node_id"], {})
    has_pdf = bool(row["pdf_storage_key"])
    return {
        "id": row["id"],
        "title": row["title"],
        "authors": row["authors"],
        "year": row["year"],
        "venue": row["venue"],
        "source_url": row["source_url"],
        "reading_status": row["reading_status"],
        "node_id": row["node_id"],
        "node_title": ref.get("title"),
        "unmet_prerequisites": warnings.get(row["node_id"], []),
        "summary_md": row["summary_md"],
        "tags": json.loads(row["tags_json"]),
        "has_pdf": has_pdf,
        "pdf_filename": row["pdf_filename"] if has_pdf else None,
        "pdf_size_bytes": row["pdf_size_bytes"] if has_pdf else None,
        "pdf_uploaded_at": row["pdf_uploaded_at"] if has_pdf else None,
        "pdf_url": f"/api/v1/papers/{row['id']}/pdf" if has_pdf else None,
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def list_papers(
    db,
    reading_status: str | None = None,
    node_id: str | None = None,
    tag: str | None = None,
    q: str = "",
    key: str | None = None,
) -> list[dict]:
    refs = references(db)
    warnings = unmet(db, refs)
    rows = db.execute(
        """SELECT * FROM papers
        WHERE (:status IS NULL OR reading_status=:status)
        AND (:node IS NULL OR node_id=:node)
        AND (:key IS NULL OR id=:key)
        ORDER BY updated_at DESC, created_at DESC, id DESC""",
        {"status": reading_status, "node": node_id, "key": key},
    )
    items = [format_paper(r, refs, warnings) for r in rows]
    tag_filter = (tag or "").strip().casefold()
    if tag_filter:
        items = [
            item
            for item in items
            if tag_filter in {t.casefold() for t in item["tags"]}
        ]
    query = q.casefold()
    if query:
        items = [
            item
            for item in items
            if any(
                query in item[field].casefold()
                for field in ("title", "authors", "venue", "summary_md")
            )
        ]
    return items


def get_paper(db, paper_id: str) -> dict:
    items = list_papers(db, key=paper_id)
    if items:
        return items[0]
    fail("文献不存在", 404, "NOT_FOUND", id=paper_id)


def create_paper(db, body) -> dict:
    if body.node_id is not None:
        require(db, "knowledge_nodes", body.node_id)
    paper_id = uuid4().hex
    stamp = now()
    data = body.model_dump()
    tags = data.pop("tags")
    row = dict(
        data,
        id=paper_id,
        tags_json=json.dumps(tags, ensure_ascii=False),
        pdf_filename=None,
        pdf_storage_key=None,
        pdf_size_bytes=None,
        pdf_uploaded_at=None,
        created_at=stamp,
        updated_at=stamp,
    )
    save(db, "papers", row)
    return get_paper(db, paper_id)


def patch_paper(db, paper_id: str, body) -> dict:
    row = require(db, "papers", paper_id)
    changes = body.model_dump(exclude_unset=True)
    if "node_id" in changes and changes["node_id"] is not None:
        require(db, "knowledge_nodes", changes["node_id"])
    if "tags" in changes:
        row["tags_json"] = json.dumps(changes.pop("tags"), ensure_ascii=False)
    row.update(changes, updated_at=now())
    save(db, "papers", row)
    return get_paper(db, paper_id)


def _cleanup_pdf(key: str | None):
    if key:
        try:
            remove_pdf_file(key)
        except Exception:
            logging.getLogger(__name__).warning("PDF 文件清理失败", exc_info=True)


def delete_paper(paper_id: str) -> dict:
    with transaction(write=True) as db:
        row = require(db, "papers", paper_id)
        db.execute("DELETE FROM papers WHERE id=?", (paper_id,))
    _cleanup_pdf(row["pdf_storage_key"])
    return {"deleted_id": paper_id}


def _check_paper(paper_id: str):
    with transaction() as db:
        require(db, "papers", paper_id)


class _PdfHandoff:
    """Only one side may take ownership, even if a queued worker starts late."""

    def __init__(self):
        self._lock = Lock()
        self._claimed = False

    def claim(self) -> bool:
        with self._lock:
            if self._claimed:
                return False
            self._claimed = True
            return True


def _commit_pdf(
    paper_id: str, filename: str | None, new_key: str, total: int, handoff: _PdfHandoff
):
    if not handoff.claim():
        return  # Request was cancelled before the worker started.
    try:
        with transaction(write=True) as db:
            row = require(db, "papers", paper_id)
            old_key = row["pdf_storage_key"]
            stamp = now()
            row.update(
                pdf_filename=sanitize_display_filename(filename, paper_id),
                pdf_storage_key=new_key,
                pdf_size_bytes=total,
                pdf_uploaded_at=stamp,
                updated_at=stamp,
            )
            save(db, "papers", row)
            result = get_paper(db, paper_id)
    except BaseException:
        _cleanup_pdf(new_key)
        raise
    _cleanup_pdf(old_key)
    return result


def _open_temp(folder: Path, path: Path):
    folder.mkdir(parents=True, exist_ok=True)
    return path.open("wb")


async def save_paper_pdf(paper_id: str, upload: UploadFile) -> dict:
    new_key = f"{uuid4().hex}.pdf"
    folder = pdf_dir()
    final_path = (folder / new_key).resolve()
    tmp_path: Path | None = None
    tmp_file = None
    total = 0
    head = bytearray()
    try:
        await anyio.to_thread.run_sync(_check_paper, paper_id)
        with ExitStack() as stack:
            while chunk := await upload.read(CHUNK_SIZE):
                total += len(chunk)
                if total > MAX_PDF_BYTES:
                    fail(
                        "PDF 文件大小不能超过 50 MiB",
                        413,
                        "PAYLOAD_TOO_LARGE",
                        max_bytes=MAX_PDF_BYTES,
                    )
                if len(head) < len(PDF_MAGIC):
                    head.extend(chunk[: len(PDF_MAGIC) - len(head)])
                    if len(head) >= len(PDF_MAGIC) and not head.startswith(PDF_MAGIC):
                        fail(
                            "仅支持有效的 PDF 文件（需以 %PDF- 开头）",
                            422,
                            "VALIDATION_ERROR",
                        )
                if tmp_file is None:
                    tmp_path = (folder / f".tmp-{uuid4().hex}").resolve()
                    tmp_file = stack.enter_context(
                        await anyio.to_thread.run_sync(_open_temp, folder, tmp_path)
                    )
                await anyio.to_thread.run_sync(tmp_file.write, chunk)
        if total == 0 or not head.startswith(PDF_MAGIC):
            fail("仅支持有效的 PDF 文件（需以 %PDF- 开头）", 422, "VALIDATION_ERROR")
        assert tmp_path is not None
        await anyio.to_thread.run_sync(os.replace, tmp_path, final_path)
        await anyio.lowlevel.checkpoint_if_cancelled()
    except BaseException:
        if tmp_path is not None:
            try:
                tmp_path.unlink(missing_ok=True)
            except OSError:
                logging.getLogger(__name__).warning("PDF 临时文件清理失败", exc_info=True)
            _cleanup_pdf(new_key)
        raise
    else:
        # Task.cancel() can interrupt a shielded wait for a thread token.
        handoff = _PdfHandoff()
        with anyio.CancelScope(shield=True):
            try:
                return await anyio.to_thread.run_sync(
                    _commit_pdf, paper_id, upload.filename, new_key, total, handoff
                )
            except BaseException:
                if handoff.claim():
                    _cleanup_pdf(new_key)
                raise
    finally:
        await upload.close()


def get_paper_pdf(db, paper_id: str) -> tuple[Path, str]:
    row = require(db, "papers", paper_id)
    key = row["pdf_storage_key"]
    if not key or not STORAGE_KEY_RE.fullmatch(key):
        fail("该文献暂无 PDF 附件", 404, "NOT_FOUND", id=paper_id)
    path = pdf_path(key)
    if not path.is_file():
        fail("PDF 文件不存在", 404, "NOT_FOUND", id=paper_id)
    disp = content_disposition(row["pdf_filename"] or f"{paper_id}.pdf", paper_id)
    return path, disp


def delete_paper_pdf(paper_id: str) -> dict:
    with transaction(write=True) as db:
        row = require(db, "papers", paper_id)
        old_key = row["pdf_storage_key"]
        if (
            old_key
            or row["pdf_filename"]
            or row["pdf_size_bytes"] is not None
            or row["pdf_uploaded_at"]
        ):
            row.update(
                pdf_filename=None,
                pdf_storage_key=None,
                pdf_size_bytes=None,
                pdf_uploaded_at=None,
                updated_at=now(),
            )
            save(db, "papers", row)
        result = get_paper(db, paper_id)
    _cleanup_pdf(old_key)
    return result
