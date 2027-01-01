from fastapi import APIRouter

from ..db import DB, now
from ..schemas import (
    ID,
    CreateNode,
    Import,
    ImportNode,
    Mastery,
    NodeNote,
    NodePatch,
    Priority,
    Reset,
)
from ..services import papers, tree
from ..services.common import fail, references, require
from .activity import logs, tasks

router = APIRouter()


@router.get("/tree")
def read(
    db: DB,
    domain: ID | None = None,
    priority: Priority | None = None,
    mastery_status: Mastery | None = None,
    q: str = "",
):
    return tree.read_tree(db, domain, priority, mastery_status, q)


@router.get("/tree/export")
def export(db: DB, include_progress: bool = True):
    return tree.export_tree(db, include_progress)


@router.post("/tree/import")
def load(db: DB, body: Import):
    return tree.import_tree(db, body.tree, body.mode, body.preserve_progress)


@router.post("/tree/seed/reset")
def reset(db: DB, body: Reset | None = None):
    return tree.seed(db, body.mode if body else "merge")


@router.get("/nodes/{node_id}")
def detail(db: DB, node_id: ID):
    result = tree.node(db, node_id)
    refs = references(db)
    note = db.execute(
        "SELECT content_md, updated_at FROM node_notes WHERE node_id=?", (node_id,)
    ).fetchone()
    return dict(
        result,
        dependents=[
            refs[k]
            for (k,) in db.execute(
                "SELECT target_id FROM knowledge_edges WHERE source_id=?", (node_id,)
            )
        ],
        linked_tasks=tasks(db, node_id=node_id),
        recent_study_logs=logs(db, node_id=node_id, limit=20)["items"],
        note_md=note["content_md"] if note else "",
        note_updated_at=note["updated_at"] if note else None,
        linked_papers=papers.list_papers(db, node_id=node_id),
    )


@router.put("/nodes/{node_id}/note")
def upsert_note(db: DB, node_id: ID, body: NodeNote):
    require(db, "knowledge_nodes", node_id)
    stamp = now()
    db.execute(
        """INSERT INTO node_notes (node_id, content_md, updated_at) VALUES (?, ?, ?)
        ON CONFLICT(node_id) DO UPDATE SET content_md=excluded.content_md, updated_at=excluded.updated_at""",
        (node_id, body.content_md, stamp),
    )
    return {
        "node_id": node_id,
        "content_md": body.content_md,
        "updated_at": stamp,
    }


@router.post("/nodes", status_code=201)
def create(db: DB, body: CreateNode):
    if body.id in references(db):
        fail("节点 ID 已存在", 409, "CONFLICT", id=body.id)
    row = body.model_dump()
    if "mastery_status" in body.model_fields_set:
        row["mastery_updated_at"] = now()
    tree.validate(db, [row])
    tree.write_nodes(db, [row])
    return tree.node(db, body.id)


@router.patch("/nodes/{node_id}")
def patch(db: DB, node_id: ID, body: NodePatch):
    original = tree.node(db, node_id)
    row = {k: original[k] for k in ImportNode.model_fields}
    row.update(body.model_dump(exclude_unset=True))
    if "mastery_status" in body.model_fields_set:
        row.update(mastery_source="manual", mastery_updated_at=now())
    tree.validate(db, [row])
    tree.write_nodes(db, [row])
    result = tree.node(db, node_id)
    warn = (
        original["mastery_status"] != row["mastery_status"]
        and row["mastery_status"] in ("in_progress", "mastered")
        and result["unmet_prerequisites"]
    )
    result["warning"] = (
        "当前节点存在未掌握的前置知识，建议留意补全（不限制继续学习）" if warn else None
    )
    return result


@router.delete("/nodes/{node_id}")
def delete(db: DB, node_id: ID):
    n = tree.node(db, node_id)
    count = db.execute(
        "SELECT count(*) FROM study_logs WHERE node_id=?", (node_id,)
    ).fetchone()[0]
    edges = db.execute(
        "SELECT count(*) FROM knowledge_edges WHERE source_id=? OR target_id=?",
        (node_id, node_id),
    ).fetchone()[0]
    db.execute("DELETE FROM knowledge_nodes WHERE id=?", (node_id,))
    return {
        "deleted_id": node_id,
        "unlinked_task_count": n["linked_task_count"],
        "unlinked_log_count": count,
        "removed_edge_count": edges,
    }
