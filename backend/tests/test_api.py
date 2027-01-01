from copy import deepcopy
from graphlib import TopologicalSorter

import pytest
from fastapi.testclient import TestClient

from backend.app import config, db
from backend.app.main import app

API = "/api/v1"
DAY = "2026-12-31"
NODE = "dsp_fft"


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


def task(c, key=NODE):
    return check(
        c.post(
            API + "/tasks", json={"title": "练习", "task_date": DAY, "node_id": key}
        ),
        201,
    )


def log(c, key=NODE, task_id=None, minutes=30):
    return check(
        c.post(
            API + "/study-logs",
            json={
                "study_date": DAY,
                "duration_minutes": minutes,
                "node_id": key,
                "task_id": task_id,
            },
        ),
        201,
    )


def export(c):
    return check(c.get(API + "/tree/export"))


def patch(c, key=NODE, **changes):
    return check(c.patch(API + "/nodes/" + key, json=changes))


def load(c, tree, mode="merge", preserve=True):
    return c.post(
        API + "/tree/import",
        json={"mode": mode, "preserve_progress": preserve, "tree": tree},
    )


def test_seed(client):
    data = check(client.get(API + "/tree"))
    assert {d["id"] for d in data["domains"]} == {
        "python_sci",
        "math_foundations",
        "dsp",
        "eeg_bci",
        "ml_dl",
        "pytorch",
        "transformer_pretrain",
        "labram_repro",
    }
    assert all(3 <= d["node_count"] <= 5 for d in data["domains"])
    assert data["summary"]["core_nodes"] == 18
    nodes = data["nodes"]
    graph = {n["id"]: n["prerequisite_ids"] for n in nodes}
    assert len(list(TopologicalSorter(graph).static_order())) == len(nodes) == 32
    for n in nodes:
        assert all(
            n[k]
            for k in (
                "title",
                "plain_intro",
                "why_learn",
                "bci_connection",
                "learning_topics",
                "practice_tasks",
                "estimated_minutes",
            )
        )
        assert len(n["mastery_criteria"]) >= 2
        assert len(n["recommended_resources"]) >= 1
        assert any("GPT 提问卡" in r["title"] for r in n["recommended_resources"])
        assert all(
            r["url"] == "" or r["url"].startswith(("https://", "http://"))
            for r in n["recommended_resources"]
        )
        assert n["mastery_source"] == "manual"
    assert len(data["edges"]) == sum(map(len, graph.values()))


def test_restart(client):
    patch(client, title="自定义")
    t = task(client)
    log(client, task_id=t["id"])
    db.initialize()
    with db.transaction() as conn:
        assert [
            conn.execute("PRAGMA " + p).fetchone()[0]
            for p in ("foreign_keys", "journal_mode", "busy_timeout")
        ] == [1, "wal", 5000]
        assert conn.execute("SELECT count(*) FROM schema_migrations").fetchone()[0] == 2
    health = check(client.get(API + "/health"))
    assert (
        health["app_version"] == "0.2.0"
        and health["api_version"] == "1.1"
        and health["db_schema_version"] == 2
    )
    n = check(client.get(API + "/nodes/" + NODE))
    assert (
        n["title"] == "自定义"
        and n["linked_task_count"] == 1
        and n["logged_minutes"] == 30
    )


def test_cycle(client):
    before = check(client.get(API + "/tree"))
    for key, parent in [(NODE, NODE), ("python_numpy", NODE)]:
        details = error(
            client.patch(API + "/nodes/" + key, json={"prerequisite_ids": [parent]}),
            "CYCLE_DETECTED",
        )
        cycle = details["cycle_path"]
        assert cycle[0] == cycle[-1] and key in cycle
    assert check(client.get(API + "/tree")) == before


def test_cross_prereq(client):
    n = patch(client, mastery_status="in_progress")
    assert n["warning"] and n["mastery_updated_at"].endswith("Z")
    assert task(client)["unmet_prerequisites"] == n["unmet_prerequisites"]
    assert patch(client, mastery_status="mastered")["warning"]
    for key in n["prerequisite_ids"]:
        patch(client, key, mastery_status="mastered")
    assert task(client)["unmet_prerequisites"] == []


