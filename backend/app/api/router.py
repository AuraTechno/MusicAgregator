from fastapi import APIRouter

from app.api.endpoints import (
    admin,
    admin_finance,
    auth,
    health,
    notifications,
    releases,
    settings,
    tickets,
    uploads,
    users,
    wallet,
)

api_router = APIRouter(prefix="/api")

api_router.include_router(health.router, tags=["health"])
api_router.include_router(auth.router, tags=["auth"])
api_router.include_router(uploads.router, tags=["uploads"])
api_router.include_router(releases.router, tags=["releases"])
api_router.include_router(tickets.router, tags=["tickets"])
api_router.include_router(users.router, tags=["users"])
api_router.include_router(wallet.router, tags=["wallet"])
api_router.include_router(notifications.router, tags=["notifications"])
api_router.include_router(settings.router, tags=["settings"])
api_router.include_router(admin.router, tags=["admin"])
api_router.include_router(admin_finance.router, tags=["admin"])