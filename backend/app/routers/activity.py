from uuid import uuid4

from fastapi import APIRouter, Query

from ..db import DB, now
from ..schemas import ID, Day, Log, Status, Task, TaskPatch
from ..services.common import references, require, save, unmet

router = APIRouter()


def tasks(db, task_date=None, status=None, node_id=None, key=None):
    refs = references(db)
    warnings = unmet(db, refs)
    rows = db.execute(
        """SELECT * FROM daily_tasks WHERE (:day IS NULL OR task_date=:day)
        AND (:status IS NULL OR status=:status) AND (:node IS NULL OR node_id=:node)
        AND (:key IS NULL OR id=:key) ORDER BY task_date DESC,sort_order,created_at DESC""",
        {"day": task_date, "status": status, "node": node_id, "key": key},
    )
    result = []
    for r in rows:
        ref = refs.get(r["node_id"], {})
        result.append(
            dict(
                r,
                node_title=ref.get("title"),
                node_mastery_status=ref.get("mastery_status"),
                unmet_prerequisites=warnings.get(r["node_id"], []),
            )
        )
    return result


@router.get("/tasks")
def list_tasks(
    db: DB,
    task_date: Day | None = None,
    status: Status | None = None,
    node_id: ID | None = None,
):
    return {"items": tasks(db, task_date, status, node_id)}


def store_task(db, row):
    if row["node_id"]:
        require(db, "knowledge_nodes", row["node_id"])
    save(db, "daily_tasks", row)
    return tasks(db, key=row["id"])[0]


@router.post("/tasks", status_code=201)
def create_task(db: DB, body: Task):
    stamp = now()
    return store_task(
        db,
        dict(
            body.model_dump(),
            id=uuid4().hex,
            created_at=stamp,
            updated_at=stamp,
            completed_at=stamp if body.status == "done" else None,
        ),
    )


@router.patch("/tasks/{task_id}")
def patch_task(db: DB, task_id: str, body: TaskPatch):
    row = require(db, "daily_tasks", task_id)
    old = row["status"]
    row.update(body.model_dump(exclude_unset=True), updated_at=now())
    changed = row["status"] != old
    finished = changed and row["status"] == "done"
    if changed:
        row["completed_at"] = row["updated_at"] if finished else None
    result = store_task(db, row)
    result["mastery_reminder"] = finished and result["node_mastery_status"] not in (
        None,
        "mastered",
    )
    return result


@router.delete("/tasks/{task_id}")
def delete_task(db: DB, task_id: str):
    require(db, "daily_tasks", task_id)
    db.execute("DELETE FROM daily_tasks WHERE id=?", (task_id,))
    return {"deleted_id": task_id}


def logs(
    db, date_from=None, date_to=None, node_id=None, task_id=None, limit=-1, key=None
):
    rows = db.execute(
        """SELECT l.*,n.title node_title,t.title task_title,sum(l.duration_minutes) OVER() total
        FROM study_logs l LEFT JOIN knowledge_nodes n ON l.node_id=n.id LEFT JOIN daily_tasks t ON l.task_id=t.id
        WHERE (:start IS NULL OR l.study_date>=:start) AND (:end IS NULL OR l.study_date<=:end)
        AND (:node IS NULL OR l.node_id=:node) AND (:task IS NULL OR l.task_id=:task)
        AND (:key IS NULL OR l.id=:key) ORDER BY l.study_date DESC,l.created_at DESC LIMIT :limit""",
        {
            "start": date_from,
            "end": date_to,
            "node": node_id,
            "task": task_id,
            "key": key,
            "limit": limit,
        },
    )
    items = [dict(r) for r in rows]
    total = 0
    for item in items:
        total = item.pop("total")
    return {"items": items, "total_minutes": total}


@router.get("/study-logs")
def list_logs(
    db: DB,
    date_from: Day | None = None,
    date_to: Day | None = None,
    node_id: ID | None = None,
    task_id: str | None = None,
    limit: int = Query(50, ge=1, le=200),
):
    return logs(db, date_from, date_to, node_id, task_id, limit)


def adjust(db, key, delta):
    db.execute(
        "UPDATE daily_tasks SET actual_minutes=max(0,actual_minutes+?),updated_at=? WHERE id=?",
        (delta, now(), key),
    )


@router.post("/study-logs", status_code=201)
def create_log(db: DB, body: Log):
    if body.node_id:
        require(db, "knowledge_nodes", body.node_id)
    if body.task_id:
        require(db, "daily_tasks", body.task_id)
        adjust(db, body.task_id, body.duration_minutes)
    key = uuid4().hex
    save(db, "study_logs", dict(body.model_dump(), id=key, created_at=now()))
    return logs(db, key=key)["items"][0]


@router.delete("/study-logs/{log_id}")
def delete_log(db: DB, log_id: str):
    row = require(db, "study_logs", log_id)
    if row["task_id"]:
        adjust(db, row["task_id"], -row["duration_minutes"])
    db.execute("DELETE FROM study_logs WHERE id=?", (log_id,))
    return {"deleted_id": log_id}
