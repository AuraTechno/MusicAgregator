#!/usr/bin/env bash
set -e

echo "Применяем миграции БД..."
alembic upgrade head

if [ "$#" -gt 0 ]; then
  exec "$@"
fi

echo "Запускаем uvicorn..."
exec uvicorn app.main:app --host 0.0.0.0 --port 8000