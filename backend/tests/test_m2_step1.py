import json
import sqlite3
from contextlib import closing
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.app import config, db
from backend.app.main import app

API = "/api/v1"
DAY = "2026-12-31"
NODE = "dsp_fft"
OTHER_NODE = "python_numpy"
MAX_PDF_BYTES = 52_428_800
EXPECTED_TABLES = {
    "node_notes",
    "papers",
    "weekly_goals",
    "focus_sessions",
    "reflections",
}


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("WINTER_DATA_DIR", str(tmp_path))
    with TestClient(app) as c:
        yield c


def check(response, status=200):
    assert response.status_code == status, response.text[:500]
    return response.json()


def error(response, code="VALIDATION_ERROR", status=422):
    body = check(response, status)["error"]
    assert (
        body["code"] == code and body["message"] and isinstance(body["details"], dict)
    )
    return body["details"]


def make_paper(c, **overrides):
    payload = {
        "title": "LaBraM: Large Brain Model",
        "authors": "Wei-Bang Jiang, Li-Ming Zhao, Bao-Liang Lu",
        "year": 2024,
        "venue": "ICLR 2024",
        "source_url": "https://arxiv.org/abs/2405.18765",
        "reading_status": "reading",
        "node_id": NODE,
        "summary_md": "神经分词器与掩码脑电建模。",
        "tags": ["LaBraM", "Foundation Model"],
    }
    payload.update(overrides)
    return check(c.post(API + "/papers", json=payload), 201)


def node_progress(c, node_id=NODE):
    n = check(c.get(f"{API}/nodes/{node_id}"))
    return {k: n[k] for k in ("mastery_status", "mastery_source", "mastery_updated_at")}


def upload_files(data_dir: Path) -> list[Path]:
    folder = data_dir / "uploads" / "pdfs"
    if not folder.exists():
        return []
    return sorted(p for p in folder.iterdir() if p.is_file())


def assert_no_storage_leaks(payload: dict | str, data_dir: Path):
    text = payload if isinstance(payload, str) else json.dumps(payload, ensure_ascii=False)
    assert "pdf_storage_key" not in text
    assert str(data_dir) not in text
    assert "uploads/pdfs" not in text


def build_m1_db(data_dir: Path):
    data_dir.mkdir(parents=True, exist_ok=True)
    migration_sql = (
        Path(__file__).resolve().parents[1] / "migrations" / "0001_init.sql"
    ).read_text()
    stamp = "2026-12-01T00:00:00Z"
    with closing(sqlite3.connect(data_dir / "winter_os.db")) as conn:
        conn.execute("PRAGMA foreign_keys=ON")
        conn.executescript(migration_sql)
        conn.execute(
            "CREATE TABLE schema_migrations("
            "version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL)"
        )
        conn.execute(
            "INSERT INTO schema_migrations VALUES (1, '0001_init.sql', ?)", (stamp,)
        )
        conn.execute(
            "INSERT INTO knowledge_domains VALUES (?, ?, ?, ?, ?, ?)",
            ("dsp", "我的自定义 DSP", "自定义描述", 10, stamp, stamp),
        )
        for node_id, title, status, task_text in [
            (NODE, "我的 FFT", "mastered", "我的专属 FFT 练习"),
            ("custom_only", "仅本地节点", "in_progress", "自定义练习"),
        ]:
            conn.execute(
                "INSERT INTO knowledge_nodes VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                (
                    node_id,
                    "dsp",
                    title,
                    "intro",
                    "why",
                    "bci",
                    "core",
                    status,
                    "manual",
                    stamp,
                    60,
                    json.dumps(["主题1"], ensure_ascii=False),
                    json.dumps([], ensure_ascii=False),
                    json.dumps(["标准1", "标准2"], ensure_ascii=False),
                    json.dumps([task_text], ensure_ascii=False),
                    0,
                    stamp,
                    stamp,
                ),
            )
        conn.execute("INSERT INTO knowledge_edges VALUES (?, ?)", (NODE, "custom_only"))
        conn.execute(
            "INSERT INTO daily_tasks VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            (
                "t_m1",
                "M1 保留任务",
                DAY,
                "in_progress",
                NODE,
                30,
                15,
                "旧备注",
                None,
                0,
                stamp,
                stamp,
            ),
        )
        conn.execute(
            "INSERT INTO study_logs VALUES (?,?,?,?,?,?,?)",
            ("l_m1", DAY, 15, NODE, "t_m1", "M1 学习记录", stamp),
        )
        conn.commit()


