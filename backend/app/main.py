from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.router import api_router
from app.core.config import settings
from app.db.session import AsyncSessionLocal
from app.services.bootstrap import ensure_rbac_seed


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Папка для загруженных файлов
    settings.media_path.mkdir(parents=True, exist_ok=True)

    # Создание ролей/разрешений и суперадмина из .env при старте
    async with AsyncSessionLocal() as session:
        await ensure_rbac_seed(session)

    yield


app = FastAPI(
    title=settings.app_name,
    version="0.3.0",
    docs_url="/docs",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

# CORS для локальных фронтендов (Vite dev server, Nginx, админ-панель)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)

# Загруженные файлы (аудио, обложки) раздаются из каталога media/
app.mount("/media", StaticFiles(directory=str(settings.media_path)), name="media")


@app.get("/", tags=["root"])
async def root() -> dict:
    return {"service": settings.app_name, "docs": "/docs"}