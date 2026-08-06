from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status

from app.core.config import settings
from app.core.security import get_current_user
from app.models.user import User

router = APIRouter()

AUDIO_EXTS = {".mp3", ".wav"}
COVER_EXTS = {".jpg", ".jpeg", ".png"}

MAX_AUDIO_BYTES = 200 * 1024 * 1024
MAX_COVER_BYTES = 10 * 1024 * 1024

CHUNK_SIZE = 1024 * 1024


def _validate(ext: str, allowed: set[str], max_bytes: int, filename: str) -> None:
    if ext not in allowed:
        allowed_list = ", ".join(sorted(allowed))
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Недопустимый формат файла. Разрешены: {allowed_list}",
        )
    if max_bytes <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Невалидный размер файла",
        )


async def save_upload(
    file: UploadFile,
    subdir: str,
    allowed_exts: set[str],
    max_bytes: int,
) -> dict:
    filename = file.filename or "upload"
    ext = Path(filename).suffix.lower()
    _validate(ext, allowed_exts, max_bytes, filename)

    dest_dir = settings.media_path / subdir
    dest_dir.mkdir(parents=True, exist_ok=True)

    stored_name = f"{uuid4().hex}{ext}"
    dest = dest_dir / stored_name

    size = 0
    try:
        with dest.open("wb") as buffer:
            while chunk := await file.read(CHUNK_SIZE):
                size += len(chunk)
                if size > max_bytes:
                    raise HTTPException(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        detail=f"Файл превышает лимит в {max_bytes // (1024 * 1024)} МБ",
                    )
                buffer.write(chunk)
    except Exception:
        dest.unlink(missing_ok=True)
        raise

    relative = dest.relative_to(settings.media_path)
    return {"url": f"/media/{relative.as_posix()}", "filename": filename, "size": size}


@router.post(
    "/uploads/audio",
    summary="Загрузка аудиофайла (.mp3, .wav до 200 МБ)",
)
async def upload_audio(
    file: UploadFile = File(...),
    _: User = Depends(get_current_user),
) -> dict:
    return await save_upload(file, "audio", AUDIO_EXTS, MAX_AUDIO_BYTES)


@router.post(
    "/uploads/cover",
    summary="Загрузка обложки (.jpg, .png до 10 МБ)",
)
async def upload_cover(
    file: UploadFile = File(...),
    _: User = Depends(get_current_user),
) -> dict:
    return await save_upload(file, "cover", COVER_EXTS, MAX_COVER_BYTES)