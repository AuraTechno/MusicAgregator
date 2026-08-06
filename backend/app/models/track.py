from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.release import Release


class Track(Base):
    __tablename__ = "tracks"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    release_id: Mapped[UUID] = mapped_column(
        ForeignKey("releases.id", ondelete="CASCADE"), index=True
    )
    order_number: Mapped[int] = mapped_column(Integer)
    title: Mapped[str] = mapped_column(String(255))
    artist: Mapped[str] = mapped_column(String(255))
    author: Mapped[str] = mapped_column(String(255))
    composer: Mapped[str] = mapped_column(String(255))
    tiktok_hint: Mapped[str | None] = mapped_column(String(50), nullable=True)
    explicit: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default="false"
    )
    lyrics: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    release: Mapped[Release] = relationship("Release", back_populates="tracks")

    def __repr__(self) -> str:
        return f"<Track {self.order_number}: {self.title!r}>"
