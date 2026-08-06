from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field


class NotificationOut(BaseModel):
    """Уведомление пользователя."""

    id: UUID
    type: str
    title: str
    message: str
    data: dict[str, Any] | None = None
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class NotificationsPage(BaseModel):
    """Страница уведомлений с пагинацией."""

    items: list[NotificationOut]
    total: int
    page: int
    page_size: int


class UnreadCountOut(BaseModel):
    """Количество непрочитанных уведомлений."""

    count: int


class NotificationBroadcastRequest(BaseModel):
    """Рассылка системного уведомления всем пользователям."""

    title: str = Field(min_length=1, max_length=255)
    message: str = Field(min_length=1, max_length=2000)


class NotificationBroadcastOut(BaseModel):
    """Результат рассылки системного уведомления."""

    sent_count: int


class BroadcastStatsOut(BaseModel):
    """Статистика рассылки: сколько пользователей получат уведомление."""

    user_count: int
    last_broadcast_at: datetime | None = None