def test_mastery_and_overview(client):
    before = patch(client, mastery_status="review_needed")
    t = task(client)
    path = API + "/tasks/" + t["id"]
    log(client, task_id=t["id"])
    log(client, task_id=t["id"], minutes=20)
    done = check(client.patch(path, json={"status": "done"}))
    assert (
        done["mastery_reminder"]
        and done["completed_at"].endswith("Z")
        and done["actual_minutes"] == 50
    )
    assert not check(client.patch(path, json={"status": "done"}))["mastery_reminder"]
    n = check(client.get(API + "/nodes/" + NODE))
    for k in ["mastery_status", "mastery_source", "mastery_updated_at"]:
        assert before[k] == n[k]
    assert n["logged_minutes"] == 50 and n["completed_task_count"] == 1
    assert n["linked_tasks"][0]["status"] == "done" and len(n["recent_study_logs"]) == 2
    result = check(
        client.get(
            API + "/study-logs",
            params={"date_from": DAY, "date_to": DAY, "task_id": t["id"], "limit": 1},
        )
    )
    assert result["total_minutes"] == 50 and len(result["items"]) == 1
    stats = check(client.get(API + "/progress/overview", params={"date": DAY}))
    assert stats["today_tasks_completed"] == stats["active_study_days"] == 1
    assert stats["today_logged_minutes"] == stats["total_logged_minutes"] == 50
    assert sum(d["logged_minutes"] for d in stats["by_domain"]) == 50
    assert check(client.patch(path, json={"status": "todo"}))["completed_at"] is None


def test_history(client):
    key = task(client)["id"]
    a, b = [log(client, task_id=key) for _ in range(2)]
    result = check(client.delete(API + "/nodes/" + NODE))
    assert (
        result["unlinked_task_count"] == 1
        and result["unlinked_log_count"] == 2
        and result["removed_edge_count"] >= 2
    )
    assert all(
        r["node_id"] is None for r in check(client.get(API + "/study-logs"))["items"]
    )
    check(client.delete(API + "/study-logs/" + a["id"]))
    t = check(client.get(API + "/tasks"))["items"][0]
    assert t["node_id"] is None and t["actual_minutes"] == 30
    check(client.patch(API + "/tasks/" + key, json={"actual_minutes": 1}))
    check(client.delete(API + "/study-logs/" + b["id"]))
    assert check(client.get(API + "/tasks"))["items"][0]["actual_minutes"] == 0
    log(client, None, key)
    check(client.delete(API + "/tasks/" + key))
    assert check(client.get(API + "/study-logs"))["items"][0]["task_id"] is None


def test_merge_and_replace(client):
    n = patch(client, mastery_status="mastered")
    t = task(client)
    log(client, task_id=t["id"])
    task(client, "python_numpy")
    package = export(client)
    row = next(x for x in package["nodes"] if x["id"] == NODE)
    row.update(title="新版", mastery_status="not_started")
    package["nodes"] = [row, dict(row, id="another")]
    result = check(load(client, package))
    assert result["nodes_created"] == result["nodes_updated"] == 1
    updated = check(client.get(API + "/nodes/" + NODE))
    assert (
        updated["mastery_status"] == "mastered"
        and updated["mastery_updated_at"] == n["mastery_updated_at"]
    )
    assert updated["title"] == "新版" and updated["logged_minutes"] == 30
    error(load(client, package, "replace"))
    for entry in package["nodes"]:
        entry["prerequisite_ids"] = []
    package["domains"] = [d for d in package["domains"] if d["id"] == "dsp"]
    assert check(load(client, package, "replace"))["nodes_removed"] == 31
    snapshot = client.get(API + "/export/data")
    assert "attachment" in snapshot.headers["Content-Disposition"]
    data = check(snapshot)
    assert len(data["domains"]) == 1 and len(data["nodes"]) == 2 and not data["edges"]
    assert {t["node_id"] for t in data["tasks"]} == {NODE, None}
    assert data["study_logs"][0]["node_id"] == NODE
    check(load(client, dict(package, nodes=[]), "replace"))
    assert check(client.get(API + "/study-logs"))["items"][0]["node_id"] is None
    check(client.post(API + "/tree/seed/reset"))
    assert check(client.get(API + "/health"))["node_count"] == 32


def test_invalid_import(client):
    before = check(client.get(API + "/tree"))
    package = export(client)
    error(
        client.post(
            API + "/tree/import",
            content=b'{"mode":',
            headers={"content-type": "application/json"},
        )
    )
    for change in [
        {"title": "  "},
        {"priority": "unknown"},
        {"prerequisite_ids": ["missing"]},
        {"estimated_minutes": True},
        {
            "recommended_resources": [
                {"type": "doc", "title": "x", "url": "javascript:x"}
            ]
        },
    ]:
        bad = deepcopy(package)
        bad["nodes"][-1].update(change)
        error(load(client, bad))
    bad = deepcopy(package)
    del bad["nodes"][0]["prerequisite_ids"]
    error(load(client, bad))
    error(load(client, dict(package, nodes=package["nodes"] * 2)))
    error(load(client, dict(package, schema_version="2")))
    package["nodes"] = [dict(package["nodes"][0], prerequisite_ids=[NODE])]
    error(load(client, package), "CYCLE_DETECTED")
    assert check(client.get(API + "/tree")) == before


