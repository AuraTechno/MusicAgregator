from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.schemas.release import CollaboratorOut, TrackOut


class AdminLoginRequest(BaseModel):
    email: EmailStr
    password: str


class PermissionOut(BaseModel):
    code: str
    description: str | None


class RoleOut(BaseModel):
    id: UUID
    name: str
    description: str | None


class AdminUserOut(BaseModel):
    """Сотрудник + его разрешения (для /me и /login)."""

    id: UUID
    email: EmailStr
    full_name: str | None
    role_id: UUID | None
    role_name: str | None
    is_active: bool
    permissions: list[PermissionOut] = []
    created_at: datetime


class AdminLoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: AdminUserOut


class AdminUserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    full_name: str = Field(min_length=1, max_length=255)
    role_id: UUID


class AdminUserRoleUpdate(BaseModel):
    role_id: UUID


class AdminUserListItem(BaseModel):
    id: UUID
    email: EmailStr
    full_name: str | None
    role_name: str | None
    is_active: bool
    created_at: datetime


# ---------- Персонал (гибкие разрешения) ----------


class StaffUserOut(BaseModel):
    """Сотрудник с должностью и прямыми разрешениями (блоками доступа)."""

    id: UUID
    email: EmailStr
    first_name: str | None
    last_name: str | None
    middle_name: str | None
    birth_date: date | None
    full_name: str | None
    position: str | None
    is_active: bool
    is_superadmin: bool = False
    permissions: list[PermissionOut] = []
    created_at: datetime


class StaffUserCreate(BaseModel):
    email: EmailStr
    first_name: str = Field(min_length=1, max_length=255)
    last_name: str = Field(min_length=1, max_length=255)
    middle_name: str | None = Field(default=None, max_length=255)
    birth_date: date | None = None
    position: str | None = Field(default=None, max_length=255)
    permissions: list[str] = Field(default_factory=list)


class StaffUserUpdate(BaseModel):
    first_name: str | None = Field(default=None, min_length=1, max_length=255)
    last_name: str | None = Field(default=None, min_length=1, max_length=255)
    middle_name: str | None = Field(default=None, max_length=255)
    birth_date: date | None = None
    position: str | None = Field(default=None, max_length=255)
    permissions: list[str] | None = None
    is_active: bool | None = None


class StaffCreateResponse(BaseModel):
    """Ответ на создание: учётка + временный пароль (приглашение)."""

    user: StaffUserOut
    temporary_password: str


class AdminReleaseOut(BaseModel):
    """Релиз в списке модерации."""

    id: UUID
    title: str
    artist: str
    genre: str
    release_type: str = "single"
    cover_url: str | None
    cover_preview_url: str | None = None
    upc: str | None = None
    audio_url: str | None
    status: str
    submitted_at: datetime | None = None
    created_at: datetime


class ModerationLogOut(BaseModel):
    """Запись журнала модерации: кто и когда изменил статус."""

    id: UUID
    from_status: str | None = None
    to_status: str
    comment: str | None = None
    admin_name: str | None = None
    created_at: datetime


class AdminReleaseDetailOut(AdminReleaseOut):
    """Полная информация о релизе для модального окна модератора."""

    instrumental_rights: str = "own"
    release_date: date | None = None
    vk_link: str | None = None
    yandex_music_link: str | None = None
    apple_music_link: str | None = None
    youtube_music_link: str | None = None
    spotify_link: str | None = None
    files_link: str | None = None
    pitch: str | None = None
    collaborators: list[CollaboratorOut] = []
    tracks: list[TrackOut] = []
    comment: str | None = None
    moderation_comment: str | None = None
    last_step: int = 2
    logs: list[ModerationLogOut] = []


class AdminReleaseUpdate(BaseModel):
    """Обновление релиза модератором: статус, UPC, причина отказа/комментарий."""

    status: Literal[
        "draft", "pending", "moderation", "rejected", "released"
    ]
    upc: str | None = Field(default=None, max_length=32)
    reason: str | None = Field(default=None, max_length=2000)
    comment: str | None = Field(default=None, max_length=2000)


class AdminReleaseModerate(BaseModel):
    status: Literal["rejected"]
    comment: str | None = Field(default=None, max_length=2000)


class TransactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    amount: float
    description: str | None
    created_at: datetime


class AdminStatsOut(BaseModel):
    total_releases: int
    pending_releases: int
    open_tickets: int
    total_balance: float
    last_transactions: list[TransactionOut] = []


# ---------- Финансы ----------


class UserBalanceOut(BaseModel):
    """Пользователь-артист с балансом для таблицы финансов."""

    id: UUID
    artist_name: str
    email: EmailStr
    balance: float
    last_transaction: TransactionOut | None = None


class UserRefOut(BaseModel):
    id: UUID
    artist_name: str
    email: EmailStr


class TransactionListItem(BaseModel):
    """Транзакция для общей истории."""

    id: UUID
    user: UserRefOut
    release_title: str | None = None
    amount: float
    tx_type: str
    description: str | None = None
    created_by: UserRefOut | None = None
    created_at: datetime


class UserTransactionOut(BaseModel):
    """Транзакция пользователя для модалки истории."""

    id: UUID
    release_title: str | None = None
    amount: float
    tx_type: str
    description: str | None = None
    created_at: datetime


class ReleaseBriefOut(BaseModel):
    id: UUID
    title: str
    artist: str
    genre: str
    status: str
    created_at: datetime


class TransactionCreate(BaseModel):
    user_id: UUID
    release_id: UUID | None = None
    amount: float = Field(gt=0, description="Сумма в долларах, > 0")
    description: str | None = Field(default=None, max_length=500)


# ---------- Пользователи (баны, данные, IP) ----------


class AdminPlatformUser(BaseModel):
    """Пользователь платформы в списке /admin/users."""

    id: UUID
    full_name: str | None
    first_name: str | None
    last_name: str | None
    email: EmailStr
    birth_date: date | None
    release_count: int
    is_active: bool
    banned_until: datetime | None
    ban_reason: str | None
    last_ip: str | None
    created_at: datetime


class AdminUserListResponse(BaseModel):
    items: list[AdminPlatformUser]
    total: int
    page: int
    page_size: int


class AdminTicketBrief(BaseModel):
    """Тикет пользователя для модалки (вкладка «Тикеты»)."""

    id: UUID
    subject: str
    message: str
    status: str
    created_at: datetime


class AdminUserDetailOut(BaseModel):
    """Полные данные пользователя + транзакции и тикеты."""

    id: UUID
    full_name: str | None
    first_name: str | None
    last_name: str | None
    middle_name: str | None
    email: EmailStr
    birth_date: date | None
    artist_name: str | None
    last_ip: str | None
    is_active: bool
    banned_until: datetime | None
    ban_reason: str | None
    created_at: datetime
    transactions: list[UserTransactionOut] = []
    tickets: list[AdminTicketBrief] = []


class UserBanRequest(BaseModel):
    reason: str = Field(min_length=1, max_length=2000)
    days: int | None = Field(default=None, ge=1, description="None = навсегда")


class AdminUserReleaseOut(BaseModel):
    """Релиз пользователя для модалки /admin/users."""

    id: UUID
    title: str
    artist: str
    genre: str
    cover_url: str | None
    audio_url: str | None
    status: str
    created_at: datetime


class AdminUserReleaseUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    genre: str | None = Field(default=None, min_length=1, max_length=100)
    status: Literal[
        "draft", "pending", "moderation", "rejected", "released"
    ] | None = None