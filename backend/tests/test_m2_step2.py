import asyncio
import json
import sqlite3
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from pathlib import Path
from threading import Event

import anyio
import httpx
import pytest
from fastapi.testclient import TestClient

from backend.app import db
from backend.app.main import app
from backend.app.services import papers as papers_service

API = "/api/v1"
DAY = "2026-12-31"
WEEK_START = "2026-12-28"
NODE = "dsp_fft"
OTHER_NODE = "python_numpy"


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


def node_progress(c, node_id=NODE):
    n = check(c.get(f"{API}/nodes/{node_id}"))
    return {k: n[k] for k in ("mastery_status", "mastery_source", "mastery_updated_at")}


def make_task(c, title="练习任务", task_date=DAY, status="todo", node_id=NODE):
    return check(
        c.post(
            API + "/tasks",
            json={
                "title": title,
                "task_date": task_date,
                "status": status,
                "node_id": node_id,
            },
        ),
        201,
    )


def make_log(c, study_date=DAY, minutes=30, node_id=NODE, task_id=None, summary=""):
    return check(
        c.post(
            API + "/study-logs",
            json={
                "study_date": study_date,
                "duration_minutes": minutes,
                "node_id": node_id,
                "task_id": task_id,
                "summary": summary,
            },
        ),
        201,
    )


def make_paper(c, title="LaBraM", reading_status="unread", node_id=NODE):
    return check(
        c.post(
            API + "/papers",
            json={
                "title": title,
                "reading_status": reading_status,
                "node_id": node_id,
            },
        ),
        201,
    )


def upload_files(data_dir: Path) -> list[Path]:
    folder = data_dir / "uploads" / "pdfs"
    if not folder.exists():
        return []
    return sorted(p for p in folder.iterdir() if p.is_file())


def test_p2_3_content_disposition_pure_chinese_and_mixed(client):
    p1 = make_paper(client, title="纯中文标题")
    p2 = make_paper(client, title="中英混合标题")
    pdf_bytes = b"%PDF-1.4\nhello\n%%EOF"

    check(
        client.post(
            f"{API}/papers/{p1['id']}/pdf",
            files={"file": ("脑电论文.pdf", pdf_bytes, "application/pdf")},
        )
    )
    resp1 = client.get(f"{API}/papers/{p1['id']}/pdf")
    assert resp1.status_code == 200
    disp1 = resp1.headers["content-disposition"]
    assert f'filename="{p1["id"]}.pdf"' in disp1
    assert "filename=\"pdf.pdf\"" not in disp1
    assert "filename*=UTF-8''" in disp1
    assert resp1.headers["x-content-type-options"] == "nosniff"

    check(
        client.post(
            f"{API}/papers/{p2['id']}/pdf",
            files={"file": ("脑电LaBraM论文.pdf", pdf_bytes, "application/pdf")},
        )
    )
    disp2 = client.get(f"{API}/papers/{p2['id']}/pdf").headers["content-disposition"]
    assert 'filename="LaBraM.pdf"' in disp2
    assert "filename*=UTF-8''" in disp2


def test_p2_3_streaming_magic_fail_fast_no_residuals(client, tmp_path):
    paper = make_paper(client, title="流式校验")
    pid = paper["id"]

    # Chunk 1 >= 5 bytes and invalid: must fail on the first chunk without reading chunk 2 or opening temp file.
    class FakeUpload:
        def __init__(self, chunks, filename="bad.pdf"):
            self._chunks = list(chunks)
            self.filename = filename
            self.reads = 0
            self.closed = False

        async def read(self, _size):
            self.reads += 1
            if not self._chunks:
                return b""
            return self._chunks.pop(0)

        async def close(self):
            self.closed = True

    first_bad = FakeUpload([b"NOTPDF" + b"x" * 1024, b"should-not-be-read"])
    with pytest.raises(Exception) as exc_info:
        asyncio.run(papers_service.save_paper_pdf(pid, first_bad))
    assert exc_info.value.status_code == 422
    assert exc_info.value.detail["code"] == "VALIDATION_ERROR"
    assert first_bad.reads == 1
    assert first_bad.closed is True
    assert upload_files(tmp_path) == []

    # Split invalid magic across chunk 1 (<5 bytes, creates temp file) and chunk 2: must unlink temp file.
    split_bad = FakeUpload([b"%P", b"XDF-1.4", b"never-read"])
    with pytest.raises(Exception) as exc_info2:
        asyncio.run(papers_service.save_paper_pdf(pid, split_bad))
    assert exc_info2.value.status_code == 422
    assert exc_info2.value.detail["code"] == "VALIDATION_ERROR"
    assert split_bad.reads == 2
    assert split_bad.closed is True
    assert upload_files(tmp_path) == []

    # Multi-chunk invalid upload through HTTP also returns 422 with zero residuals.
    error(
        client.post(
            f"{API}/papers/{pid}/pdf",
            files={
                "file": (
                    "multi.pdf",
                    b"NOTPDF" + b"x" * (65536 * 3),
                    "application/pdf",
                )
            },
        ),
        "VALIDATION_ERROR",
        422,
    )
    assert upload_files(tmp_path) == []


