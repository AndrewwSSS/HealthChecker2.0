# HealthChecker2.0

Health and nutrition tracker: a Django REST API and a React (Vite) frontend in one repository.

| Folder | What it is |
| --- | --- |
| `backend/` | Django + Django REST Framework API, PostgreSQL, MinIO for files |
| `frontend/` | React + Vite single-page app |

## Quick start (Docker)

```bash
make env       # create .env from .env.example, then fill in the values
make rebuild   # build and start everything, then follow the logs
```

| Service | Address |
| --- | --- |
| Frontend | http://localhost:3000 |
| API | http://localhost:8000/api/v1/ |
| Django admin | http://localhost:8000/admin/ |
| MinIO console | http://localhost:9001 |

Ports can be changed in `.env` (`FRONTEND_HOST_PORT`, `DJANGO_HOST_PORT`, `POSTGRES_HOST_PORT`).

Run `make` to see all commands (migrations, tests, shells, logs).

## Without Docker

- Backend: in `backend/`, `pip install -r requirements.txt`, set `POSTGRES_HOST=localhost` in `.env`, then `python manage.py runserver`.
- Frontend: in `frontend/`, `npm install`, `cp .env.example .env`, then `npm run dev` (http://localhost:5173).
