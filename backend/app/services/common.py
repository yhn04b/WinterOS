from fastapi import HTTPException


def fail(message, status=422, code="VALIDATION_ERROR", **details):
    raise HTTPException(status, {"message": message, "code": code, "details": details})


def require(db, table, key):
    row = db.execute(f"SELECT * FROM {table} WHERE id=?", (key,)).fetchone()
    if row is None:
        fail("找不到指定的记录", 404, "NOT_FOUND", id=key)
    return dict(row)


def save(db, table, values):
    # Table and column names come exclusively from application models.
    names = ", ".join(values)
    params = ", ".join(":" + k for k in values)
    updates = ", ".join(
        f"{k}=excluded.{k}" for k in values if k not in ("id", "created_at")
    )
    db.execute(
        f"INSERT INTO {table} ({names}) VALUES ({params}) ON CONFLICT(id) DO UPDATE SET {updates}",
        values,
    )


def references(db):
    return {
        r["id"]: dict(r)
        for r in db.execute("SELECT id,title,mastery_status FROM knowledge_nodes")
    }


def unmet(db, refs):
    result = {key: [] for key in refs}
    for src, dst in db.execute(
        "SELECT source_id,target_id FROM knowledge_edges ORDER BY rowid"
    ):
        if refs[src]["mastery_status"] != "mastered":
            result[dst].append(refs[src])
    return result
