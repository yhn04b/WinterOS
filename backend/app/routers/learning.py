from fastapi import APIRouter, Query

from ..db import DB
from ..schemas import (
    Day,
    FocusFinish,
    FocusStart,
    FocusStatus,
    GoalStatus,
    ReflectionInput,
    ReflectionPeriod,
    WeeklyGoal,
    WeeklyGoalPatch,
)
from ..services import learning

router = APIRouter()


@router.get("/weekly-goals")
def list_weekly_goals(
    db: DB,
    week_start: Day | None = None,
    status: GoalStatus | None = None,
):
    return {"items": learning.list_weekly_goals(db, week_start, status)}


@router.post("/weekly-goals", status_code=201)
def create_weekly_goal(db: DB, body: WeeklyGoal):
    return learning.create_weekly_goal(db, body)


@router.patch("/weekly-goals/{goal_id}")
def patch_weekly_goal(db: DB, goal_id: str, body: WeeklyGoalPatch):
    return learning.patch_weekly_goal(db, goal_id, body)


@router.delete("/weekly-goals/{goal_id}")
def delete_weekly_goal(db: DB, goal_id: str):
    return learning.delete_weekly_goal(db, goal_id)


@router.get("/focus-sessions")
def list_focus_sessions(
    db: DB,
    status: FocusStatus | None = None,
    date_from: Day | None = None,
    date_to: Day | None = None,
    limit: int = Query(50, ge=1, le=200),
):
    return {
        "items": learning.list_focus_sessions(db, status, date_from, date_to, limit),
        "active_session": learning.get_active_focus_session(db),
    }


@router.post("/focus-sessions/start", status_code=201)
def start_focus_session(db: DB, body: FocusStart):
    return learning.start_focus_session(db, body)


@router.post("/focus-sessions/{session_id}/finish")
def finish_focus_session(
    db: DB, session_id: str, body: FocusFinish | None = None
):
    return learning.finish_focus_session(db, session_id, body)


@router.post("/focus-sessions/{session_id}/cancel")
def cancel_focus_session(db: DB, session_id: str):
    return learning.cancel_focus_session(db, session_id)


@router.get("/reflections")
def list_reflections(
    db: DB,
    period_type: ReflectionPeriod | None = None,
    key_from: Day | None = None,
    key_to: Day | None = None,
    limit: int = Query(30, ge=1, le=100),
):
    return {
        "items": learning.list_reflections(db, period_type, key_from, key_to, limit)
    }


@router.put("/reflections/{period_type}/{period_key}")
def upsert_reflection(
    db: DB,
    period_type: ReflectionPeriod,
    period_key: Day,
    body: ReflectionInput,
):
    return learning.upsert_reflection(db, period_type, period_key, body)


@router.delete("/reflections/{period_type}/{period_key}")
def delete_reflection(db: DB, period_type: ReflectionPeriod, period_key: Day):
    return learning.delete_reflection(db, period_type, period_key)


@router.get("/analytics/learning")
def learning_analytics(
    db: DB,
    days: int = Query(14, ge=1, le=90),
    end_date: Day | None = None,
):
    return learning.learning_analytics(db, days, end_date)