def test_m1_to_m2_lossless_upgrade_without_seed_overwrite(tmp_path, monkeypatch):
    build_m1_db(tmp_path)
    monkeypatch.setenv("WINTER_DATA_DIR", str(tmp_path))

    with TestClient(app) as c:
        health = check(c.get(API + "/health"))
        assert health == {
            "status": "ok",
            "app_version": "0.2.0",
            "api_version": "1.1",
            "db_schema_version": 2,
            "node_count": 2,
            "task_count": 1,
        }
        tree = check(c.get(API + "/tree"))
        assert [d["id"] for d in tree["domains"]] == ["dsp"]
        assert {n["id"] for n in tree["nodes"]} == {NODE, "custom_only"}
        fft = check(c.get(f"{API}/nodes/{NODE}"))
        assert fft["title"] == "我的 FFT"
        assert fft["practice_tasks"] == ["我的专属 FFT 练习"]
        assert fft["mastery_status"] == "mastered"
        assert fft["note_md"] == ""
        assert fft["note_updated_at"] is None
        assert fft["linked_papers"] == []
        assert check(c.get(API + "/tasks"))["items"][0]["id"] == "t_m1"
        assert check(c.get(API + "/study-logs"))["total_minutes"] == 15

        with db.transaction() as conn:
            tables = {
                r[0]
                for r in conn.execute(
                    "SELECT name FROM sqlite_master WHERE type='table'"
                )
            }
            assert EXPECTED_TABLES.issubset(tables)
            versions = [
                r[0]
                for r in conn.execute(
                    "SELECT version FROM schema_migrations ORDER BY version"
                )
            ]
            assert versions == [1, 2]

        # Repeated startup must remain idempotent and never overwrite M1 data.
        db.initialize()
        assert check(c.get(API + "/health"))["node_count"] == 2
        assert check(c.get(f"{API}/nodes/{NODE}"))["title"] == "我的 FFT"

        # Explicit seed reset loads v2 seed while preserving existing progress and notes.
        note = check(c.put(f"{API}/nodes/{NODE}/note", json={"content_md": "# 升级笔记"}))
        check(c.post(API + "/tree/seed/reset", json={"mode": "merge"}))
        assert check(c.get(API + "/health"))["node_count"] == 33
        after = check(c.get(f"{API}/nodes/{NODE}"))
        assert after["mastery_status"] == "mastered"
        assert after["note_md"] == "# 升级笔记"
        assert after["note_updated_at"] == note["updated_at"]
        assert any("GPT 提问卡" in r["title"] for r in after["recommended_resources"])


def test_fresh_empty_db_loads_v2_gpt_seed(client):
    health = check(client.get(API + "/health"))
    assert health["app_version"] == "0.2.0"
    assert health["api_version"] == "1.1"
    assert health["db_schema_version"] == 2
    assert health["node_count"] == 32
    data = check(client.get(API + "/tree"))
    assert len(data["domains"]) == 8
    assert len(data["nodes"]) == 32
    assert len(data["edges"]) == 47
    summary = data["summary"]
    assert (summary["core_nodes"], summary["recommended_nodes"], summary["advanced_nodes"]) == (
        18,
        10,
        4,
    )
    for node in data["nodes"]:
        assert any("GPT 提问卡" in r["title"] for r in node["recommended_resources"])


