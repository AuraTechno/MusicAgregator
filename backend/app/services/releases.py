from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.release import Release
from app.models.user import User
from app.schemas.release import ReleaseCreate


async def create_release(
    db: AsyncSession, user: User, data: ReleaseCreate
) -> Release:
    release = Release(
        user_id=user.id,
        title=data.title,
        artist=data.artist or user.artist_name,
        genre=data.genre,
        release_type=data.release_type,
        instrumental_rights=data.instrumental_rights,
        release_date=data.release_date,
        vk_link=data.vk_link,
        yandex_music_link=data.yandex_music_link,
        apple_music_link=data.apple_music_link,
        youtube_music_link=data.youtube_music_link,
        spotify_link=data.spotify_link,
        cover_url=data.cover_url,
        audio_url=data.audio_url,
        comment=data.comment,
        collaborators=[item.model_dump() for item in data.collaborators],
    )
    db.add(release)
    await db.commit()
    await db.refresh(release)
    return release


async def list_user_releases(db: AsyncSession, user: User) -> list[Release]:
    result = await db.scalars(
        select(Release)
        .where(Release.user_id == user.id)
        .order_by(Release.created_at.desc())
    )
    return list(result.all())