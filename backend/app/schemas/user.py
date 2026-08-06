import re
from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    first_name: str = Field(min_length=1, max_length=255)
    last_name: str = Field(min_length=1, max_length=255)
    middle_name: str | None = Field(default=None, max_length=255)
    birth_date: date
    artist_name: str | None = Field(default=None, max_length=255)

    @field_validator("first_name", "last_name", "middle_name")
    @classmethod
    def strip_names(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            raise ValueError("Поле не может быть пустым")
        return value

    @field_validator("password")
    @classmethod
    def password_strength(cls, value: str) -> str:
        if not re.search(r"\d", value):
            raise ValueError("Пароль должен содержать минимум одну цифру")
        if not re.search(r"[A-ZА-ЯЁ]", value):
            raise ValueError("Пароль должен содержать минимум одну заглавную букву")
        return value

    @field_validator("birth_date")
    @classmethod
    def birth_date_not_future_and_13(cls, value: date) -> date:
        today = date.today()
        if value > today:
            raise ValueError("Дата рождения не может быть в будущем")
        age = today.year - value.year - ((today.month, today.day) < (value.month, value.day))
        if age < 13:
            raise ValueError("Минимальный возраст — 13 лет")
        return value


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: EmailStr
    artist_name: str | None
    first_name: str | None
    last_name: str | None
    middle_name: str | None
    birth_date: date | None
    role_id: UUID | None
    role_name: str | None = None
    is_active: bool
    created_at: datetime
    updated_at: datetime
    permissions: list[str] = []


class UserAdminOut(BaseModel):
    """Пользователь в админских списках (/api/users, /api/users/search)."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: EmailStr
    first_name: str | None
    last_name: str | None
    middle_name: str | None
    birth_date: date | None
    artist_name: str | None
    is_active: bool
    created_at: datetime


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut