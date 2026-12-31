from datetime import date as calendar_date

from fastapi import APIRouter, Response

from ..db import DB, now, version
from ..schemas import Day
from ..services import learning, papers
from ..services.tree import read_tree, summary
from .activity import logs, tasks

router = APIRouter()


@router.get("/health")
def health(db: DB):
    return {
        "status": "ok",
        "app_version": "0.2.0",
        "api_version": "1.1",
        "db_schema_version": version(db),
        "node_count": db.execute("SELECT count(*) FROM knowledge_nodes").fetchone()[0],
        "task_count": db.execute("SELECT count(*) FROM daily_tasks").fetchone()[0],
    }


@router.get("/progress/overview")
def overview(db: DB, date: Day | None = None):
    day = date or calendar_date.today().isoformat()
    total, completed = db.execute(
        "SELECT count(*),count(*) FILTER(WHERE status='done') FROM daily_tasks WHERE task_date=?",
        (day,),
    ).fetchone()
    today, minutes, days = db.execute(
        """SELECT coalesce(sum(duration_minutes) FILTER(WHERE study_date=?),0),
        coalesce(sum(duration_minutes),0),count(DISTINCT study_date) FROM study_logs""",
        (day,),
    ).fetchone()
    tree = read_tree(db)
    groups = {d["id"]: [] for d in tree["domains"]}
    for n in tree["nodes"]:
        groups[n["domain_id"]].append(n)
    by_domain = []
    for d in tree["domains"]:
        nodes = groups[d["id"]]
        stats = summary(nodes)
        by_domain.append(
            dict(
                domain_id=d["id"],
                domain_name=d["name"],
                logged_minutes=sum(n["logged_minutes"] for n in nodes),
                **{
                    k: stats[k]
                    for k in (
                        "total_nodes",
                        "core_nodes",
                        "mastered_nodes",
                        "core_mastered_nodes",
                    )
                },
            )
        )
    return {
        "date": day,
        "today_tasks_total": total,
        "today_tasks_completed": completed,
        "today_logged_minutes": today,
        "total_logged_minutes": minutes,
        "active_study_days": days,
        "tree_summary": tree["summary"],
        "by_domain": by_domain,
    }


@router.get("/export/data")
def export(db: DB, response: Response):
    response.headers["Content-Disposition"] = (
        f'attachment; filename="winter-os-export-{calendar_date.today()}.json"'
    )
    tree = read_tree(db)
    return dict(
        export_version="1.1",
        db_schema_version=version(db),
        exported_at=now(),
        tasks=tasks(db),
        study_logs=logs(db)["items"],
        node_notes=[
            dict(r)
            for r in db.execute(
                "SELECT node_id, content_md, updated_at FROM node_notes ORDER BY node_id"
            )
        ],
        papers=papers.list_papers(db),
        weekly_goals=learning.list_weekly_goals(db),
        focus_sessions=learning.list_focus_sessions(db),
        reflections=learning.list_reflections(db),
        **{k: tree[k] for k in ("domains", "nodes", "edges")},
    )
