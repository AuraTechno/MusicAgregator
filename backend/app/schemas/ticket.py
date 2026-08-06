from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

TicketStatus = Literal["created", "in_work", "answered"]


class TicketUserOut(BaseModel):
    id: UUID
    artist_name: str | None
    email: str


class TicketCreate(BaseModel):
    subject: str = Field(min_length=1, max_length=255)
    message: str = Field(min_length=1, max_length=5000)


class TicketOut(BaseModel):
    id: UUID
    user: TicketUserOut
    subject: str
    message: str
    status: str
    is_urgent: bool
    created_at: datetime
    updated_at: datetime


class TicketMessageOut(BaseModel):
    id: UUID
    user_id: UUID
    author_name: str | None
    message: str
    is_from_staff: bool
    created_at: datetime


class TicketDetailOut(TicketOut):
    messages: list[TicketMessageOut] = []


class TicketStatusUpdate(BaseModel):
    status: TicketStatus


class TicketReply(BaseModel):
    message: str = Field(min_length=1, max_length=5000)
