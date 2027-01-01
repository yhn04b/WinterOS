from fastapi.testclient import TestClient

from backend.app.main import app


def test_backup(tmp_path, monkeypatch):
    monkeypatch.setenv("WINTER_DATA_DIR", str(tmp_path))
    with TestClient(app) as client:
        url = "/api/v1/backup"
        files = {"file": ("test.zip", client.get(url).content)}
        result = client.post(url + "/validate", files=files)
        assert result.status_code == 200, result.text
        data = {"sha256": result.json()["sha256"], "confirm": "RESTORE"}
        assert (
            client.post(
                url + "/restore",
                files=files,
                data=data,
                headers={"Origin": "https://evil.example"},
            ).status_code
            == 403
        )
        assert (
            client.post(url + "/restore", files=files, data=data).json()
            == result.json()
        )


def test_link_failure(tmp_path, monkeypatch):
    import errno
    import time
    from concurrent.futures import ThreadPoolExecutor

    from backend.app import backup

    monkeypatch.setenv("WINTER_DATA_DIR", str(tmp_path))
    with TestClient(app) as client:
        url = "/api/v1/backup"
        for title in ["A", "B"]:
            paper = client.post("/api/v1/papers", json={"title": title}).json()
            assert client.post(
                "/api/v1/papers/" + paper["id"] + "/pdf",
                files={"file": ("file.pdf", b"%PDF-" + bytes(1024**2))},
            ).is_success
        folder = backup.pdf_dir()
        unrelated = folder / ("a" * 32 + ".pdf")
        unrelated.write_bytes(b"keep")
        old = set(folder.iterdir())
        start = time.monotonic()
        files = {"file": ("test.zip", client.get(url).content)}
        result = client.post(url + "/validate", files=files).json()
        print("2 MiB download + validate", time.monotonic() - start)
        assert result["pdf_count"] == 2
        data = {"sha256": result["sha256"], "confirm": "RESTORE"}
        pdf_url = "/api/v1/papers/" + paper["id"] + "/pdf"
        original = client.get(pdf_url).content
        assert client.post(
            pdf_url, files={"file": ("new.pdf", b"%PDF-replacement")}
        ).is_success
        assert client.post(
            "/api/v1/tasks", json={"title": "later", "task_date": "2026-01-01"}
        ).is_success
        old = set(folder.iterdir())
        link = backup.os.link

        def fail(src, dst):
            if len(set(folder.iterdir()) - old) == 1:
                raise OSError(errno.ENOSPC, "full")
            link(src, dst)

        with monkeypatch.context() as patch:
            patch.setattr(backup.os, "link", fail)
            assert (
                client.post(url + "/restore", files=files, data=data).status_code == 422
            )
            assert set(folder.iterdir()) == old
        with ThreadPoolExecutor(2) as pool:
            job = pool.submit(client.post, url + "/restore", files=files, data=data)
            snapshot = client.get(url)
            assert job.result().json() == result
        assert client.post(
            url + "/validate", files={"file": ("snap.zip", snapshot.content)}
        ).is_success
        assert client.get(pdf_url).content == original
        restored = client.get(url).content
        assert (
            client.post(
                url + "/validate", files={"file": ("restored.zip", restored)}
            ).json()["task_count"]
            == result["task_count"]
        )
        assert set(folder.iterdir()) & old == {unrelated}
        assert len(list(folder.iterdir())) == 3


def test_cleanup_retry(tmp_path, monkeypatch):
    from backend.app import backup

    monkeypatch.setenv("WINTER_DATA_DIR", str(tmp_path))
    url = "/api/v1/backup"
    journal = tmp_path / ".restore.json"
    with TestClient(app) as client:
        files = {"file": ("test.zip", client.get(url).content)}
        result = client.post(url + "/validate", files=files).json()
        paper = client.post("/api/v1/papers", json={"title": "later"}).json()
        assert client.post(
            "/api/v1/papers/" + paper["id"] + "/pdf",
            files={"file": ("test.pdf", b"%PDF-old")},
        ).is_success
        old = next(backup.pdf_dir().iterdir())
        unlink = backup.Path.unlink

        def fail(path, *args, **kwargs):
            if path == old:
                raise PermissionError()
            return unlink(path, *args, **kwargs)

        with monkeypatch.context() as patch:
            patch.setattr(backup.Path, "unlink", fail)
            response = client.post(
                url + "/restore",
                files=files,
                data={"sha256": result["sha256"], "confirm": "RESTORE"},
            )
            assert response.status_code == 200
            assert response.json() == {**result, "cleanup_pending": True}
            assert journal.exists() and old.exists()
            assert client.get("/api/v1/papers/" + paper["id"]).status_code == 404
    with TestClient(app):
        assert not journal.exists() and not old.exists()


