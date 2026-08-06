FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

COPY pyproject.toml ./
COPY alembic.ini ./
COPY entrypoint.sh ./
RUN chmod +x entrypoint.sh

RUN pip install --no-cache-dir -e .

COPY app ./app
COPY alembic ./alembic
COPY tests ./tests

EXPOSE 8000

ENTRYPOINT ["./entrypoint.sh"]