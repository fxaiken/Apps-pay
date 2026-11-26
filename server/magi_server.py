"""
Servidor HTTP mínimo para o MAGI-2 Preview.

Roda na máquina com GPUs (8x Hopper), ao lado do repositório
https://github.com/SandAI-org/MAGI-2-preview, e expõe uma fila de jobs
que o app mobile consome através do Next.js.

Uso:
    pip install fastapi uvicorn python-multipart
    MAGI2_REPO=/workspace/MAGI-2-preview MAGI_SERVER_TOKEN=segredo \
        uvicorn magi_server:app --host 0.0.0.0 --port 8000

Endpoints:
    GET  /health                -> {"ok": true, "queue": n}
    POST /jobs  (multipart)     -> {"id": ...}   campos: prompt, seed?, image?
    GET  /jobs/{id}             -> status do job
    GET  /jobs/{id}/video       -> MP4 gerado
"""

from __future__ import annotations

import asyncio
import os
import secrets
import shutil
import time
import uuid
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Optional

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.responses import FileResponse

REPO = Path(os.environ.get("MAGI2_REPO", "/workspace/MAGI-2-preview"))
WORK = Path(os.environ.get("MAGI_SERVER_WORKDIR", "/tmp/magi-server"))
NPROC = os.environ.get("MAGI_NPROC", "8")
TOKEN = os.environ.get("MAGI_SERVER_TOKEN", "")
MAX_PROMPT = 2000
MAX_IMAGE_BYTES = 15 * 1024 * 1024

WORK.mkdir(parents=True, exist_ok=True)
app = FastAPI(title="MAGI-2 server")


@dataclass
class Job:
    id: str
    prompt: str
    seed: int
    image: Optional[str]
    status: str = "queued"  # queued | running | done | failed
    created_at: float = field(default_factory=time.time)
    started_at: Optional[float] = None
    finished_at: Optional[float] = None
    error: Optional[str] = None
    video: Optional[str] = None


jobs: dict[str, Job] = {}
queue: "asyncio.Queue[str]" = asyncio.Queue()


def auth(authorization: str = Header(default="")) -> None:
    if TOKEN and not secrets.compare_digest(authorization, f"Bearer {TOKEN}"):
        raise HTTPException(status_code=401, detail="unauthorized")


def public(job: Job) -> dict:
    data = asdict(job)
    data.pop("image", None)
    data.pop("video", None)
    data["has_video"] = job.video is not None
    if job.status == "queued":
        waiting = [j for j in jobs.values() if j.status == "queued"]
        waiting.sort(key=lambda j: j.created_at)
        data["position"] = waiting.index(job) + 1
    return data


async def worker() -> None:
    while True:
        job_id = await queue.get()
        job = jobs[job_id]
        job.status, job.started_at = "running", time.time()
        out_dir = WORK / job.id
        cmd = [
            "torchrun", f"--nproc_per_node={NPROC}", "inference/pipeline/entry.py",
            "--prompt", job.prompt, "--seed", str(job.seed), "--output", str(out_dir),
        ]
        if job.image:
            cmd += ["--image", job.image]
        try:
            proc = await asyncio.create_subprocess_exec(
                *cmd, cwd=REPO,
                stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT,
            )
            log, _ = await proc.communicate()
            (out_dir / "log.txt").parent.mkdir(parents=True, exist_ok=True)
            (out_dir / "log.txt").write_bytes(log or b"")
            mp4s = sorted(out_dir.rglob("*.mp4"))
            if proc.returncode != 0 or not mp4s:
                tail = (log or b"").decode(errors="replace")[-400:]
                raise RuntimeError(f"exit {proc.returncode}: {tail}")
            job.video, job.status = str(mp4s[0]), "done"
        except Exception as exc:  # noqa: BLE001
            job.status, job.error = "failed", str(exc)
        finally:
            job.finished_at = time.time()
            queue.task_done()


@app.on_event("startup")
async def start_worker() -> None:
    asyncio.create_task(worker())


@app.get("/health")
async def health() -> dict:
    return {"ok": True, "queue": queue.qsize()}


@app.post("/jobs", dependencies=[Depends(auth)])
async def create_job(
    prompt: str = Form(...),
    seed: Optional[int] = Form(None),
    image: Optional[UploadFile] = File(None),
) -> dict:
    prompt = prompt.strip()
    if not prompt or len(prompt) > MAX_PROMPT:
        raise HTTPException(400, "prompt inválido")
    job_id = uuid.uuid4().hex[:12]
    image_path = None
    if image is not None and image.filename:
        if image.content_type not in {"image/png", "image/jpeg", "image/webp"}:
            raise HTTPException(400, "imagem deve ser PNG, JPEG ou WebP")
        ext = {"image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp"}[image.content_type]
        dest = WORK / job_id / f"input{ext}"
        dest.parent.mkdir(parents=True, exist_ok=True)
        with dest.open("wb") as fh:
            shutil.copyfileobj(image.file, fh)
        if dest.stat().st_size > MAX_IMAGE_BYTES:
            raise HTTPException(400, "imagem muito grande")
        image_path = str(dest)
    job = Job(
        id=job_id, prompt=prompt, image=image_path,
        seed=seed if seed is not None else secrets.randbelow(2**31),
    )
    jobs[job_id] = job
    await queue.put(job_id)
    return public(job)


@app.get("/jobs/{job_id}", dependencies=[Depends(auth)])
async def get_job(job_id: str) -> dict:
    job = jobs.get(job_id)
    if not job:
        raise HTTPException(404, "job não encontrado")
    return public(job)


@app.get("/jobs/{job_id}/video", dependencies=[Depends(auth)])
async def get_video(job_id: str) -> FileResponse:
    job = jobs.get(job_id)
    if not job or not job.video:
        raise HTTPException(404, "vídeo indisponível")
    return FileResponse(job.video, media_type="video/mp4", filename=f"magi2-{job_id}.mp4")