def test_bad_rows(tmp_path, monkeypatch):
    import io
    import json
    import sqlite3
    import zipfile
    from contextlib import closing

    from backend.app import backup

    monkeypatch.setenv("WINTER_DATA_DIR", str(tmp_path))
    url = "/api/v1/backup"
    with TestClient(app) as client:
        assert client.post(
            "/api/v1/focus-sessions/start", json={"mode": "stopwatch"}
        ).is_success
        for title in ("A", "B"):
            paper = client.post("/api/v1/papers", json={"title": title}).json()
            assert client.post(
                "/api/v1/papers/" + paper["id"] + "/pdf",
                files={"file": ("test.pdf", b"%PDF-test")},
            ).is_success
        with zipfile.ZipFile(io.BytesIO(client.get(url).content)) as archive:
            for sql in (
                "UPDATE focus_sessions SET started_at='2026-01-01T12:00:00'",
                "UPDATE focus_sessions SET ended_at=started_at",
                "UPDATE focus_sessions SET status='completed', ended_at=started_at",
                "UPDATE papers SET pdf_storage_key=(SELECT min(pdf_storage_key) FROM papers)",
            ):
                db = tmp_path / "test.db"
                db.write_bytes(archive.read(backup.DB))
                with closing(sqlite3.connect(db)) as conn:
                    conn.execute(sql)
                    conn.commit()
                    keys = conn.execute(
                        "SELECT DISTINCT pdf_storage_key FROM papers"
                    ).fetchall()
                payload = io.BytesIO()
                manifest = json.loads(archive.read("manifest.json"))
                hashes = manifest["files"]
                hashes[backup.DB] = backup.digest(db)
                with zipfile.ZipFile(payload, "w") as out:
                    out.write(db, backup.DB)
                    for (key,) in keys:
                        name = "pdf/" + key
                        out.writestr(name, archive.read(name))
                    for name in set(hashes) - set(out.namelist()):
                        del hashes[name]
                    out.writestr("manifest.json", json.dumps(manifest))
                files = {"file": ("test.zip", payload.getvalue())}
                assert client.post(url + "/validate", files=files).status_code == 422
        with closing(sqlite3.connect(tmp_path / backup.DB)) as live:
            live.execute(sql)
            live.commit()
        assert client.get(url).status_code == 500


def test_slow_download_disconnect(tmp_path, monkeypatch):
    import asyncio

    import httpx
    import pytest

    from backend.app import backup

    monkeypatch.setenv("WINTER_DATA_DIR", str(tmp_path))
    paths = []
    export = backup.export

    def record(path, live, folder):
        paths.append(path)
        export(path, live, folder)

    monkeypatch.setattr(backup, "export", record)

    async def scenario():
        async def receive():
            await asyncio.Event().wait()

        async def send(message):
            if message["type"] == "http.response.body":
                assert paths[0].exists()
                async with httpx.AsyncClient(
                    transport=httpx.ASGITransport(app=app), base_url="http://testserver"
                ) as client:
                    response = await asyncio.wait_for(client.get("/api/v1/health"), 1)
                    assert response.status_code == 200
                raise ConnectionResetError()

        scope = {
            "type": "http",
            "method": "GET",
            "path": "/api/v1/backup",
            "scheme": "http",
            "headers": [],
            "query_string": b"",
        }
        with pytest.raises(ConnectionResetError):
            await app(scope, receive, send)
        assert not paths[0].parent.exists()

    with TestClient(app):
        asyncio.run(scenario())


def test_backup_multipart_limit():
    import asyncio

    import pytest
    from starlette.exceptions import HTTPException

    from backend.app import backup
    from backend.app.main import BodyLimit

    mib = 1024**2
    # Reuse one chunk even for the maximum archive plus multipart fields.
    chunk = bytes(mib)

    async def consume(scope, receive, send):
        while (await receive())["more_body"]:
            pass

    async def upload(endpoint, total):
        async def receive():
            nonlocal total
            body = chunk[:total]
            total -= len(body)
            return {"type": "http.request", "body": body, "more_body": total > 0}

        scope = {"type": "http", "method": "POST", "path": "/api/v1/backup/" + endpoint}
        await BodyLimit(consume)(scope, receive, None)

    assert backup.MAX_ATTACHMENTS == 10_000
    assert backup.MAX_PAYLOAD_BYTES == 1024 * mib
    for endpoint in ("validate", "restore"):
        asyncio.run(upload(endpoint, backup.MAX_PAYLOAD_BYTES + 2_680_333 + 4096))
        asyncio.run(upload(endpoint, 1028 * mib))
        with pytest.raises(HTTPException) as exc:
            asyncio.run(upload(endpoint, 1028 * mib + 1))
        assert exc.value.status_code == 422
        assert "1028 MiB" in exc.value.detail["message"]