def test_node_notes_crud_and_mastery_invariant(client):
    empty = check(client.get(f"{API}/nodes/{NODE}"))
    assert empty["note_md"] == ""
    assert empty["note_updated_at"] is None
    assert empty["linked_papers"] == []

    before = node_progress(client, NODE)
    content = "# FFT 笔记\n\n$$X(k) = \\sum_{n=0}^{N-1} x(n) e^{-j 2\\pi k n / N}$$\n"
    saved = check(client.put(f"{API}/nodes/{NODE}/note", json={"content_md": content}))
    assert saved["node_id"] == NODE
    assert saved["content_md"] == content
    assert saved["updated_at"].endswith("Z")

    detail = check(client.get(f"{API}/nodes/{NODE}"))
    assert detail["note_md"] == content
    assert detail["note_updated_at"] == saved["updated_at"]
    assert node_progress(client, NODE) == before

    # Notes longer than 16,000 chars (up to 200,000) are supported.
    long_md = "a" * 25_000
    long_saved = check(
        client.put(f"{API}/nodes/{NODE}/note", json={"content_md": long_md})
    )
    assert len(long_saved["content_md"]) == 25_000
    assert long_saved["updated_at"] >= saved["updated_at"]

    # Over 200,000 chars is rejected.
    error(client.put(f"{API}/nodes/{NODE}/note", json={"content_md": "a" * 200_001}))

    # Empty string clears note content while keeping updated_at.
    cleared = check(client.put(f"{API}/nodes/{NODE}/note", json={"content_md": ""}))
    assert cleared["content_md"] == ""
    assert cleared["updated_at"].endswith("Z")
    assert check(client.get(f"{API}/nodes/{NODE}"))["note_md"] == ""
    assert node_progress(client, NODE) == before

    # Missing node returns 404.
    error(client.put(f"{API}/nodes/missing_node/note", json={"content_md": "x"}), "NOT_FOUND", 404)


def test_replace_import_protects_notes_and_unlinks_m2_tables(client):
    note_keep = check(
        client.put(f"{API}/nodes/{NODE}/note", json={"content_md": "保留的笔记"})
    )
    check(client.put(f"{API}/nodes/{OTHER_NODE}/note", json={"content_md": "将被删除节点的笔记"}))
    paper_keep = make_paper(client, node_id=NODE, title="保留关联")
    paper_drop = make_paper(client, node_id=OTHER_NODE, title="解除关联")

    stamp = "2026-12-31T10:00:00Z"
    with db.transaction(True) as conn:
        for gid, nid in [("wg_keep", NODE), ("wg_drop", OTHER_NODE)]:
            conn.execute(
                "INSERT INTO weekly_goals VALUES (?,?,?,?,?,?,?,?,?,?)",
                (gid, "2026-12-28", "周目标", 120, nid, "active", "", 0, stamp, stamp),
            )
        conn.execute(
            "INSERT INTO focus_sessions VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            (
                "fs_keep",
                "pomodoro",
                25,
                stamp,
                stamp,
                25,
                "completed",
                NODE,
                None,
                None,
                "",
                stamp,
            ),
        )
        conn.execute(
            "INSERT INTO focus_sessions VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            (
                "fs_drop",
                "stopwatch",
                None,
                stamp,
                stamp,
                15,
                "cancelled",
                OTHER_NODE,
                None,
                None,
                "",
                stamp,
            ),
        )

    package = check(client.get(API + "/tree/export"))
    kept = next(n for n in package["nodes"] if n["id"] == NODE)
    kept["prerequisite_ids"] = []
    kept["title"] = "替换后保留的新标题"
    package["domains"] = [d for d in package["domains"] if d["id"] == "dsp"]
    package["nodes"] = [kept]

    result = check(
        client.post(
            API + "/tree/import",
            json={"mode": "replace", "preserve_progress": True, "tree": package},
        )
    )
    assert result["nodes_updated"] == 1
    assert result["nodes_removed"] == 31

    fft = check(client.get(f"{API}/nodes/{NODE}"))
    assert fft["title"] == "替换后保留的新标题"
    assert fft["note_md"] == "保留的笔记"
    assert fft["note_updated_at"] == note_keep["updated_at"]
    assert check(client.get(f"{API}/papers/{paper_keep['id']}"))["node_id"] == NODE
    assert check(client.get(f"{API}/papers/{paper_drop['id']}"))["node_id"] is None

    with db.transaction() as conn:
        assert conn.execute(
            "SELECT count(*) FROM node_notes WHERE node_id=?", (OTHER_NODE,)
        ).fetchone()[0] == 0
        goals = dict(conn.execute("SELECT id, node_id FROM weekly_goals").fetchall())
        assert goals == {"wg_keep": NODE, "wg_drop": None}
        sessions = dict(
            conn.execute("SELECT id, node_id FROM focus_sessions").fetchall()
        )
        assert sessions == {"fs_keep": NODE, "fs_drop": None}