def test_empty(client):
    tree = check(client.get(API + "/tree?q=no-match-zzz"))
    assert (
        not tree["nodes"] and not tree["edges"] and tree["summary"]["total_nodes"] == 32
    )
    assert check(client.get(API + "/tasks?task_date=" + DAY)) == {"items": []}
    assert check(client.get(API + "/study-logs")) == {"items": [], "total_minutes": 0}
    check(
        load(client, {"schema_version": "1.0", "nodes": [], "domains": []}, "replace")
    )
    db.initialize()
    stats = check(client.get(API + "/progress/overview"))
    assert not stats["by_domain"] and not any(stats["tree_summary"].values())
    assert stats["today_tasks_total"] == stats["today_logged_minutes"] == 0


def test_create_and_filter(client):
    data = check(client.get(API + "/tree/export?include_progress=false"))
    n = data["nodes"][0]
    assert "mastery_status" not in n
    error(client.post(API + "/nodes", json=n), "CONFLICT", 409)
    n.update(id="fresh", prerequisite_ids=["fresh"])
    error(client.post(API + "/nodes", json=n), "CYCLE_DETECTED")
    del n["id"]
    n.update(prerequisite_ids=["absent"])
    error(client.post(API + "/nodes", json=n), "NOT_FOUND", 404)
    n.update(prerequisite_ids=[], plain_intro="Target keyword")
    new = check(client.post(API + "/nodes", json=n), 201)
    tree = check(
        client.get(
            API
            + "/tree?domain=python_sci&priority=core&q=target&mastery_status=not_started"
        )
    )
    assert tree["nodes"] == [new] and tree["edges"] == []
    error(client.patch(API + "/nodes/" + NODE, json={"title": None}))
    error(client.patch(API + "/nodes/" + NODE, json={"mastery_source": "assessment"}))


@pytest.mark.parametrize("minutes", [0, 1441, "30", True, 1.1])
def test_bad_minutes(client, minutes):
    error(
        client.post(
            API + "/study-logs", json={"study_date": DAY, "duration_minutes": minutes}
        )
    )


def test_errors(client):
    error(client.get(API + "/missing"), "NOT_FOUND", 404)
    error(client.get(API + "/progress/overview?date=2026-02-29"))
    error(client.post(API + "/tasks", json={"title": "a", "task_date": "20260101"}))
    error(client.get(API + "/study-logs?limit=201"))
    error(
        client.post(
            API + "/study-logs",
            json={"study_date": DAY, "duration_minutes": 1, "task_id": "absent"},
        ),
        "NOT_FOUND",
        404,
    )
    error(client.post(API + "/tree/import", content=b" " * (8388608 + 1)))


def test_static(client, tmp_path, monkeypatch):
    root = tmp_path / "dist"
    monkeypatch.setattr(config, "DIST", root)
    assert "前端尚未构建" in client.get("/").text
    root.mkdir()
    (root / "index.html").write_text("home")
    (root / "app.js").write_text("code")
    assert client.get("/tasks/123").text == "home"
    assert client.get("/app.js").text == "code"
    error(client.get("/api/no-such-route"), "NOT_FOUND", 404)
    error(client.get("/%2e%2e/winter_os.db"), "NOT_FOUND", 404)


def test_failed_write_rollback(client, monkeypatch):
    from backend.app.services import tree

    before = check(client.get(API + "/tree"))
    package = export(client)
    package["domains"][0]["name"] = "不应保留"
    package["nodes"][0]["title"] = "不应保留"
    write = tree.write_nodes

    def interrupted(conn, rows):
        write(conn, rows)
        raise RuntimeError("simulated disk failure")

    monkeypatch.setattr(tree, "write_nodes", interrupted)
    with TestClient(app, raise_server_exceptions=False) as failing:
        result = load(failing, package)
        error(result, "INTERNAL_ERROR", 500)
        assert "disk" not in result.text
    assert check(client.get(API + "/tree")) == before


def test_failed_migration(client, tmp_path, monkeypatch):
    import sqlite3

    folder = tmp_path / "backend/migrations"
    folder.mkdir(parents=True)
    monkeypatch.setattr(db, "ROOT", tmp_path)
    (folder / "0003_fail.sql").write_text(
        "UPDATE knowledge_nodes SET title='bad'; INVALID SQL;"
    )
    before = check(client.get(API + "/tree"))
    with pytest.raises(sqlite3.OperationalError):
        db.initialize()
    assert check(client.get(API + "/tree")) == before
    assert check(client.get(API + "/health"))["db_schema_version"] == 2