def test_weekly_goals_crud_aggregation_and_mastery_invariant(client):
    before = node_progress(client, NODE)

    # Logs outside and inside [2026-12-28, 2027-01-03].
    make_log(client, study_date="2026-12-27", minutes=50, node_id=NODE)
    make_log(client, study_date="2026-12-28", minutes=25, node_id=NODE)
    make_log(client, study_date="2027-01-03", minutes=35, node_id=NODE)
    make_log(client, study_date="2026-12-30", minutes=40, node_id=OTHER_NODE)
    make_log(client, study_date="2027-01-04", minutes=60, node_id=NODE)

    bound = check(
        client.post(
            API + "/weekly-goals",
            json={
                "week_start": WEEK_START,
                "title": "掌握 FFT",
                "target_minutes": 180,
                "node_id": NODE,
                "note": "先看直觉",
            },
        ),
        201,
    )
    assert bound["actual_minutes"] == 60
    assert bound["node_title"]
    assert bound["status"] == "active"

    global_goal = check(
        client.post(
            API + "/weekly-goals",
            json={
                "week_start": WEEK_START,
                "title": "全站学习",
                "target_minutes": 200,
                "status": "completed",
            },
        ),
        201,
    )
    assert global_goal["actual_minutes"] == 100
    assert global_goal["node_id"] is None and global_goal["node_title"] is None

    # Filters and empty match.
    assert [
        g["id"]
        for g in check(
            client.get(
                API + "/weekly-goals",
                params={"week_start": WEEK_START, "status": "completed"},
            )
        )["items"]
    ] == [global_goal["id"]]
    assert check(
        client.get(API + "/weekly-goals", params={"week_start": "2026-01-05"})
    ) == {"items": []}

    # Partial PATCH preserves omitted fields, explicit node_id: null widens aggregation.
    patched = check(
        client.patch(
            f"{API}/weekly-goals/{bound['id']}",
            json={"node_id": None, "status": "archived"},
        )
    )
    assert patched["title"] == "掌握 FFT"
    assert patched["target_minutes"] == 180
    assert patched["note"] == "先看直觉"
    assert patched["status"] == "archived"
    assert patched["node_id"] is None and patched["node_title"] is None
    assert patched["actual_minutes"] == 100

    # Validation errors.
    error(client.patch(f"{API}/weekly-goals/{bound['id']}", json={"title": None}))
    error(client.patch(f"{API}/weekly-goals/{bound['id']}", json={"status": "done"}))
    error(
        client.patch(
            f"{API}/weekly-goals/{bound['id']}", json={"node_id": "missing_node"}
        ),
        "NOT_FOUND",
        404,
    )

    assert check(client.delete(f"{API}/weekly-goals/{bound['id']}")) == {
        "deleted_id": bound["id"]
    }
    error(client.delete(f"{API}/weekly-goals/{bound['id']}"), "NOT_FOUND", 404)
    assert node_progress(client, NODE) == before


