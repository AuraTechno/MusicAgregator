from datetime import date, datetime, timedelta
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.release import ReleaseStatus

MIN_RELEASE_DATE_OFFSET_DAYS = 7

MAX_TRACKS_BY_TYPE = {
    "single": 1,
    "ep": 20,
    "album": 20,
}


class CollaboratorIn(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    share_percent: int = Field(ge=0, le=100)


class CollaboratorOut(BaseModel):
    name: str
    share_percent: int


class TrackIn(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    artist: str = Field(min_length=1, max_length=255)
    author: str = Field(min_length=1, max_length=255)
    composer: str = Field(min_length=1, max_length=255)
    tiktok_hint: str | None = Field(default=None, max_length=50)
    explicit: bool
    lyrics: str | None = None

    @field_validator("tiktok_hint")
    @classmethod
    def normalize_tiktok_hint(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        return value or None

    @field_validator("lyrics")
    @classmethod
    def normalize_lyrics(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        return value or None


class TrackOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    release_id: UUID
    order_number: int
    title: str
    artist: str
    author: str
    composer: str
    tiktok_hint: str | None
    explicit: bool
    lyrics: str | None
    created_at: datetime


class ReleaseCreate(BaseModel):
    """Создание/обновление черновика. Обязательные поля проверяются на шаге «Далее»."""

    title: str = Field(default="", max_length=255)
    artist: str | None = Field(default=None, min_length=1, max_length=255)
    genre: str = Field(default="", max_length=100)
    release_type: Literal["single", "ep", "album"] = "single"
    instrumental_rights: Literal[
        "own", "purchased_exclusive", "purchased_rental"
    ] = "own"
    release_date: date | None = None
    vk_link: str | None = Field(default=None, max_length=500)
    yandex_music_link: str | None = Field(default=None, max_length=500)
    apple_music_link: str | None = Field(default=None, max_length=500)
    youtube_music_link: str | None = Field(default=None, max_length=500)
    spotify_link: str | None = Field(default=None, max_length=500)
    cover_url: str | None = Field(default=None, max_length=500)
    audio_url: str | None = Field(default=None, max_length=500)
    collaborators: list[CollaboratorIn] = []
    comment: str | None = Field(default=None, max_length=2000)

    @field_validator("release_date")
    @classmethod
    def validate_release_date(cls, value: date | None) -> date | None:
        if value is None:
            return None
        min_date = date.today() + timedelta(days=MIN_RELEASE_DATE_OFFSET_DAYS)
        if value < min_date:
            raise ValueError(
                f"Дата публикации не может быть раньше {min_date.isoformat()} "
                f"(сегодня + {MIN_RELEASE_DATE_OFFSET_DAYS} дней)"
            )
        return value

    @field_validator("vk_link", "yandex_music_link", "apple_music_link", "youtube_music_link", "spotify_link")
    @classmethod
    def normalize_artist_link(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        return value or None


class ReleaseFilesUpdate(BaseModel):
    """Доп. поля этапа 4 (файлы, комментарий модератору, питчинг, подтверждения)."""

    files_link: str | None = Field(default=None, max_length=500)
    comment: str | None = Field(default=None, max_length=2000)
    pitch: str | None = None
    confirmed_owner: bool = False
    confirmed_access: bool = False

    @field_validator("files_link")
    @classmethod
    def validate_files_link(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            return None
        if not (value.startswith("https://") or value.startswith("http://")):
            raise ValueError("Ссылка на файлы должна быть валидным URL (http/https)")
        return value


class ReleaseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    title: str
    artist: str
    genre: str
    release_type: str
    instrumental_rights: str
    release_date: date | None
    vk_link: str | None
    yandex_music_link: str | None
    apple_music_link: str | None
    youtube_music_link: str | None
    spotify_link: str | None
    files_link: str | None
    pitch: str | None
    confirmed_owner: bool
    confirmed_access: bool
    cover_url: str | None
    cover_preview_url: str | None = None
    upc: str | None = None
    audio_url: str | None
    collaborators: list[CollaboratorOut] = []
    status: ReleaseStatus
    comment: str | None = None
    moderation_comment: str | None = None
    submitted_at: datetime | None = None
    last_step: int = 2
    created_at: datetime