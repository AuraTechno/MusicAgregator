import os
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # App
    app_name: str = "Music Release API"
    debug: bool = False

    # Database
    database_url: str = (
        "postgresql+asyncpg://music:music@localhost:5432/music_release"
    )

    # Security
    secret_key: str = "dev-secret-change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    refresh_token_expire_days: int = 30

    # CORS (через запятую)
    cors_origins: str = "http://localhost:3000,http://localhost:5173,http://localhost:3001"

    # Media
    media_root: str = "./media"

    # Админка (RBAC). Суперадмин создаётся автоматически при старте.
    admin_email: str = "admin@domain.ru"
    admin_password_hash: str = ""

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def media_path(self) -> Path:
        if os.path.isabs(self.media_root):
            return Path(self.media_root)
        return Path.cwd() / self.media_root


settings = Settings()