from decimal import Decimal
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.notification import Notification, NotificationType
from app.models.release import ReleaseStatus


RELEASE_STATUS_LABELS = {
    ReleaseStatus.DRAFT.value: "Черновик",
    ReleaseStatus.PENDING.value: "На рассмотрении",
    ReleaseStatus.MODERATION.value: "На модерации",
    ReleaseStatus.REJECTED.value: "Отклонён",
    ReleaseStatus.RELEASED.value: "Опубликован",
}


def _fmt_amount(amount: Decimal | int | str) -> str:
    """Форматирование суммы для текста уведомления (500.00 → 500)."""
    return f"{Decimal(str(amount)):.2f}".rstrip("0").rstrip(".")


def _release_status_label(status: str) -> str:
    return RELEASE_STATUS_LABELS.get(status, status)


def _add(
    db: AsyncSession,
    *,
    user_id,
    type_: NotificationType,
    title: str,
    message: str,
    data: dict | None = None,
) -> Notification:
    notification = Notification(
        user_id=user_id,
        type=type_,
        title=title,
        message=message,
        data=data,
    )
    db.add(notification)
    return notification


def build_release_status_notification(
    *,
    release_id,
    release_title: str,
    old_status: str,
    new_status: str,
    reason: str | None = None,
) -> tuple[str, str, dict] | None:
    """Контент уведомления о смене статуса релиза.

    Возвращает (title, message, data) или None, если статусы не изменились.
    """
    if old_status == new_status:
        return None
    label = _release_status_label(new_status)
    message = f"Ваш релиз '{release_title}' переведен в статус '{label}'"
    if new_status == ReleaseStatus.REJECTED.value and reason:
        message += f" Причина: {reason}"
    data = {
        "release_id": str(release_id),
        "old_status": old_status,
        "new_status": new_status,
        "reason": reason or None,
    }
    return "Статус релиза изменен", message, data


def build_transaction_notification(
    *,
    transaction_id: str,
    amount: Decimal,
    deposit: bool,
    description: str | None = None,
) -> tuple[str, str, dict]:
    """Контент уведомления о начислении/списании средств."""
    formatted = _fmt_amount(amount)
    if deposit:
        title = "Начисление средств"
        message = f"Вам начислено {formatted} ₽."
    else:
        title = "Списание средств"
        message = f"С вашего счета списано {formatted} ₽."
    if description:
        message += f" Причина: {description}"
    data = {
        "transaction_id": str(transaction_id),
        "amount": str(amount),
        "description": description or "",
    }
    return title, message, data


def notify_release_status(
    db: AsyncSession,
    *,
    user_id,
    release_id,
    release_title: str,
    old_status: str,
    new_status: str,
    reason: str | None = None,
) -> Notification | None:
    """Создать уведомление о смене статуса релиза, если статусы изменились."""
    built = build_release_status_notification(
        release_id=release_id,
        release_title=release_title,
        old_status=old_status,
        new_status=new_status,
        reason=reason,
    )
    if built is None:
        return None
    title, message, data = built
    return _add(
        db,
        user_id=user_id,
        type_=NotificationType.RELEASE_STATUS,
        title=title,
        message=message,
        data=data,
    )


def notify_transaction(
    db: AsyncSession,
    *,
    user_id,
    transaction_id,
    amount: Decimal,
    deposit: bool = False,
    description: str | None = None,
) -> Notification | None:
    """Создать уведомление о транзакции (начисление или списание)."""
    title, message, data = build_transaction_notification(
        transaction_id=transaction_id,
        amount=amount,
        deposit=deposit,
        description=description,
    )
    return _add(
        db,
        user_id=user_id,
        type_=NotificationType.TRANSACTION,
        title=title,
        message=message,
        data=data,
    )


def notify_system(
    db: AsyncSession,
    *,
    user_ids: list[UUID],
    title: str,
    message: str,
    data: dict | None = None,
) -> list[Notification]:
    """Рассылка системного уведомления указанным пользователям."""
    created = [
        _add(
            db,
            user_id=user_id,
            type_=NotificationType.SYSTEM,
            title=title,
            message=message,
            data=data,
        )
        for user_id in user_ids
    ]
    return created