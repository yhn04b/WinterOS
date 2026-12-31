import json
from graphlib import CycleError, TopologicalSorter
from pathlib import Path
from typing import get_args

from ..db import now
from ..schemas import Domain, ImportNode, Mastery, Priority, Tree
from .common import fail, references, save, unmet

ARRAYS = (
    "learning_topics",
    "recommended_resources",
    "mastery_criteria",
    "practice_tasks",
)
PROGRESS = ("mastery_status", "mastery_source", "mastery_updated_at")


def graph(db):
    deps = {key: [] for (key,) in db.execute("SELECT id FROM knowledge_nodes")}
    for source, target in db.execute(
        "SELECT source_id,target_id FROM knowledge_edges ORDER BY rowid"
    ):
        deps[target].append(source)
    return deps


def validate(db, nodes, domains=(), replace=False, importing=False):
    allowed = set(domains)
    deps = {}
    if not replace:
        allowed.update(r[0] for r in db.execute("SELECT id FROM knowledge_domains"))
        deps = graph(db)
    deps.update({n["id"]: n["prerequisite_ids"] for n in nodes})
    for n in nodes:
        parents = n["prerequisite_ids"]
        if len(set(parents)) != len(parents):
            fail("前置知识重复", id=n["id"])
        if n["domain_id"] not in allowed or any(p not in deps for p in parents):
            fail(
                "领域或前置节点不存在",
                422 if importing else 404,
                "VALIDATION_ERROR" if importing else "NOT_FOUND",
                id=n["id"],
            )
    try:
        TopologicalSorter(deps).prepare()
    except CycleError as exc:
        fail(
            "添加该前置依赖会形成循环依赖",
            422,
            "CYCLE_DETECTED",
            cycle_path=exc.args[1],
        )


def write_nodes(db, nodes):
    stamp = now()
    for node in nodes:
        row = dict(node, updated_at=stamp, created_at=stamp)
        row.pop("prerequisite_ids")
        for key in ARRAYS:
            row[key + "_json"] = json.dumps(row.pop(key), ensure_ascii=False)
        save(db, "knowledge_nodes", row)
    for node in nodes:
        db.execute("DELETE FROM knowledge_edges WHERE target_id=?", (node["id"],))
        db.executemany(
            "INSERT INTO knowledge_edges VALUES(?,?)",
            [(p, node["id"]) for p in node["prerequisite_ids"]],
        )


def import_tree(db, tree, mode, preserve=True):
    domains = [d.id for d in tree.domains]
    ids = {n.id for n in tree.nodes}
    if len(set(domains)) != len(domains) or len(ids) != len(tree.nodes):
        fail("导入包包含重复的领域或节点 ID")
    nodes = [n.model_dump() for n in tree.nodes]
    validate(db, nodes, domains, mode == "replace", True)
    previous = {
        r["id"]: dict(r)
        for r in db.execute(
            "SELECT id,mastery_status,mastery_source,mastery_updated_at FROM knowledge_nodes"
        )
    }
    stamp = now()
    for d in tree.domains:
        save(
            db,
            "knowledge_domains",
            dict(d.model_dump(), created_at=stamp, updated_at=stamp),
        )
    for n in nodes:
        n["mastery_source"] = "manual"
        if preserve and n["id"] in previous:
            n.update(previous[n["id"]])
    write_nodes(db, nodes)
    removed = set()
    if mode == "replace":
        removed = previous.keys() - ids
        db.executemany(
            "DELETE FROM knowledge_nodes WHERE id=?", [(key,) for key in removed]
        )
        old = {r[0] for r in db.execute("SELECT id FROM knowledge_domains")}
        db.executemany(
            "DELETE FROM knowledge_domains WHERE id=?",
            [(key,) for key in old.difference(domains)],
        )
    return {
        "mode": mode,
        "domains_upserted": len(domains),
        "nodes_created": len(ids - previous.keys()),
        "nodes_updated": len(ids & previous.keys()),
        "nodes_removed": len(removed),
        "edge_count": db.execute("SELECT count(*) FROM knowledge_edges").fetchone()[0],
    }


def seed(db, mode):
    path = Path(__file__).parents[1] / "data/bci_seed_tree.json"
    return import_tree(db, Tree.model_validate_json(path.read_bytes()), mode)


def summary(nodes):
    core = [n for n in nodes if n["priority"] == "core"]
    return dict(
        total_nodes=len(nodes),
        core_mastered_nodes=sum(n["mastery_status"] == "mastered" for n in core),
        total_estimated_minutes=sum(n["estimated_minutes"] for n in nodes),
        core_estimated_minutes=sum(n["estimated_minutes"] for n in core),
        **{
            v + "_nodes": sum(n[k] == v for n in nodes)
            for k, t in (("priority", Priority), ("mastery_status", Mastery))
            for v in get_args(t)
        },
    )


def read_tree(db, domain=None, priority=None, mastery_status=None, q=""):
    domains = [
        dict(r)
        for r in db.execute("""SELECT d.id,d.name,d.description,d.sort_order,count(n.id) node_count,
        count(*) FILTER(WHERE n.mastery_status='mastered') mastered_count FROM knowledge_domains d
        LEFT JOIN knowledge_nodes n ON d.id=n.domain_id GROUP BY d.id ORDER BY d.sort_order,d.id""")
    ]
    nodes = read_nodes(db)
    selected = [
        n
        for n in nodes
        if (not domain or domain == n["domain_id"])
        and (not priority or priority == n["priority"])
        and (not mastery_status or mastery_status == n["mastery_status"])
        and any(
            q.casefold() in n[k].casefold()
            for k in ("title", "plain_intro", "why_learn", "bci_connection")
        )
    ]
    ids = {n["id"] for n in selected}
    edges = [
        {"source_id": p, "target_id": n["id"]}
        for n in selected
        for p in n["prerequisite_ids"]
        if p in ids
    ]
    return {
        "schema_version": "1.0",
        "domains": domains,
        "nodes": selected,
        "edges": edges,
        "summary": summary(nodes),
    }


def read_nodes(db, key=None):
    deps = graph(db)
    warnings = unmet(db, references(db))
    nodes = []
    for row in db.execute(
        """SELECT n.*,coalesce(l.minutes,0) logged_minutes,coalesce(t.total,0) linked_task_count,
        coalesce(t.done,0) completed_task_count FROM knowledge_nodes n
        LEFT JOIN (SELECT node_id,sum(duration_minutes) minutes FROM study_logs GROUP BY node_id) l ON n.id=l.node_id
        LEFT JOIN (SELECT node_id,count(*) total,sum(status='done') done FROM daily_tasks GROUP BY node_id) t ON n.id=t.node_id
        WHERE (:key IS NULL OR n.id=:key) ORDER BY n.sort_order,n.id""",
        {"key": key},
    ):
        n = dict(row)
        for field in ARRAYS:
            n[field] = json.loads(n.pop(field + "_json"))
        n.update(prerequisite_ids=deps[n["id"]], unmet_prerequisites=warnings[n["id"]])
        nodes.append(n)
    return nodes


def node(db, key):
    rows = read_nodes(db, key)
    if rows:
        return rows[0]
    fail("节点不存在", 404, "NOT_FOUND", id=key)


def export_tree(db, progress):
    tree = read_tree(db)
    keys = set(ImportNode.model_fields)
    if not progress:
        keys.difference_update(PROGRESS)
    return {
        "schema_version": "1.0",
        "exported_at": now(),
        "domains": [{k: d[k] for k in Domain.model_fields} for d in tree["domains"]],
        "nodes": [{k: v for k, v in n.items() if k in keys} for n in tree["nodes"]],
    }
