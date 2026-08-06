"""Сидирование ролей/разрешений и создание суперадмина из .env.

Вызывается при старте приложения (см. lifespan в app/main.py).
"""
import json

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.models.global_setting import GlobalSetting
from app.models.role import Permission, Role, RolePermission
from app.models.user import User

# код разрешения -> описание
PERMISSIONS: dict[str, str] = {
    "manage_users": "Управление пользователями (бан, удаление)",
    "moderate_releases": "Модерация релизов",
    "manage_finance": "Финансы: балансы и транзакции",
    "handle_support": "Поддержка: работа с тикетами",
    "manage_staff": "Управление персоналом (создание, редактирование сотрудников)",
    "view_analytics": "Просмотр аналитики",
    "manage_global_settings": "Глобальные настройки: цены и лимиты",
    "view_all_users": "Просмотр всех пользователей (с данными и IP)",
    "manage_notifications": "Рассылки: системные уведомления пользователям",
}

# роль -> (описание, список разрешений)
ROLES: dict[str, tuple[str, list[str]]] = {
    "superadmin": (
        "Главный администратор",
        [
            "manage_users",
            "moderate_releases",
            "manage_finance",
            "handle_support",
            "manage_staff",
            "view_analytics",
            "manage_global_settings",
            "view_all_users",
            "manage_notifications",
        ],
    ),
    "moderator": ("Модератор релизов", ["moderate_releases"]),
}

# ключ -> (JSON-значение, описание)
DEFAULT_GLOBAL_SETTINGS: dict[str, tuple[dict, str]] = {
    "price_per_release": (
        {"value": 500},
        "Цена за один релиз (руб.)",
    ),
    "price_unlimited_subscription": (
        {"value": 2500},
        "Цена за подписку «Неограниченно» в год (руб.)",
    ),
    "price_express_moderation": (
        {"value": 300},
        "Цена за ускоренную модерацию (доп. услуга, руб.)",
    ),
    "max_audio_size_mb": (
        {"value": 200},
        "Максимальный размер аудиофайла (МБ)",
    ),
    "max_cover_size_mb": (
        {"value": 10},
        "Максимальный размер обложки (МБ)",
    ),
    "cover_max_size_mb": (
        {"value": 10},
        "Максимальный размер обложки (МБ)",
    ),
    "max_releases_per_day": (
        {"value": 5},
        "Максимум релизов в день для одного пользователя",
    ),
    "platform_name": (
        {"value": "MusicDistro"},
        "Название платформы (отображается в футере)",
    ),
    "support_email": (
        {"value": "support@domain.ru"},
        "Контактный email поддержки",
    ),
    "release_terms_text": (
        {
            "value": (
                "# Условия загрузки релиза\n\n"
                "**Важно:** Загружая релиз, вы подтверждаете, что:\n\n"
                "1. Вы являетесь правообладателем всего контента\n"
                "2. Ваш релиз не нарушает авторские права третьих лиц\n"
                "3. Вы согласны с [лицензионным соглашением](/license)\n\n"
                "**Запрещено:**\n"
                "- Загружать контент с нецензурной лексикой (если не указано)\n"
                "- Использовать чужие инструменталы без разрешения\n"
                "- Загружать релизы с низким качеством звука\n\n"
                "Подробнее в лицензионном соглашении."
            )
        },
        "Текст условий загрузки релиза (этап 1), Markdown",
    ),
    "license_link": (
        {"value": "https://domain.ru/license"},
        "Ссылка на лицензионное соглашение",
    ),
}


async def _ensure_permissions(db: AsyncSession) -> dict[str, Permission]:
    by_code: dict[str, Permission] = {}
    for code, description in PERMISSIONS.items():
        permission = await db.scalar(select(Permission).where(Permission.code == code))
        if permission is None:
            permission = Permission(code=code, description=description)
            db.add(permission)
            await db.flush()
        by_code[code] = permission
    return by_code


async def _ensure_roles(db: AsyncSession, perms: dict[str, Permission]) -> dict[str, Role]:
    by_name: dict[str, Role] = {}
    for name, (description, codes) in ROLES.items():
        role = await db.scalar(select(Role).where(Role.name == name))
        if role is None:
            role = Role(name=name, description=description)
            db.add(role)
            await db.flush()

        # Обновляем связку роль->разрешения напрямую (без присваивания коллекции,
        # чтобы не триггерить lazy-load в async-контексте)
        await db.execute(delete(RolePermission).where(RolePermission.role_id == role.id))
        for code in codes:
            if code in perms:
                db.add(RolePermission(role_id=role.id, permission_id=perms[code].id))
        await db.flush()

        by_name[name] = role
    return by_name


async def _ensure_superadmin(db: AsyncSession, superadmin_role: Role) -> None:
    email = settings.admin_email
    password_hash = settings.admin_password_hash

    admin = await db.scalar(select(User).where(User.email == email))
    if admin is None:
        # Пароль приходит уже захешированным из .env (ADMIN_PASSWORD_HASH)
        if not password_hash:
            raise RuntimeError(
                "ADMIN_PASSWORD_HASH не задан в .env — не могу создать суперадмина"
            )
        admin = User(
            email=email,
            password_hash=password_hash,
            artist_name="Admin",
            full_name="Супер Админ",
            role=superadmin_role,
            is_active=True,
        )
        db.add(admin)
    else:
        # Гарантируем, что существующая запись остаётся активным суперадмином
        admin.role = superadmin_role
        admin.is_active = True
    await db.commit()


async def _ensure_global_settings(db: AsyncSession) -> None:
    """Создаёт недостающие настройки со значениями по умолчанию."""
    for key, (payload, description) in DEFAULT_GLOBAL_SETTINGS.items():
        existing = await db.scalar(
            select(GlobalSetting).where(GlobalSetting.key == key)
        )
        if existing is None:
            db.add(
                GlobalSetting(
                    key=key,
                    value=json.dumps(payload, ensure_ascii=False),
                    description=description,
                )
            )
            await db.flush()


async def ensure_rbac_seed(db: AsyncSession) -> None:
    permissions = await _ensure_permissions(db)
    roles = await _ensure_roles(db, permissions)
    await _ensure_superadmin(db, roles["superadmin"])
    await _ensure_global_settings(db)
    await db.commit()