def test_focus_sessions_single_running_finish_cancel_and_invariants(client):
    before = node_progress(client, NODE)
    task = make_task(client, title="看视频并总结", node_id=NODE)

    # Validation errors.
    error(client.post(API + "/focus-sessions/start", json={"mode": "pomodoro"}))
    error(
        client.post(
            API + "/focus-sessions/start",
            json={"mode": "pomodoro", "planned_minutes": 0},
        )
    )
    error(
        client.post(
            API + "/focus-sessions/start",
            json={"mode": "pomodoro", "planned_minutes": 181},
        )
    )
    error(
        client.post(
            API + "/focus-sessions/start",
            json={"mode": "stopwatch", "node_id": "missing_node"},
        ),
        "NOT_FOUND",
        404,
    )
    error(
        client.post(
            API + "/focus-sessions/start",
            json={"mode": "stopwatch", "task_id": "missing_task"},
        ),
        "NOT_FOUND",
        404,
    )

    # Start pomodoro session; second start must return 409 CONFLICT.
    s1 = check(
        client.post(
            API + "/focus-sessions/start",
            json={
                "mode": "pomodoro",
                "planned_minutes": 25,
                "node_id": NODE,
                "task_id": task["id"],
                "note": "默认总结",
            },
        ),
        201,
    )
    assert s1["status"] == "running" and s1["study_log_id"] is None
    assert s1["node_title"] and s1["task_title"] == "看视频并总结"
    error(
        client.post(API + "/focus-sessions/start", json={"mode": "stopwatch"}),
        "CONFLICT",
        409,
    )

    # active_session is still returned even when filtering by status=completed.
    listing = check(client.get(API + "/focus-sessions", params={"status": "completed"}))
    assert listing["items"] == []
    assert listing["active_session"]["id"] == s1["id"]

    # Finish explicitly: writes study_log, increments task actual_minutes, does NOT change mastery_status.
    finished = check(
        client.post(
            f"{API}/focus-sessions/{s1['id']}/finish",
            json={
                "study_date": DAY,
                "duration_minutes": 25,
                "summary": "专注完成",
            },
        )
    )
    sess = finished["session"]
    slog = finished["study_log"]
    assert sess["status"] == "completed"
    assert sess["ended_at"].endswith("Z")
    assert sess["duration_minutes"] == 25
    assert sess["study_log_id"] == slog["id"]
    assert slog["study_date"] == DAY
    assert slog["duration_minutes"] == 25
    assert slog["node_id"] == NODE and slog["task_id"] == task["id"]
    assert slog["summary"] == "专注完成"
    assert check(client.get(API + "/tasks"))["items"][0]["actual_minutes"] == 25
    assert node_progress(client, NODE) == before

    # Completed session cannot be finished or cancelled again.
    error(client.post(f"{API}/focus-sessions/{s1['id']}/finish"), "CONFLICT", 409)
    error(client.post(f"{API}/focus-sessions/{s1['id']}/cancel"), "CONFLICT", 409)

    # Cancel stopwatch session: does not create study_logs or mutate task/node.
    logs_before = len(check(client.get(API + "/study-logs"))["items"])
    s2 = check(
        client.post(
            API + "/focus-sessions/start",
            json={"mode": "stopwatch", "node_id": NODE, "task_id": task["id"]},
        ),
        201,
    )
    assert s2["planned_minutes"] is None
    cancelled = check(client.post(f"{API}/focus-sessions/{s2['id']}/cancel"))
    assert cancelled["status"] == "cancelled"
    assert cancelled["ended_at"].endswith("Z")
    assert cancelled["study_log_id"] is None
    assert len(check(client.get(API + "/study-logs"))["items"]) == logs_before
    assert check(client.get(API + "/tasks"))["items"][0]["actual_minutes"] == 25
    assert node_progress(client, NODE) == before
    error(client.post(f"{API}/focus-sessions/{s2['id']}/cancel"), "CONFLICT", 409)
    error(client.post(f"{API}/focus-sessions/{s2['id']}/finish"), "CONFLICT", 409)

    # Auto-duration clamping: immediate finish -> 1, backdated 25m -> 25, backdated 30h -> 1440.
    for backdate_delta, expected_duration in [
        (None, 1),
        (timedelta(minutes=25), 25),
        (timedelta(hours=30), 1440),
    ]:
        s = check(
            client.post(
                API + "/focus-sessions/start",
                json={"mode": "stopwatch", "note": "自动时长测试"},
            ),
            201,
        )
        if backdate_delta is not None:
            past = (datetime.now(UTC) - backdate_delta).isoformat().replace("+00:00", "Z")
            with db.transaction(True) as conn:
                conn.execute(
                    "UPDATE focus_sessions SET started_at=? WHERE id=?",
                    (past, s["id"]),
                )
        res = check(client.post(f"{API}/focus-sessions/{s['id']}/finish"))
        assert res["session"]["duration_minutes"] == expected_duration
        assert res["study_log"]["duration_minutes"] == expected_duration
        assert res["study_log"]["summary"] == "自动时长测试"

    # Active session is now None; date filter works.
    all_sessions = check(client.get(API + "/focus-sessions", params={"limit": 2}))
    assert all_sessions["active_session"] is None
    assert len(all_sessions["items"]) == 2
    assert (
        check(
            client.get(
                API + "/focus-sessions",
                params={"date_from": "2099-01-01"},
            )
        )["items"]
        == []
    )


