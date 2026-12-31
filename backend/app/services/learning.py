import sqlite3
from datetime import date as calendar_date
from datetime import datetime, timedelta
from uuid import uuid4

from ..db import now
from .common import fail, references, require, save


def _validate_monday(value: str):
    if calendar_date.fromisoformat(value).weekday() != 0:
        fail("每周起始日期须为周一")


def _validate_goal_week(value: str):
    _validate_monday(value)
    if calendar_date.fromisoformat(value) > calendar_date.max - timedelta(days=6):
        fail("目标周的结束日期超出范围")


def list_weekly_goals(
    db,
    week_start: str | None = None,
    status: str | None = None,
    key: str | None = None,
) -> list[dict]:
    if week_start is not None:
        _validate_goal_week(week_start)
    refs = references(db)
    rows = db.execute(
        """SELECT * FROM weekly_goals
        WHERE (:week IS NULL OR week_start=:week)
        AND (:status IS NULL OR status=:status)
        AND (:key IS NULL OR id=:key)
        ORDER BY week_start DESC, sort_order ASC, created_at DESC, id DESC""",
        {"week": week_start, "status": status, "key": key},
    )
    items = []
    for r in rows:
        item = dict(r)
        week_end = (
            calendar_date.fromisoformat(item["week_start"]) + timedelta(days=6)
        ).isoformat()
        if item["node_id"] is not None:
            actual = db.execute(
                "SELECT coalesce(sum(duration_minutes), 0) FROM study_logs "
                "WHERE study_date>=? AND study_date<=? AND node_id=?",
                (item["week_start"], week_end, item["node_id"]),
            ).fetchone()[0]
        else:
            actual = db.execute(
                "SELECT coalesce(sum(duration_minutes), 0) FROM study_logs "
                "WHERE study_date>=? AND study_date<=?",
                (item["week_start"], week_end),
            ).fetchone()[0]
        item["actual_minutes"] = int(actual)
        item["node_title"] = refs.get(item["node_id"], {}).get("title")
        items.append(item)
    return items


def create_weekly_goal(db, body) -> dict:
    _validate_goal_week(body.week_start)
    if body.node_id is not None:
        require(db, "knowledge_nodes", body.node_id)
    goal_id = uuid4().hex
    stamp = now()
    row = dict(body.model_dump(), id=goal_id, created_at=stamp, updated_at=stamp)
    save(db, "weekly_goals", row)
    return list_weekly_goals(db, key=goal_id)[0]


def patch_weekly_goal(db, goal_id: str, body) -> dict:
    if body.week_start is not None:
        _validate_goal_week(body.week_start)
    row = require(db, "weekly_goals", goal_id)
    changes = body.model_dump(exclude_unset=True)
    if "node_id" in changes and changes["node_id"] is not None:
        require(db, "knowledge_nodes", changes["node_id"])
    row.update(changes, updated_at=now())
    save(db, "weekly_goals", row)
    return list_weekly_goals(db, key=goal_id)[0]


def delete_weekly_goal(db, goal_id: str) -> dict:
    require(db, "weekly_goals", goal_id)
    db.execute("DELETE FROM weekly_goals WHERE id=?", (goal_id,))
    return {"deleted_id": goal_id}


def list_focus_sessions(
    db,
    status: str | None = None,
    date_from: str | None = None,
    date_to: str | None = None,
    limit: int = -1,
    key: str | None = None,
) -> list[dict]:
    rows = db.execute(
        """SELECT f.*, n.title AS node_title, t.title AS task_title
        FROM focus_sessions f
        LEFT JOIN knowledge_nodes n ON f.node_id = n.id
        LEFT JOIN daily_tasks t ON f.task_id = t.id
        WHERE (:status IS NULL OR f.status = :status)
          AND (:start IS NULL OR substr(f.started_at, 1, 10) >= :start)
          AND (:end IS NULL OR substr(f.started_at, 1, 10) <= :end)
          AND (:key IS NULL OR f.id = :key)
        ORDER BY f.started_at DESC, f.created_at DESC, f.id DESC
        LIMIT :limit""",
        {
            "status": status,
            "start": date_from,
            "end": date_to,
            "key": key,
            "limit": limit,
        },
    )
    return [dict(r) for r in rows]


def get_active_focus_session(db) -> dict | None:
    items = list_focus_sessions(db, status="running", limit=1)
    return items[0] if items else None