def test_papers_crud_filters_and_non_blocking_prereqs(client, tmp_path):
    before = node_progress(client, NODE)
    p1 = make_paper(client)
    assert p1["unmet_prerequisites"]
    assert p1["node_title"]
    assert p1["has_pdf"] is False
    assert all(
        p1[k] is None
        for k in ("pdf_filename", "pdf_size_bytes", "pdf_uploaded_at", "pdf_url")
    )
    assert_no_storage_leaks(p1, tmp_path)

    p2 = make_paper(
        client,
        title="Attention Is All You Need",
        authors="Vaswani et al.",
        year=2017,
        venue="NeurIPS 2017",
        reading_status="read",
        node_id=None,
        summary_md="Transformer 自注意力架构",
        tags=["Transformer", "Attention"],
    )

    # Validation errors.
    error(client.post(API + "/papers", json={"title": "   "}))
    for bad_year in (1899, 2101, True, "2024"):
        error(client.post(API + "/papers", json={"title": "x", "year": bad_year}))
    error(
        client.post(
            API + "/papers", json={"title": "x", "source_url": "javascript:alert(1)"}
        )
    )
    error(client.post(API + "/papers", json={"title": "x", "reading_status": "done"}))
    error(
        client.post(API + "/papers", json={"title": "x", "node_id": "missing_node"}),
        "NOT_FOUND",
        404,
    )

    # Filters and search.
    assert [
        x["id"] for x in check(client.get(API + "/papers", params={"reading_status": "read"}))["items"]
    ] == [p2["id"]]
    assert [
        x["id"] for x in check(client.get(API + "/papers", params={"node_id": NODE}))["items"]
    ] == [p1["id"]]
    assert [
        x["id"] for x in check(client.get(API + "/papers", params={"tag": "labram"}))["items"]
    ] == [p1["id"]]
    assert [
        x["id"] for x in check(client.get(API + "/papers", params={"q": "自注意力"}))["items"]
    ] == [p2["id"]]
    assert check(client.get(API + "/papers", params={"q": "no-such-paper"})) == {
        "items": []
    }

    # Partial PATCH preserves omitted fields and supports long summary_md + explicit null.
    long_summary = "摘" * 20_000
    patched = check(
        client.patch(
            f"{API}/papers/{p1['id']}",
            json={"summary_md": long_summary, "reading_status": "read"},
        )
    )
    assert patched["title"] == p1["title"]
    assert patched["authors"] == p1["authors"]
    assert patched["year"] == 2024
    assert patched["reading_status"] == "read"
    assert len(patched["summary_md"]) == 20_000

    # Linked papers on node detail ordered by updated_at DESC.
    p3 = make_paper(client, title="Later Paper", node_id=NODE)
    linked = check(client.get(f"{API}/nodes/{NODE}"))["linked_papers"]
    assert [x["id"] for x in linked] == [p3["id"], p1["id"]]

    cleared = check(
        client.patch(f"{API}/papers/{p1['id']}", json={"node_id": None, "year": None})
    )
    assert cleared["node_id"] is None and cleared["node_title"] is None
    assert cleared["year"] is None
    assert cleared["unmet_prerequisites"] == []
    error(client.patch(f"{API}/papers/{p1['id']}", json={"title": None}))
    error(
        client.patch(f"{API}/papers/{p1['id']}", json={"node_id": "missing_node"}),
        "NOT_FOUND",
        404,
    )

    # Deleting a node keeps the paper and sets node_id to null.
    check(client.delete(f"{API}/nodes/{NODE}"))
    orphan = check(client.get(f"{API}/papers/{p3['id']}"))
    assert orphan["node_id"] is None and orphan["node_title"] is None

    # Create a new node-linked check for mastery invariant on OTHER_NODE.
    before_other = node_progress(client, OTHER_NODE)
    make_paper(client, title="Other Node Paper", node_id=OTHER_NODE)
    assert node_progress(client, OTHER_NODE) == before_other
    assert before["mastery_status"] == "not_started"