def test_reflections_crud_and_validation(client):
    daily = check(
        client.put(
            f"{API}/reflections/daily/{DAY}",
            json={"content_md": "# 每日复盘\n今天学了 FFT。", "mood": "steady"},
        )
    )
    assert daily["period_type"] == "daily" and daily["period_key"] == DAY
    assert daily["mood"] == "steady" and daily["updated_at"].endswith("Z")

    long_md = "复" * 25_000
    weekly = check(
        client.put(
            f"{API}/reflections/weekly/{WEEK_START}",
            json={"content_md": long_md, "mood": "focused"},
        )
    )
    assert len(weekly["content_md"]) == 25_000

    # Validation checks.
    error(
        client.put(
            f"{API}/reflections/daily/{DAY}", json={"content_md": "x" * 200_001}
        )
    )
    error(
        client.put(
            f"{API}/reflections/monthly/{DAY}", json={"content_md": "bad type"}
        )
    )
    error(
        client.put(
            f"{API}/reflections/daily/2026-02-29", json={"content_md": "bad date"}
        )
    )
    error(client.get(API + "/reflections", params={"limit": 101}))

    assert [
        r["period_key"]
        for r in check(
            client.get(API + "/reflections", params={"period_type": "daily"})
        )["items"]
    ] == [DAY]
    assert check(
        client.get(
            API + "/reflections",
            params={"key_from": "2026-12-30", "key_to": "2026-12-31"},
        )
    )["items"] == [daily]

    assert check(client.delete(f"{API}/reflections/daily/{DAY}")) == {
        "deleted": True,
        "period_type": "daily",
        "period_key": DAY,
    }
    error(client.delete(f"{API}/reflections/daily/{DAY}"), "NOT_FOUND", 404)


def test_learning_analytics_streak_domains_papers_and_empty_state(client):
    # Empty state.
    empty = check(
        client.get(API + "/analytics/learning", params={"days": 7, "end_date": DAY})
    )
    assert empty["days"] == 7
    assert empty["start_date"] == "2026-12-25"
    assert empty["end_date"] == DAY
    assert len(empty["daily_minutes"]) == 7
    assert [d["date"] for d in empty["daily_minutes"]] == [
        "2026-12-25",
        "2026-12-26",
        "2026-12-27",
        "2026-12-28",
        "2026-12-29",
        "2026-12-30",
        "2026-12-31",
    ]
    assert empty["total_minutes_in_range"] == 0
    assert empty["active_days_in_range"] == 0
    assert empty["current_streak_days"] == 0
    assert len(empty["by_domain"]) == 8
    assert all(d["minutes"] == 0 for d in empty["by_domain"])
    assert empty["papers_summary"] == {
        "total": 0,
        "unread": 0,
        "reading": 0,
        "read": 0,
    }

    # Validation errors.
    error(client.get(API + "/analytics/learning", params={"days": 0}))
    error(client.get(API + "/analytics/learning", params={"days": 91}))
    error(client.get(API + "/analytics/learning", params={"end_date": "2026-02-29"}))

    # Streak with end_date == 0 keeps prior consecutive days.
    make_log(client, study_date="2026-12-29", minutes=20, node_id=NODE)
    make_log(client, study_date="2026-12-30", minutes=40, node_id=OTHER_NODE)
    stats1 = check(
        client.get(API + "/analytics/learning", params={"days": 3, "end_date": DAY})
    )
    assert stats1["current_streak_days"] == 2
    assert stats1["total_minutes_in_range"] == 60
    assert stats1["active_days_in_range"] == 2

    # Streak extends past start_date and increments when end_date has a log.
    make_log(client, study_date="2026-12-28", minutes=15, node_id=NODE)
    make_log(client, study_date="2026-12-31", minutes=25, node_id=NODE)
    stats2 = check(
        client.get(API + "/analytics/learning", params={"days": 2, "end_date": DAY})
    )
    assert stats2["current_streak_days"] == 4
    assert stats2["total_minutes_in_range"] == 65
    assert stats2["active_days_in_range"] == 2

    # Gap on both end_date and end_date - 1 yields streak == 0.
    stats_gap = check(
        client.get(
            API + "/analytics/learning", params={"days": 3, "end_date": "2027-01-02"}
        )
    )
    assert stats_gap["current_streak_days"] == 0

    # tasks_completed counts only status == 'done' on each task_date.
    make_task(client, title="done1", task_date=DAY, status="done")
    make_task(client, title="todo1", task_date=DAY, status="todo")
    make_task(client, title="prog1", task_date=DAY, status="in_progress")
    make_paper(client, title="P1", reading_status="unread")
    make_paper(client, title="P2", reading_status="reading")
    make_paper(client, title="P3", reading_status="read")
    make_paper(client, title="P4", reading_status="read")
    check(client.patch(f"{API}/nodes/{NODE}", json={"mastery_status": "mastered"}))

    full = check(
        client.get(API + "/analytics/learning", params={"days": 4, "end_date": DAY})
    )
    day_map = {d["date"]: d for d in full["daily_minutes"]}
    assert day_map[DAY]["tasks_completed"] == 1
    assert day_map["2026-12-30"]["minutes"] == 40
    domain_map = {d["domain_id"]: d for d in full["by_domain"]}
    assert domain_map["dsp"]["minutes"] == 60
    assert domain_map["dsp"]["mastered_nodes"] == 1
    assert domain_map["python_sci"]["minutes"] == 40
    assert full["papers_summary"] == {
        "total": 4,
        "unread": 1,
        "reading": 1,
        "read": 2,
    }