def start_focus_session(db, body) -> dict:
    if body.node_id is not None:
        require(db, "knowledge_nodes", body.node_id)
    if body.task_id is not None:
        require(db, "daily_tasks", body.task_id)
    active = db.execute(
        "SELECT id FROM focus_sessions WHERE status='running' LIMIT 1"
    ).fetchone()
    if active is not None:
        fail(
            "已有进行中的专注会话，请先结束或取消",
            409,
            "CONFLICT",
            active_session_id=active["id"],
        )
    session_id = uuid4().hex
    stamp = now()
    row = dict(
        body.model_dump(),
        id=session_id,
        started_at=stamp,
        ended_at=None,
        duration_minutes=None,
        status="running",
        study_log_id=None,
        created_at=stamp,
    )
    try:
        save(db, "focus_sessions", row)
    except sqlite3.IntegrityError:
        fail("已有进行中的专注会话，请先结束或取消", 409, "CONFLICT")
    return list_focus_sessions(db, key=session_id)[0]


def finish_focus_session(db, session_id: str, body) -> dict:
    row = require(db, "focus_sessions", session_id)
    if row["status"] != "running":
        fail(
            "仅进行中的专注会话可以结束",
            409,
            "CONFLICT",
            current_status=row["status"],
        )
    ended_at = now()
    if body is not None and body.duration_minutes is not None:
        duration = body.duration_minutes
    else:
        started_dt = datetime.fromisoformat(row["started_at"])
        ended_dt = datetime.fromisoformat(ended_at)
        elapsed_minutes = (ended_dt - started_dt).total_seconds() / 60
        duration = max(1, min(1440, round(elapsed_minutes)))
    study_date = (
        body.study_date
        if (body is not None and body.study_date is not None)
        else calendar_date.today().isoformat()
    )
    summary = (
        body.summary
        if (body is not None and body.summary is not None)
        else row["note"]
    )
    log_id = uuid4().hex
    save(
        db,
        "study_logs",
        {
            "id": log_id,
            "study_date": study_date,
            "duration_minutes": duration,
            "node_id": row["node_id"],
            "task_id": row["task_id"],
            "summary": summary,
            "created_at": ended_at,
        },
    )
    if row["task_id"] is not None:
        db.execute(
            "UPDATE daily_tasks SET actual_minutes=max(0, actual_minutes+?), updated_at=? WHERE id=?",
            (duration, ended_at, row["task_id"]),
        )
    row.update(
        status="completed",
        ended_at=ended_at,
        duration_minutes=duration,
        study_log_id=log_id,
    )
    save(db, "focus_sessions", row)
    log_row = db.execute(
        """SELECT l.*, n.title AS node_title, t.title AS task_title
        FROM study_logs l
        LEFT JOIN knowledge_nodes n ON l.node_id = n.id
        LEFT JOIN daily_tasks t ON l.task_id = t.id
        WHERE l.id = ?""",
        (log_id,),
    ).fetchone()
    return {
        "session": list_focus_sessions(db, key=session_id)[0],
        "study_log": dict(log_row),
    }


def cancel_focus_session(db, session_id: str) -> dict:
    row = require(db, "focus_sessions", session_id)
    if row["status"] != "running":
        fail(
            "仅进行中的专注会话可以取消",
            409,
            "CONFLICT",
            current_status=row["status"],
        )
    row.update(status="cancelled", ended_at=now())
    save(db, "focus_sessions", row)
    return list_focus_sessions(db, key=session_id)[0]


def list_reflections(
    db,
    period_type: str | None = None,
    key_from: str | None = None,
    key_to: str | None = None,
    limit: int = -1,
) -> list[dict]:
    rows = db.execute(
        """SELECT period_type, period_key, content_md, mood, updated_at
        FROM reflections
        WHERE (:ptype IS NULL OR period_type = :ptype)
          AND (:kfrom IS NULL OR period_key >= :kfrom)
          AND (:kto IS NULL OR period_key <= :kto)
        ORDER BY period_key DESC, period_type ASC
        LIMIT :limit""",
        {"ptype": period_type, "kfrom": key_from, "kto": key_to, "limit": limit},
    )
    return [dict(r) for r in rows]


def upsert_reflection(db, period_type: str, period_key: str, body) -> dict:
    if period_type == "weekly":
        _validate_monday(period_key)
    stamp = now()
    db.execute(
        """INSERT INTO reflections (period_type, period_key, content_md, mood, updated_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(period_type, period_key) DO UPDATE SET
            content_md = excluded.content_md,
            mood = excluded.mood,
            updated_at = excluded.updated_at""",
        (period_type, period_key, body.content_md, body.mood, stamp),
    )
    return {
        "period_type": period_type,
        "period_key": period_key,
        "content_md": body.content_md,
        "mood": body.mood,
        "updated_at": stamp,
    }


