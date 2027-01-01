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