def test_export_data_v1_1_complete_and_no_storage_leaks(client, tmp_path):
    check(client.put(f"{API}/nodes/{NODE}/note", json={"content_md": "导出笔记"}))
    paper = make_paper(client, title="导出文献", reading_status="reading")
    check(
        client.post(
            f"{API}/papers/{paper['id']}/pdf",
            files={"file": ("export.pdf", b"%PDF-1.4\nexport\n%%EOF", "application/pdf")},
        )
    )
    goal = check(
        client.post(
            API + "/weekly-goals",
            json={"week_start": WEEK_START, "title": "导出目标", "target_minutes": 90},
        ),
        201,
    )
    sess = check(
        client.post(
            API + "/focus-sessions/start",
            json={"mode": "pomodoro", "planned_minutes": 25, "node_id": NODE},
        ),
        201,
    )
    check(
        client.post(
            f"{API}/focus-sessions/{sess['id']}/finish",
            json={"study_date": DAY, "duration_minutes": 25, "summary": "导出专注"},
        )
    )
    check(
        client.put(
            f"{API}/reflections/daily/{DAY}",
            json={"content_md": "导出复盘", "mood": "calm"},
        )
    )

    resp = client.get(API + "/export/data")
    assert resp.status_code == 200
    assert "attachment" in resp.headers["content-disposition"]
    raw_text = resp.text
    assert "pdf_storage_key" not in raw_text
    assert str(tmp_path) not in raw_text
    assert "uploads/pdfs" not in raw_text

    data = json.loads(raw_text)
    assert data["export_version"] == "1.1"
    assert data["db_schema_version"] == 2
    assert data["exported_at"].endswith("Z")
    for key in (
        "domains",
        "nodes",
        "edges",
        "tasks",
        "study_logs",
        "node_notes",
        "papers",
        "weekly_goals",
        "focus_sessions",
        "reflections",
    ):
        assert key in data
    assert len(data["domains"]) == 8 and len(data["nodes"]) == 32
    assert data["node_notes"][0]["content_md"] == "导出笔记"
    assert len(data["papers"]) == 1 and data["papers"][0]["has_pdf"] is True
    assert data["papers"][0]["pdf_url"] == f"/api/v1/papers/{paper['id']}/pdf"
    assert data["weekly_goals"][0]["id"] == goal["id"]
    assert data["weekly_goals"][0]["actual_minutes"] == 25
    assert data["focus_sessions"][0]["id"] == sess["id"]
    assert data["reflections"][0]["content_md"] == "导出复盘"


def upload_pdf(client, url, data=b"%PDF-new"):
    return client.post(url, files={"file": ("test.pdf", data, "application/pdf")})