def test_pdf_upload_headers_security_replace_and_cleanup(client, tmp_path):
    before = node_progress(client, NODE)
    paper = make_paper(client)
    pid = paper["id"]
    pdf_url = f"{API}/papers/{pid}/pdf"

    # Missing paper and missing attachment return 404.
    error(
        client.post(
            f"{API}/papers/missing/pdf",
            files={"file": ("a.pdf", b"%PDF-1.4\nhello", "application/pdf")},
        ),
        "NOT_FOUND",
        404,
    )
    assert upload_files(tmp_path) == []
    error(client.get(pdf_url), "NOT_FOUND", 404)

    # Invalid magic bytes and empty file return 422 without leaving files.
    error(
        client.post(
            pdf_url, files={"file": ("bad.pdf", b"<html>not pdf</html>", "application/pdf")}
        )
    )
    error(client.post(pdf_url, files={"file": ("empty.pdf", b"", "application/pdf")}))
    assert upload_files(tmp_path) == []

    # Valid upload with path traversal / quote in filename.
    data1 = b"%PDF-1.4\nfirst pdf bytes\n%%EOF"
    uploaded = check(
        client.post(
            pdf_url,
            files={"file": ('../../etc/passwd"bad.pdf', data1, "application/pdf")},
        )
    )
    assert uploaded["has_pdf"] is True
    assert uploaded["pdf_url"] == pdf_url
    assert uploaded["pdf_size_bytes"] == len(data1)
    assert uploaded["pdf_uploaded_at"].endswith("Z")
    assert ".." not in uploaded["pdf_filename"]
    assert "/" not in uploaded["pdf_filename"]
    assert '"' not in uploaded["pdf_filename"]
    assert_no_storage_leaks(uploaded, tmp_path)

    files1 = upload_files(tmp_path)
    assert len(files1) == 1 and files1[0].suffix == ".pdf"
    assert files1[0].parent == (tmp_path / "uploads" / "pdfs").resolve()

    resp = client.get(pdf_url)
    assert resp.status_code == 200
    assert resp.content == data1
    assert resp.headers["content-type"] == "application/pdf"
    assert resp.headers["content-disposition"].startswith("inline;")
    assert "filename=" in resp.headers["content-disposition"]
    assert resp.headers["x-content-type-options"] == "nosniff"

    # Non-PDF replacement fails with 422 and preserves existing PDF on disk.
    error(client.post(pdf_url, files={"file": ("x.pdf", b"not-a-pdf", "application/pdf")}))
    assert upload_files(tmp_path) == files1
    assert client.get(pdf_url).content == data1

    # Valid replacement with Chinese filename removes the old disk file.
    data2 = b"%PDF-1.7\nsecond pdf content\n%%EOF"
    replaced = check(
        client.post(
            pdf_url,
            files={"file": ("脑电LaBraM论文.pdf", data2, "application/pdf")},
        )
    )
    assert replaced["pdf_filename"] == "脑电LaBraM论文.pdf"
    assert replaced["pdf_size_bytes"] == len(data2)
    assert_no_storage_leaks(replaced, tmp_path)
    files2 = upload_files(tmp_path)
    assert len(files2) == 1 and files2[0] != files1[0]
    resp2 = client.get(pdf_url)
    assert resp2.status_code == 200
    assert resp2.content == data2
    assert "filename*=UTF-8''" in resp2.headers["content-disposition"]
    assert resp2.headers["x-content-type-options"] == "nosniff"

    # DELETE pdf clears metadata and removes disk file; second DELETE is idempotent.
    removed = check(client.delete(pdf_url))
    assert removed["has_pdf"] is False
    assert all(
        removed[k] is None
        for k in ("pdf_filename", "pdf_size_bytes", "pdf_uploaded_at", "pdf_url")
    )
    assert upload_files(tmp_path) == []
    assert check(client.delete(pdf_url))["has_pdf"] is False
    error(client.get(pdf_url), "NOT_FOUND", 404)

    # Re-upload and delete the paper itself: disk file must be cleaned up.
    check(client.post(pdf_url, files={"file": ("paper.pdf", data1, "application/pdf")}))
    assert len(upload_files(tmp_path)) == 1
    assert check(client.delete(f"{API}/papers/{pid}")) == {"deleted_id": pid}
    assert upload_files(tmp_path) == []
    error(client.get(f"{API}/papers/{pid}"), "NOT_FOUND", 404)
    assert node_progress(client, NODE) == before


