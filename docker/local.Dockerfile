# This docker file is used for local development via docker-compose
# Creating image based on official python3 image
FROM python:3.13-slim

# Fix python printing
ENV PYTHONUNBUFFERED 1

RUN pip install --no-cache-dir poetry

COPY pyproject.toml poetry.lock ./

RUN poetry config virtualenvs.create false \
    && poetry install --no-interaction --no-ansi --no-root

RUN mkdir /app
WORKDIR /app
ADD ./ /app/