def change_pdf(client, url, action):
    if action == "replace":
        return upload_pdf(client, url)
    return client.delete(url if action == "detach" else url.removesuffix("/pdf"))


@pytest.mark.parametrize("action", ["replace", "detach", "delete", "response"])
def test_r1_rollback(client, tmp_path, monkeypatch, action):
    url = f"{API}/papers/{make_paper(client)['id']}/pdf"
    check(upload_pdf(client, url, b"%PDF-original"))
    before = upload_files(tmp_path)
    connect = sqlite3.connect
    injected = Event()

    def reject_commit(*args, **kwargs):
        conn = connect(*args, **kwargs)

        def authorize(op, name, *unused):
            if (
                op == sqlite3.SQLITE_TRANSACTION
                and name == "COMMIT"
                and conn.total_changes
            ):
                injected.set()
                return sqlite3.SQLITE_DENY
            return sqlite3.SQLITE_OK

        conn.set_authorizer(authorize)
        return conn

    def broken_response(*args):
        injected.set()
        raise RuntimeError("response failed")

    with monkeypatch.context() as patch:
        if action == "response":
            patch.setattr(papers_service, "get_paper", broken_response)
            action = "replace"
        else:
            patch.setattr(sqlite3, "connect", reject_commit)
        response = change_pdf(
            TestClient(app, raise_server_exceptions=False), url, action
        )
        assert injected.is_set() and response.status_code == 500
    assert client.get(url).content == b"%PDF-original"
    assert upload_files(tmp_path) == before


@pytest.mark.parametrize("action", ["replace", "detach", "delete"])
def test_r1_cleanup(client, monkeypatch, caplog, action):
    url = f"{API}/papers/{make_paper(client)['id']}/pdf"
    check(upload_pdf(client, url, b"%PDF-old"))

    def denied(key):
        raise PermissionError("cleanup denied")

    monkeypatch.setattr(papers_service, "remove_pdf_file", denied)
    check(change_pdf(client, url, action))
    assert any(record.levelname == "WARNING" for record in caplog.records)
    if action == "replace":
        assert client.get(url).content == b"%PDF-new"
    else:
        error(client.get(url), "NOT_FOUND", 404)


def test_r1_slow_disk(client, monkeypatch):
    url = f"{API}/papers/{make_paper(client)['id']}/pdf"
    started, resume = Event(), Event()
    original = papers_service._open_temp

    def slow_open(folder, path):
        stream = original(folder, path)
        write = stream.write

        def slow_write(chunk):
            started.set()
            assert resume.wait(10)
            return write(chunk)

        stream.write = slow_write
        return stream

    monkeypatch.setattr(papers_service, "_open_temp", slow_open)
    with ThreadPoolExecutor(2) as pool:
        upload = pool.submit(upload_pdf, client, url)
        try:
            assert started.wait(3)
            save = pool.submit(
                TestClient(app).put,
                f"{API}/reflections/daily/{DAY}",
                json={"content_md": "并发保存"},
            )
            check(save.result(timeout=3))
        finally:
            resume.set()
        check(upload.result())


@pytest.mark.parametrize("day", ["2026-12-29", "9999-12-27"])
@pytest.mark.parametrize("method", ["post", "patch", "get"])
def test_r1_goal(client, method, day):
    url = API + "/weekly-goals"
    valid = {"week_start": "9999-12-20", "title": "goal"}
    goal = check(client.post(url, json=valid), 201)
    if method == "post":
        error(client.post(url, json=dict(valid, week_start=day)))
    elif method == "patch":
        url += "/" + goal["id"]
        check(client.patch(url, json={"week_start": WEEK_START}))
        error(client.patch(url, json={"week_start": day}))
    else:
        check(client.get(url, params={"week_start": WEEK_START}))
        error(client.get(url, params={"week_start": day}))


@pytest.mark.parametrize("method", ["PUT", "DELETE"])
def test_r1_weekly(client, method):
    url = API + "/reflections/weekly/"
    body = {"content_md": "复盘"}
    check(client.put(url + WEEK_START, json=body))
    check(client.delete(url + WEEK_START))
    error(
        client.request(
            method, url + "2026-12-29", json=body if method == "PUT" else None
        )
    )


@pytest.mark.parametrize("days,logged", [(14, False), (1, False), (1, True)])
def test_r1_min_date(client, days, logged):
    if logged:
        make_log(client, study_date="0001-01-01")
    response = client.get(
        API + "/analytics/learning", params={"end_date": "0001-01-01", "days": days}
    )
    if days == 14:
        error(response)
    else:
        assert check(response)["current_streak_days"] == int(logged)