def test_pdf_oversize_rejected_without_residuals(client, tmp_path, monkeypatch):
    paper = make_paper(client)
    pdf_url = f"{API}/papers/{paper['id']}/pdf"
    data1 = b"%PDF-1.4\nexisting\n%%EOF"
    check(client.post(pdf_url, files={"file": ("keep.pdf", data1, "application/pdf")}))
    existing_files = upload_files(tmp_path)
    assert len(existing_files) == 1

    # Lower only MAX_PDF_BYTES to test streaming limit quickly without 50 MiB allocation.
    from backend.app.services import papers as papers_service

    monkeypatch.setattr(papers_service, "MAX_PDF_BYTES", 1024)
    error(
        client.post(
            pdf_url,
            files={"file": ("big.pdf", b"%PDF-1.4\n" + b"0" * 1024, "application/pdf")},
        ),
        "PAYLOAD_TOO_LARGE",
        413,
    )
    assert upload_files(tmp_path) == existing_files
    assert client.get(pdf_url).content == data1

    # Also test real > 50 MiB boundary via actual MAX_PDF_BYTES.
    monkeypatch.setattr(papers_service, "MAX_PDF_BYTES", MAX_PDF_BYTES)
    oversized_pdf = b"%PDF-1.4\n" + b"0" * MAX_PDF_BYTES
    error(
        client.post(
            pdf_url,
            files={"file": ("too-big.pdf", oversized_pdf, "application/pdf")},
        ),
        "PAYLOAD_TOO_LARGE",
        413,
    )
    assert upload_files(tmp_path) == existing_files
    assert client.get(pdf_url).content == data1

    oversized_raw = b"x" * (MAX_PDF_BYTES + 1)
    error(
        client.post(
            pdf_url,
            files={"file": ("raw-too-big.pdf", oversized_raw, "application/pdf")},
        ),
        "PAYLOAD_TOO_LARGE",
        413,
    )
    assert upload_files(tmp_path) == existing_files
    assert config.data_dir() == tmp_path
