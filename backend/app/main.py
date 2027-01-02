import fcntl
import re
from contextlib import asynccontextmanager

import anyio
from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse
from starlette.exceptions import HTTPException

from . import backup, config, db
from .routers import activity, learning, overview, papers, tree

PDF_UPLOAD_RE = re.compile(r"^/api/v1/papers/[^/]+/pdf$")
RAW_PDF_BODY_LIMIT = 52 * 1024 * 1024
MAX_PDF_BYTES = 52_428_800


@asynccontextmanager
async def lifespan(app):
    db.initialize()
    backup.recover()
    yield


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
for module in (tree, activity, overview, papers, learning, backup):
    app.include_router(module.router, prefix="/api/v1")


def error(status, code, message, details=None):
    return JSONResponse(
        {"error": {"code": code, "message": message, "details": details or {}}},
        status_code=status,
    )


class BodyLimit:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        method = scope.get("method")
        if scope["type"] == "http" and method in ("POST", "PATCH", "PUT"):
            is_pdf_upload = method == "POST" and bool(
                PDF_UPLOAD_RE.fullmatch(scope.get("path", ""))
            )
            if scope["path"].startswith("/api/v1/backup"):
                limit = backup.MAX_REQUEST_BYTES
            else:
                limit = RAW_PDF_BODY_LIMIT if is_pdf_upload else 8 * 1024 * 1024
            size = 0

            async def limited_receive():
                nonlocal size
                message = await receive()
                size += len(message.get("body", b""))
                if size > limit:
                    if is_pdf_upload:
                        raise HTTPException(
                            413,
                            {
                                "code": "PAYLOAD_TOO_LARGE",
                                "message": "PDF 文件大小不能超过 50 MiB",
                                "details": {"max_bytes": MAX_PDF_BYTES},
                            },
                        )
                    raise HTTPException(
                        422,
                        {
                            "code": "VALIDATION_ERROR",
                            "message": f"请求体超过 {limit // 1024**2} MiB",
                        },
                    )
                return message

            return await self.app(scope, limited_receive, send)
        return await self.app(scope, receive, send)


app.add_middleware(BodyLimit)


@app.exception_handler(HTTPException)
async def http_error(request, exc):
    if isinstance(exc.detail, dict):
        return error(exc.status_code, **exc.detail)
    if exc.status_code == 404:
        return error(404, "NOT_FOUND", "路径不存在")
    return error(
        422 if exc.status_code == 400 else exc.status_code,
        "VALIDATION_ERROR",
        "请求方法或内容不正确",
    )


@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    first = exc.errors()[0]
    field = ".".join(map(str, first["loc"]))
    return error(
        422,
        "VALIDATION_ERROR",
        f"请检查 {field} 字段或 JSON 格式",
        {"field": field, "reason": first["type"]},
    )


@app.exception_handler(Exception)
async def internal(request, exc):
    return error(500, "INTERNAL_ERROR", "服务器内部错误")


@app.get("/{path:path}")
def spa(path: str):
    if path.split("/")[0] == "api":
        raise HTTPException(404)
    root = config.DIST.resolve()
    file = (root / path).resolve()
    if not file.is_relative_to(root):
        raise HTTPException(404)
    if file.is_file():
        return FileResponse(file)
    index = (root / "index.html").resolve()
    if index.is_relative_to(root) and index.is_file():
        return FileResponse(index)
    return HTMLResponse(
        '<meta charset="utf-8"><h1>Winter OS 后端已启动</h1><p>前端尚未构建。集成后运行 ./scripts/start.sh --build</p><a href="/api/v1/health">检查服务状态</a>'
    )


class BackupGate:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        headers = dict(scope["headers"])
        is_backup = scope["path"].startswith("/api/v1/backup")
        if scope["method"] == "POST" and is_backup:
            origin = headers.get(b"origin")
            expected = scope["scheme"].encode() + b"://" + headers.get(b"host", b"")
            if (
                origin not in (None, expected)
                or headers.get(b"sec-fetch-site", b"same-origin") != b"same-origin"
            ):
                return await error(403, "FORBIDDEN", "禁止跨站恢复")(
                    scope, receive, send
                )
        if is_backup:
            return await self.app(scope, receive, send)
        folder = config.data_dir()
        folder.mkdir(parents=True, exist_ok=True)
        with (folder / ".backup.lock").open("a") as lock:
            while True:
                try:
                    fcntl.flock(
                        lock,
                        fcntl.LOCK_SH | fcntl.LOCK_NB,
                    )
                    break
                except BlockingIOError:
                    await anyio.sleep(0.025)
            await self.app(scope, receive, send)


app.add_middleware(BackupGate)
