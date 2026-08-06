# MusicRelese — сервис дистрибуции музыки

Веб-сервис для дистрибуции музыки: артисты загружают релизы, система готовит их к распространению по стриминговым площадкам и генерирует смарт-ссылки.

## Стек

| Слой     | Технологии                                          |
|----------|-----------------------------------------------------|
| Backend  | Python 3.12, FastAPI, SQLAlchemy 2.0 (async), Alembic |
| Frontend | React 18, TypeScript, Vite, React Router             |
| DB       | PostgreSQL 16                                        |
| Infra    | Docker, Docker Compose, Nginx                        |

## Структура проекта

```
.
├── backend/                     # FastAPI-приложение
│   ├── app/
│   │   ├── main.py              # точка входа
│   │   ├── core/                # конфиг, безопасность
│   │   ├── api/v1/              # версионированные роутеры
│   │   ├── models/              # SQLAlchemy-модели
│   │   ├── schemas/             # Pydantic-схемы
│   │   ├── services/            # бизнес-логика
│   │   └── db/                  # сессия БД, базовый класс
│   ├── tests/
│   └── Dockerfile
├── frontend/                    # React SPA
│   ├── src/
│   │   ├── pages/               # страницы по маршрутам
│   │   ├── components/          # переиспользуемые компоненты
│   │   ├── routes/              # конфигурация маршрутов
│   │   ├── api/                 # клиент к API
│   │   ├── hooks/               # кастомные хуки
│   │   └── store/               # глобальное состояние
│   ├── public/
│   └── Dockerfile
├── docker/
│   ├── nginx/nginx.conf         # reverse-proxy для фронтенда
│   └── postgres/init.sql        # инициализация БД
├── docker-compose.yml
└── .env.example
```

## Маршруты приложения

| Маршрут                | Описание                                  |
|------------------------|-------------------------------------------|
| `/`                    | Главный лендинг                           |
| `/app`                 | Личный кабинет (обёртка с защищёнными роутами) |
| `/app/dashboard`       | Дашборд артиста                           |
| `/app/release/create`  | Создание нового релиза                     |
| `/app/releases`        | Список релизов                             |
| `/links`               | Страница смарт-ссылок (вне личного кабинета) |

## Быстрый старт

### Требования

- Docker 24+ и Docker Compose v2
- (для локальной разработки без Docker) Python 3.12+ и Node.js 20+

### 1. Клонировать и настроить окружение

```bash
git clone <repo-url> MusicRelese
cd MusicRelese

cp .env.example .env
# отредактируйте .env — смените пароли и SECRET_KEY:
#   openssl rand -hex 32   # для генерации SECRET_KEY
```

### 2. Запуск через Docker

```bash
docker compose up -d --build
```

После сборки сервисы будут доступны:

- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- Swagger-документация: http://localhost:8000/docs
- PostgreSQL: localhost:5432

Миграции БД выполняются автоматически при старте бэкенда
(см. `backend/entrypoint.sh`).

### 3. Локальная разработка без Docker

**Backend:**

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
cp ../.env .env   # или экспортируйте переменные окружения
alembic upgrade head
uvicorn app.main:app --reload
```

**Frontend:**

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173, проксирует /api на :8000
```

## Часто используемые команды

```bash
docker compose logs -f backend    # логи бэкенда
docker compose ps                 # статус сервисов
docker compose down               # остановить (с сохранением данных)
docker compose down -v            # остановить и удалить volume (данные БД)
```

## Генерация миграций (Alembic)

```bash
docker compose exec backend alembic revision --autogenerate -m "описание"
docker compose exec backend alembic upgrade head
```

## Тесты

```bash
# backend
docker compose exec backend pytest

# frontend
cd frontend && npm run test
```

## Стайлинг кода

- Backend: `ruff check . && ruff format .` (внутри `backend/`)
- Frontend: `npm run lint` (внутри `frontend/`)

## Roadmap (ориентир)

- [ ] Аутентификация и профиль артиста
- [ ] Загрузка релизов и треков (аудио, обложки, метаданные)
- [ ] Валидация метаданных и проверка прав
- [ ] Распределение по площадкам (API лейблов)
- [ ] Генерация смарт-ссылок (страница `/links`)
- [ ] Отчётность и статистика продаж/стримов