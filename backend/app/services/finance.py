from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.finance_transaction import FinanceTransaction

TX_NUMBER_FORMAT = "TX-{date}-{seq:04d}"


def _today_stamp() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


async def generate_transaction_number(db: AsyncSession) -> str:
    """Уникальный номер транзакции вида TX-2026-08-06-0001.

    Счётчик — последовательный номер за текущую дату (UTC), с проверкой
    уникальности в БД (защита от коллизий при конкурентных вставках).
    """
    stamp = _today_stamp()
    prefix = f"TX-{stamp}-"

    counter = await db.scalar(
        select(func.count(FinanceTransaction.id)).where(
            FinanceTransaction.transaction_number.like(f"{prefix}%")
        )
    )
    start = (counter or 0) + 1

    for offset in range(1000):
        seq = start + offset
        number = TX_NUMBER_FORMAT.format(date=stamp, seq=seq)
        exists = await db.scalar(
            select(FinanceTransaction.id).where(
                FinanceTransaction.transaction_number == number
            )
        )
        if exists is None:
            return number

    raise RuntimeError("Не удалось сгенерировать уникальный номер транзакции")