import json
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AdminContext, require_permission
from app.db.session import get_db
from app.models.global_setting import GlobalSetting
from app.schemas.global_setting import GlobalSettingOut, GlobalSettingUpdate
from app.services.bootstrap import DEFAULT_GLOBAL_SETTINGS

router = APIRouter()

NUMERIC_KEYS = {
    "price_per_release",
    "price_unlimited_subscription",
    "price_express_moderation",
    "max_audio_size_mb",
    "max_cover_size_mb",
    "cover_max_size_mb",
    "max_releases_per_day",
}
STRING_KEYS = {"platform_name", "support_email", "release_terms_text", "license_link"}

KNOWN_KEYS = NUMERIC_KEYS | STRING_KEYS


def _normalize_value(key: str, value: Any) -> Any:
    """Проверяет и приводит значение настройки под её тип."""
    if key in NUMERIC_KEYS:
        if not isinstance(value, (int, float)) or isinstance(value, bool):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Значение должно быть числом",
            )
        return int(value) if float(value).is_integer() else float(value)
    if key in STRING_KEYS:
        if not isinstance(value, str) or not value.strip():
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Значение должно быть непустой строкой",
            )
        return value.strip()
    raise HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        detail=f"Неизвестная настройка: {key}",
    )


def _to_out(setting: GlobalSetting) -> GlobalSettingOut:
    return GlobalSettingOut(
        key=setting.key,
        value=json.loads(setting.value).get("value") if setting.value else None,
        description=setting.description,
        updated_at=setting.updated_at,
        updated_by=setting.updated_by,
    )


@router.get("/admin/settings", response_model=list[GlobalSettingOut])
async def get_admin_settings(
    ctx: AdminContext = Depends(require_permission("manage_global_settings")),
    db: AsyncSession = Depends(get_db),
) -> list[GlobalSettingOut]:
    """Все настройки платформы (только для manage_global_settings)."""
    rows = (
        await db.scalars(
            select(GlobalSetting).order_by(GlobalSetting.key)
        )
    ).all()
    return [_to_out(row) for row in rows]


@router.put(
    "/admin/settings/{key}",
    response_model=GlobalSettingOut,
)
async def update_admin_setting(
    key: str,
    payload: GlobalSettingUpdate,
    ctx: AdminContext = Depends(require_permission("manage_global_settings")),
    db: AsyncSession = Depends(get_db),
) -> GlobalSettingOut:
    """Обновляет настройку по ключу (только для manage_global_settings)."""
    setting = await db.scalar(
        select(GlobalSetting).where(GlobalSetting.key == key)
    )
    if setting is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Настройка не найдена",
        )

    value = _normalize_value(key, payload.value)
    setting.value = json.dumps({"value": value}, ensure_ascii=False)
    if payload.description is not None:
        setting.description = payload.description
    setting.updated_by = ctx.user.id
    await db.commit()
    await db.refresh(setting)
    return _to_out(setting)


@router.get("/settings/public")
async def get_public_settings(
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    """Публичные настройки (цены, лимиты, название платформы) для фронтенда."""
    result: dict[str, Any] = {}
    for key, (payload, _description) in DEFAULT_GLOBAL_SETTINGS.items():
        result[key] = payload["value"]

    rows = (
        await db.scalars(select(GlobalSetting))
    ).all()
    for row in rows:
        if row.key in KNOWN_KEYS and row.value:
            value = json.loads(row.value).get("value")
            result[row.key] = value
    return result
