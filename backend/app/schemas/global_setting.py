from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel


class GlobalSettingOut(BaseModel):
    key: str
    value: Any
    description: str | None
    updated_at: datetime
    updated_by: UUID | None


class GlobalSettingUpdate(BaseModel):
    value: Any
    description: str | None = None
