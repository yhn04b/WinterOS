from typing import Annotated

from fastapi import APIRouter, File, UploadFile
from fastapi.responses import FileResponse

from ..db import DB
from ..schemas import ID, Paper, PaperPatch, ReadingStatus
from ..services import papers

router = APIRouter()


@router.get("/papers")
def list_papers(
    db: DB,
    reading_status: ReadingStatus | None = None,
    node_id: ID | None = None,
    tag: str | None = None,
    q: str = "",
):
    return {"items": papers.list_papers(db, reading_status, node_id, tag, q)}


@router.post("/papers", status_code=201)
def create_paper(db: DB, body: Paper):
    return papers.create_paper(db, body)


@router.get("/papers/{paper_id}")
def get_paper(db: DB, paper_id: str):
    return papers.get_paper(db, paper_id)


@router.patch("/papers/{paper_id}")
def patch_paper(db: DB, paper_id: str, body: PaperPatch):
    return papers.patch_paper(db, paper_id, body)


@router.delete("/papers/{paper_id}")
def delete_paper(db: DB, paper_id: str):
    return papers.delete_paper(db, paper_id)


@router.post("/papers/{paper_id}/pdf")
async def upload_pdf(db: DB, paper_id: str, file: Annotated[UploadFile, File()]):
    return await papers.save_paper_pdf(db, paper_id, file)


@router.get("/papers/{paper_id}/pdf")
def download_pdf(db: DB, paper_id: str):
    path, disposition = papers.get_paper_pdf(db, paper_id)
    return FileResponse(
        path,
        media_type="application/pdf",
        headers={
            "Content-Disposition": disposition,
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.delete("/papers/{paper_id}/pdf")
def delete_pdf(db: DB, paper_id: str):
    return papers.delete_paper_pdf(db, paper_id)