def test_progress_options(client):
    patch(client, mastery_status="mastered")
    check(client.post(API + "/tree/seed/reset", json={"mode": "replace"}))
    assert check(client.get(API + "/nodes/" + NODE))["mastery_status"] == "mastered"
    package = check(client.get(API + "/tree/export?include_progress=false"))
    check(load(client, package, preserve=False))
    n = check(client.get(API + "/nodes/" + NODE))
    assert n["mastery_status"] == "not_started" and n["mastery_updated_at"] is None


def test_node_patch_confirmation_and_partial_edits(client):
    path = API + "/nodes/" + NODE
    # Simulate an existing assessment so an unintended manual reset is observable.
    stamp = "2025-01-01T00:00:00Z"
    with db.transaction(True) as conn:
        conn.execute(
            "UPDATE knowledge_nodes SET mastery_status='in_progress', "
            "mastery_source='assessment', mastery_updated_at=? WHERE id=?",
            (stamp, NODE),
        )
    with TestClient(app) as other:
        initial = check(other.get(path))
        assert initial["unmet_prerequisites"]
        patch(client, sort_order=0, why_learn="另一端的说明")
        edited = patch(other, title="新标题")
        assert edited["warning"] is None
        saved = check(client.get(path))
        assert saved["title"] == "新标题" and saved["sort_order"] == 0
        assert saved["why_learn"] == "另一端的说明"
        for key in ("mastery_status", "mastery_source", "mastery_updated_at"):
            assert saved[key] == edited[key] == initial[key]
        confirmed = patch(other, mastery_status="in_progress")
        assert confirmed["warning"] is None
        saved = check(client.get(path))
        assert saved["mastery_source"] == "manual"
        assert saved["mastery_updated_at"] == confirmed["mastery_updated_at"] > stamp
        assert patch(client, mastery_status="mastered")["warning"]
        assert patch(other, mastery_status="mastered")["warning"] is None
        assert patch(client, mastery_status="review_needed")["warning"] is None


def test_task_patch_two_clients(client):
    path = API + "/tasks/" + task(client)["id"]
    with TestClient(app) as other:
        assert check(other.get(API + "/tasks"))["items"][0]["status"] == "todo"
        done = check(
            client.patch(
                path, json={"status": "done", "planned_minutes": 50, "sort_order": 5}
            )
        )
        log(client, task_id=done["id"])
        edited = check(other.patch(path, json={"title": "只改标题"}))
        assert edited["actual_minutes"] == 30 and edited["node_id"] == NODE
        assert edited["planned_minutes"] == 50 and edited["sort_order"] == 5
        assert not edited["mastery_reminder"]
        check(
            other.patch(
                path,
                json={
                    "node_id": None,
                    "planned_minutes": 0,
                    "actual_minutes": 0,
                    "sort_order": 0,
                },
            )
        )
        saved = check(client.get(API + "/tasks"))["items"][0]
        assert saved["title"] == "只改标题" and saved["status"] == "done"
        assert saved["completed_at"] == done["completed_at"]
        assert saved["node_id"] is None and saved["node_title"] is None
        assert (
            saved["planned_minutes"]
            == saved["actual_minutes"]
            == saved["sort_order"]
            == 0
        )


def test_seed_revision(client):
    data = check(client.get(API + "/tree"))
    assert (
        len(data["domains"]) == 8
        and len(data["nodes"]) == 32
        and len(data["edges"]) == 47
    )
    assert [
        sum(n["estimated_minutes"] for n in data["nodes"] if n["priority"] == p)
        for p in ("core", "recommended", "advanced")
    ] == [1320, 645, 285]
    for key, parents, tool in [
        ("math_linear_algebra", [], "python_numpy"),
        ("eeg_channels", ["dsp_sample"], "python_plot"),
    ]:
        n = next(n for n in data["nodes"] if n["id"] == key)
        assert n["prerequisite_ids"] == parents
        required, optional = n["practice_tasks"]
        assert (
            required.startswith("纸笔必做")
            and optional.startswith("可选")
            and tool in optional
        )
        old = patch(client, key, mastery_status="mastered", practice_tasks=["自定义"])
        db.initialize()
        assert check(client.get(API + "/nodes/" + key))["practice_tasks"] == ["自定义"]
        check(client.post(API + "/tree/seed/reset", json={"mode": "merge"}))
        restored = check(client.get(API + "/nodes/" + key))
        assert restored["practice_tasks"] == n["practice_tasks"]
        for field in ("mastery_status", "mastery_source", "mastery_updated_at"):
            assert restored[field] == old[field]
