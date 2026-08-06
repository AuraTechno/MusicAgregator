from __future__ import annotations

from datetime import date, datetime
from enum import StrEnum
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import Boolean, Date, DateTime, Enum, ForeignKey, Integer, String, Text, text, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.moderation_log import ReleaseModerationLog
    from app.models.track import Track


def _enum_values(enum_cls) -> list[str]:
    return [member.value for member in enum_cls]


class ReleaseStatus(StrEnum):
    DRAFT = "draft"
    PENDING = "pending"
    MODERATION = "moderation"
    REJECTED = "rejected"
    RELEASED = "released"


class ReleaseType(StrEnum):
    SINGLE = "single"
    EP = "ep"
    ALBUM = "album"


class InstrumentalRights(StrEnum):
    OWN = "own"
    PURCHASED_EXCLUSIVE = "purchased_exclusive"
    PURCHASED_RENTAL = "purchased_rental"


class Release(Base):
    __tablename__ = "releases"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    title: Mapped[str] = mapped_column(String(255))
    artist: Mapped[str] = mapped_column(String(255))
    genre: Mapped[str] = mapped_column(String(100))
    release_type: Mapped[str] = mapped_column(String(20), default="single", server_default="single")
    instrumental_rights: Mapped[str] = mapped_column(
        String(50), default="own", server_default="own"
    )
    release_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    vk_link: Mapped[str | None] = mapped_column(String(500), nullable=True)
    yandex_music_link: Mapped[str | None] = mapped_column(String(500), nullable=True)
    apple_music_link: Mapped[str | None] = mapped_column(String(500), nullable=True)
    youtube_music_link: Mapped[str | None] = mapped_column(String(500), nullable=True)
    spotify_link: Mapped[str | None] = mapped_column(String(500), nullable=True)
    files_link: Mapped[str | None] = mapped_column(String(500), nullable=True)
    pitch: Mapped[str | None] = mapped_column(Text, nullable=True)
    confirmed_owner: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default="false"
    )
    confirmed_access: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default="false"
    )
    cover_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    cover_preview_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    upc: Mapped[str | None] = mapped_column(String(32), nullable=True)
    audio_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    collaborators: Mapped[list] = mapped_column(
        JSONB, default=list, server_default=text("'[]'::jsonb")
    )
    comment: Mapped[str | None] = mapped_column(Text, nullable=True)
    moderation_comment: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[ReleaseStatus] = mapped_column(
        Enum(ReleaseStatus, name="release_status", values_callable=_enum_values),
        default=ReleaseStatus.DRAFT,
        server_default=ReleaseStatus.DRAFT.value,
    )
    submitted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    last_step: Mapped[int] = mapped_column(
        Integer, default=2, server_default="2"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    tracks: Mapped[list[Track]] = relationship(
        "Track", back_populates="release", order_by="Track.order_number"
    )
    moderation_logs: Mapped[list[ReleaseModerationLog]] = relationship(
        "ReleaseModerationLog", back_populates="release"
    )

    def __repr__(self) -> str:
        return f"<Release {self.title!r} ({self.status})>"