def delete_reflection(db, period_type: str, period_key: str) -> dict:
    existing = db.execute(
        "SELECT 1 FROM reflections WHERE period_type=? AND period_key=?",
        (period_type, period_key),
    ).fetchone()
    if existing is None:
        if period_type == "weekly":
            _validate_monday(period_key)
        fail(
            "复盘记录不存在",
            404,
            "NOT_FOUND",
            period_type=period_type,
            period_key=period_key,
        )
    db.execute(
        "DELETE FROM reflections WHERE period_type=? AND period_key=?",
        (period_type, period_key),
    )
    return {"deleted": True, "period_type": period_type, "period_key": period_key}


def learning_analytics(db, days: int = 14, end_date: str | None = None) -> dict:
    end_str = end_date or calendar_date.today().isoformat()
    end_dt = calendar_date.fromisoformat(end_str)
    if days > end_dt.toordinal():
        fail("统计起始日期超出范围")
    start_dt = end_dt - timedelta(days=days - 1)
    start_str = start_dt.isoformat()

    minutes_by_day = dict(
        db.execute(
            "SELECT study_date, sum(duration_minutes) FROM study_logs "
            "WHERE study_date>=? AND study_date<=? GROUP BY study_date",
            (start_str, end_str),
        ).fetchall()
    )
    done_by_day = dict(
        db.execute(
            "SELECT task_date, count(*) FROM daily_tasks "
            "WHERE status='done' AND task_date>=? AND task_date<=? GROUP BY task_date",
            (start_str, end_str),
        ).fetchall()
    )
    daily_minutes = []
    for offset in range(days):
        day_str = (start_dt + timedelta(days=offset)).isoformat()
        daily_minutes.append(
            {
                "date": day_str,
                "minutes": int(minutes_by_day.get(day_str, 0)),
                "tasks_completed": int(done_by_day.get(day_str, 0)),
            }
        )

    total_minutes_in_range = sum(d["minutes"] for d in daily_minutes)
    active_days_in_range = sum(1 for d in daily_minutes if d["minutes"] > 0)

    active_dates = {
        r[0]
        for r in db.execute(
            "SELECT study_date FROM study_logs WHERE study_date<=? "
            "GROUP BY study_date HAVING sum(duration_minutes)>0",
            (end_str,),
        )
    }
    cursor = end_dt
    if end_str not in active_dates and cursor > calendar_date.min:
        cursor -= timedelta(days=1)
    streak = 0
    while cursor.isoformat() in active_dates:
        streak += 1
        if cursor == calendar_date.min:
            break
        cursor -= timedelta(days=1)

    domain_mins = dict(
        db.execute(
            "SELECT n.domain_id, coalesce(sum(l.duration_minutes), 0) "
            "FROM study_logs l JOIN knowledge_nodes n ON l.node_id = n.id "
            "WHERE l.study_date>=? AND l.study_date<=? GROUP BY n.domain_id",
            (start_str, end_str),
        ).fetchall()
    )
    by_domain = []
    for r in db.execute(
        """SELECT d.id AS domain_id, d.name AS domain_name,
        count(n.id) AS total_nodes,
        count(*) FILTER(WHERE n.mastery_status='mastered') AS mastered_nodes
        FROM knowledge_domains d
        LEFT JOIN knowledge_nodes n ON d.id = n.domain_id
        GROUP BY d.id ORDER BY d.sort_order, d.id"""
    ):
        by_domain.append(
            {
                "domain_id": r["domain_id"],
                "domain_name": r["domain_name"],
                "minutes": int(domain_mins.get(r["domain_id"], 0)),
                "mastered_nodes": r["mastered_nodes"],
                "total_nodes": r["total_nodes"],
            }
        )

    papers_row = db.execute(
        """SELECT count(*) AS total,
        count(*) FILTER(WHERE reading_status='unread') AS unread,
        count(*) FILTER(WHERE reading_status='reading') AS reading,
        count(*) FILTER(WHERE reading_status='read') AS read
        FROM papers"""
    ).fetchone()

    return {
        "days": days,
        "start_date": start_str,
        "end_date": end_str,
        "total_minutes_in_range": total_minutes_in_range,
        "active_days_in_range": active_days_in_range,
        "current_streak_days": streak,
        "daily_minutes": daily_minutes,
        "by_domain": by_domain,
        "papers_summary": dict(papers_row),
    }