@pytest.mark.parametrize("phase", ["before", "queued", "during", "after"])
def test_r2_cancel_pdf(client, tmp_path, monkeypatch, phase):
    paper_id = make_paper(client)["id"]
    url = f"{API}/papers/{paper_id}/pdf"
    check(upload_pdf(client, url, b"%PDF-old"))

    def storage_key():
        with db.transaction() as conn:
            return conn.execute(
                "SELECT pdf_storage_key FROM papers WHERE id=?", (paper_id,)
            ).fetchone()[0]

    old_key = storage_key()
    reached = Event()
    release = Event()
    finished = Event()
    save = papers_service.save
    commit = papers_service._commit_pdf
    run_sync = anyio.to_thread.run_sync

    def paused_save(*args):
        save(*args)
        reached.set()
        assert release.wait(5)

    def tracked_commit(*args):
        try:
            return commit(*args)
        finally:
            finished.set()

    queued_args = None

    async def run_at_boundary(func, *args, **kwargs):
        nonlocal queued_args
        if phase == "queued" and func is tracked_commit:
            queued_args = args
            limiter = anyio.CapacityLimiter(1)
            limiter.acquire_on_behalf_of_nowait("busy")
            try:
                async def observe_queue():
                    while not limiter.statistics().tasks_waiting:
                        await asyncio.sleep(0)
                    reached.set()

                observer = asyncio.create_task(observe_queue())
                try:
                    return await run_sync(func, *args, limiter=limiter, **kwargs)
                finally:
                    observer.cancel()
            finally:
                limiter.release_on_behalf_of("busy")
        result = await run_sync(func, *args, **kwargs)
        if (phase == "before" and func is papers_service.os.replace) or (
            phase == "after" and func is tracked_commit
        ):
            reached.set()
            await asyncio.Event().wait()
        return result

    async def cancel_request():
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as ac:
            task = asyncio.create_task(
                ac.post(url, files={"file": ("new.pdf", b"%PDF-new", "application/pdf")})
            )
            try:
                assert await asyncio.to_thread(reached.wait, 5)
                task.cancel()
                asyncio.get_running_loop().call_soon(release.set)
                with pytest.raises(asyncio.CancelledError):
                    await task
            finally:
                release.set()
            if phase == "queued":
                assert not finished.is_set()
                # Even if a dispatched worker starts late, it must not commit.
                assert queued_args is not None
                await asyncio.to_thread(tracked_commit, *queued_args)
            elif phase != "before":
                assert await asyncio.to_thread(finished.wait, 5)

    with monkeypatch.context() as patch:
        if phase == "during":
            patch.setattr(papers_service, "save", paused_save)
        patch.setattr(papers_service, "_commit_pdf", tracked_commit)
        patch.setattr(anyio.to_thread, "run_sync", run_at_boundary)
        asyncio.run(cancel_request())

    key = storage_key()
    keep_old = phase in ("before", "queued")
    assert (key == old_key) == keep_old
    expected = b"%PDF-old" if keep_old else b"%PDF-new"
    path = tmp_path / "uploads" / "pdfs" / key
    assert upload_files(tmp_path) == [path]
    assert path.read_bytes() == expected
    response = client.get(url)
    assert response.status_code == 200 and response.content == expected


def test_r2_legacy_weekly(client):
    url = API + "/reflections/weekly/"
    monday = check(client.put(url + WEEK_START, json={"content_md": "Monday"}))
    key = "2026-12-29"
    with db.transaction(write=True) as conn:
        conn.execute(
            "INSERT INTO reflections(period_type, period_key, content_md, mood, updated_at) "
            "VALUES ('weekly', ?, 'legacy', '', ?)", (key, monday["updated_at"])
        )

    def history():
        return check(client.get(API + "/reflections", params={"period_type": "weekly"}))["items"]

    assert {r["period_key"]: r["content_md"] for r in history()} == {
        WEEK_START: "Monday", key: "legacy"
    }
    error(client.put(url + key, json={"content_md": "edited"}))
    assert check(client.delete(url + key)) == {
        "period_type": "weekly", "period_key": key, "deleted": True
    }
    error(client.delete(url + key))
    assert history() == [monday]
