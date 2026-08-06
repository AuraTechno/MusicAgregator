from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.endpoints.uploads import save_upload
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.global_setting import GlobalSetting
from app.models.release import Release, ReleaseStatus
from app.models.track import Track
from app.models.user import User
from app.schemas.release import (
    MAX_TRACKS_BY_TYPE,
    ReleaseCreate,
    ReleaseFilesUpdate,
    ReleaseOut,
    TrackIn,
    TrackOut,
)
from app.services.releases import create_release, list_user_releases
from app.services.notifications import notify_release_status

router = APIRouter()

COVER_PREVIEW_EXTS = {".jpg", ".jpeg", ".png", ".webp"}
DEFAULT_COVER_MAX_MB = 10


async def _cover_max_bytes(db: AsyncSession) -> int:
    """Максимальный размер обложки (байты) из глобальных настроек."""
    row = await db.scalar(
        select(GlobalSetting).where(GlobalSetting.key == "cover_max_size_mb")
    )
    if row is not None and row.value:
        import json

        try:
            mb = int(json.loads(row.value).get("value", 0))
            if mb > 0:
                return mb * 1024 * 1024
        except (ValueError, TypeError, json.JSONDecodeError):
            pass
    return DEFAULT_COVER_MAX_MB * 1024 * 1024


async def _get_own_release(
    db: AsyncSession, user: User, release_id: UUID
) -> Release:
    release = await db.scalar(
        select(Release).where(
            Release.id == release_id, Release.user_id == user.id
        )
    )
    if release is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Релиз не найден"
        )
    return release


@router.post(
    "/releases",
    response_model=ReleaseOut,
    status_code=status.HTTP_201_CREATED,
    summary="Создать релиз",
)
async def create_release_endpoint(
    payload: ReleaseCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReleaseOut:
    release = await create_release(db=db, user=current_user, data=payload)
    return ReleaseOut.model_validate(release)


@router.get("/releases", response_model=list[ReleaseOut], summary="Список релизов пользователя")
async def list_releases_endpoint(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ReleaseOut]:
    releases = await list_user_releases(db=db, user=current_user)
    return [ReleaseOut.model_validate(release) for release in releases]


@router.get(
    "/releases/draft",
    response_model=ReleaseOut,
    summary="Последний черновик пользователя",
)
async def get_latest_draft_endpoint(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReleaseOut:
    release = await db.scalar(
        select(Release)
        .where(
            Release.user_id == current_user.id,
            Release.status == ReleaseStatus.DRAFT,
        )
        .order_by(Release.created_at.desc())
        .limit(1)
    )
    if release is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Черновик не найден"
        )
    return ReleaseOut.model_validate(release)


@router.get(
    "/releases/{release_id}",
    response_model=ReleaseOut,
    summary="Получить релиз пользователя",
)
async def get_release_endpoint(
    release_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReleaseOut:
    release = await _get_own_release(db, current_user, release_id)
    return ReleaseOut.model_validate(release)


@router.put(
    "/releases/{release_id}",
    response_model=ReleaseOut,
    summary="Обновить информацию о релизе (только черновик)",
)
async def update_release_endpoint(
    release_id: UUID,
    payload: ReleaseCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReleaseOut:
    release = await _get_own_release(db, current_user, release_id)
    if release.status not in (ReleaseStatus.DRAFT, ReleaseStatus.REJECTED):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Редактировать можно только черновик или отклонённый релиз",
        )
    release.title = payload.title
    release.artist = payload.artist or current_user.artist_name
    release.genre = payload.genre
    release.release_type = payload.release_type
    release.instrumental_rights = payload.instrumental_rights
    release.release_date = payload.release_date
    release.vk_link = payload.vk_link
    release.yandex_music_link = payload.yandex_music_link
    release.apple_music_link = payload.apple_music_link
    release.youtube_music_link = payload.youtube_music_link
    release.spotify_link = payload.spotify_link
    release.last_step = 2
    await db.commit()
    await db.refresh(release)
    return ReleaseOut.model_validate(release)


@router.put(
    "/releases/{release_id}/files",
    response_model=ReleaseOut,
    summary="Сохранить доп. поля этапа 4 (файлы, комментарий, питчинг, подтверждения)",
)
async def update_release_files_endpoint(
    release_id: UUID,
    payload: ReleaseFilesUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReleaseOut:
    release = await _get_own_release(db, current_user, release_id)
    if release.status not in (ReleaseStatus.DRAFT, ReleaseStatus.REJECTED):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Редактировать можно только черновик или отклонённый релиз",
        )
    release.files_link = payload.files_link
    release.comment = payload.comment
    release.pitch = payload.pitch
    release.confirmed_owner = payload.confirmed_owner
    release.confirmed_access = payload.confirmed_access
    release.last_step = 4
    await db.commit()
    await db.refresh(release)
    return ReleaseOut.model_validate(release)


@router.post(
    "/releases/{release_id}/cover",
    response_model=ReleaseOut,
    summary="Загрузить обложку релиза (.jpg, .png, .webp, квадрат 1:1)",
)
async def upload_release_cover_endpoint(
    release_id: UUID,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReleaseOut:
    release = await _get_own_release(db, current_user, release_id)
    if release.status not in (ReleaseStatus.DRAFT, ReleaseStatus.REJECTED):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Загрузить обложку можно только для черновика или отклонённого релиза",
        )

    result = await save_upload(
        file,
        subdir="cover_preview",
        allowed_exts=COVER_PREVIEW_EXTS,
        max_bytes=await _cover_max_bytes(db),
    )
    release.cover_preview_url = result["url"]
    release.last_step = 4
    await db.commit()
    await db.refresh(release)
    return ReleaseOut.model_validate(release)


@router.get(
    "/releases/{release_id}/tracks",
    response_model=list[TrackOut],
    summary="Список треков релиза",
)
async def list_tracks_endpoint(
    release_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[TrackOut]:
    await _get_own_release(db, current_user, release_id)
    tracks = (
        await db.scalars(
            select(Track)
            .where(Track.release_id == release_id)
            .order_by(Track.order_number.asc())
        )
    ).all()
    return [TrackOut.model_validate(track) for track in tracks]


@router.put(
    "/releases/{release_id}/tracks",
    response_model=list[TrackOut],
    summary="Заменить все треки релиза (порядок = порядок в списке)",
)
async def replace_tracks_endpoint(
    release_id: UUID,
    tracks: list[TrackIn],
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[TrackOut]:
    release = await _get_own_release(db, current_user, release_id)
    if release.status not in (ReleaseStatus.DRAFT, ReleaseStatus.REJECTED):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Редактировать можно только черновик или отклонённый релиз",
        )
    if not tracks:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Добавьте хотя бы один трек",
        )
    max_tracks = MAX_TRACKS_BY_TYPE.get(release.release_type, 20)
    if len(tracks) > max_tracks:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Для релиза «{release.release_type}» максимум {max_tracks} треков",
        )

    await db.execute(delete(Track).where(Track.release_id == release_id))
    created: list[Track] = []
    for index, item in enumerate(tracks):
        track = Track(
            release_id=release_id,
            order_number=index + 1,
            title=item.title,
            artist=item.artist,
            author=item.author,
            composer=item.composer,
            tiktok_hint=item.tiktok_hint,
            explicit=item.explicit,
            lyrics=item.lyrics,
        )
        db.add(track)
        created.append(track)
    release.last_step = 3
    await db.commit()
    return [TrackOut.model_validate(track) for track in created]


@router.delete(
    "/releases/{release_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Удалить черновик релиза",
)
async def delete_release_endpoint(
    release_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    release = await _get_own_release(db, current_user, release_id)
    if release.status != ReleaseStatus.DRAFT:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Удалить можно только черновик",
        )
    await db.delete(release)
    await db.commit()


@router.post(
    "/releases/{release_id}/submit",
    response_model=ReleaseOut,
    summary="Отправить релиз на модерацию",
)
async def submit_release_endpoint(
    release_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReleaseOut:
    release = await db.scalar(
        select(Release).where(
            Release.id == release_id, Release.user_id == current_user.id
        )
    )
    if release is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Релиз не найден"
        )
    if release.status not in (ReleaseStatus.DRAFT, ReleaseStatus.REJECTED):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="На модерацию можно отправить только черновик или отклонённый релиз",
        )

    old_status = release.status.value
    release.status = ReleaseStatus.PENDING
    release.moderation_comment = None
    if release.submitted_at is None:
        release.submitted_at = datetime.now(timezone.utc)
    notify_release_status(
        db,
        user_id=current_user.id,
        release_id=release.id,
        release_title=release.title,
        old_status=old_status,
        new_status=ReleaseStatus.PENDING.value,
    )
    await db.commit()
    await db.refresh(release)
    return ReleaseOut.model_validate(release)