# HealthChecker

Track meals, workouts, body measurements and goals in one place.
A full-stack app with a Django REST API and a React single-page frontend.

![Dashboard: today's calories, meals, trainings and goal progress](docs/screenshots/dashboard.png)

## What it does

- **Meals:** log breakfast, lunch, dinner and snacks from products and dishes, with calories, protein, fat and carbs for each meal and each day. Save a meal as a template and reuse it. An AI estimate from a photo of a plate is optional.
- **Products and dishes:** your own items with nutrition per 100 g, dishes made from ingredients, and the option to share them with other users. An AI suggestion fills in a dish's nutrition from its recipe.
- **Trainings:** sessions with exercises and sets (weight × reps or time), sets you tick off as you go, templates and progress photos.
- **Metrics:** daily body, activity and nutrition values (weight, steps, water, waist and more), your own measurement types, and charts with the latest, average, lowest and highest values.
- **Goals:** reach at least a value ("10,000 steps"), get down to one ("from 86 to 78 kg") or stay under a daily limit ("2,300 kcal"). The server calculates progress and status, so the dashboard and the goals page always agree.
- **Works on phones:** every page is built mobile-first.

## Screenshots

| Goals | Metrics |
| --- | --- |
| ![Goals with a weight-loss path, an achieved step goal and a daily calorie limit](docs/screenshots/goals.png) | ![Weight chart over four weeks with the latest, average, lowest and highest values](docs/screenshots/metrics.png) |
| **Meals** | **Trainings** |
| ![Today's breakfast and lunch with nutrition totals](docs/screenshots/meals.png) | ![A strength session with exercises and completed sets](docs/screenshots/trainings.png) |

<p align="center">
  <img src="docs/screenshots/dashboard-mobile.png" width="300" alt="The dashboard on a phone">
</p>

## Tech stack

| Part | Tools |
| --- | --- |
| API | Python, Django 6, Django REST Framework, SimpleJWT |
| Database and files | PostgreSQL, MinIO (S3-compatible) through django-storages |
| Frontend | React 19, React Router 7, Vite, Tailwind CSS 4, Recharts |
| AI (optional) | OpenAI, behind a provider interface with an offline stub |
| Tooling | Docker Compose, Make, ESLint, Playwright for screenshots |

## How it's built

- **Login sessions:** the access token lives only in memory and expires after 15 minutes. The refresh token is an HTTP-only, `SameSite=Strict` cookie that page scripts can't read. It rotates on every use and the old one is blacklisted, so a copied token stops working. Logging out or changing the password ends the session on the server. Browser tabs take turns refreshing (Web Locks API), so two tabs never send the same token.
- **Backend layout:** API views stay thin. Writes go through services and reads through selectors, so every rule lives in one place and is tested there.
- **Data stays consistent:** database unique rules back up the services' duplicate checks. If two identical requests race past a check, a central error handler turns the database error into a normal "already exists" answer instead of a server error.
- **Limits:** AI requests are limited per user and sign-up attempts per IP address, with messages that say when to try again.
- **Safe defaults:** input is sanitized before it's sent, the page has a strict Content Security Policy, uploaded photos have a size limit, and tests can never call the paid AI API.
- **Frontend:** a small UI kit of its own with design tokens, shared by every page. The charts page loads only when it's opened, which keeps the main bundle small.
- **Tests:** nearly 400 backend tests (Django test runner), from services to API responses and race conditions.

## Run it locally

You need Docker and `make` (on Windows, use Git Bash or WSL).

```bash
make env      # create .env from .env.example, then fill in the values
make rebuild  # build and start everything; migrations run on start
make demo     # optional: a demo account with four weeks of data
```

Open http://localhost:3000 and log in as `demo` with the password `Demo-pass-2026`. Use `localhost`, not `127.0.0.1`: the login cookie is shared only within one site.

| Service | Address |
| --- | --- |
| Frontend | http://localhost:3000 |
| API | http://localhost:8000/api/v1/ |
| Django admin | http://localhost:8000/admin/ |
| MinIO console | http://localhost:9001 |

- **AI features:** set `OPENAI_API_KEY` in `.env`, or set `AI_PROVIDER=stub` to try them without a key (fixed sample answers).
- **Ports:** change them in `.env` (`FRONTEND_HOST_PORT`, `DJANGO_HOST_PORT`, `POSTGRES_HOST_PORT`).
- **All commands:** run `make` to list them (tests, lint, migrations, shells, logs).

### Without Docker

- Backend: in `backend/`, run `pip install -r requirements.txt`, set `POSTGRES_HOST=localhost` in `.env`, then `python manage.py runserver`.
- Frontend: in `frontend/`, run `npm install` and `cp .env.example .env`, then `npm run dev` (http://localhost:5173).

## Tests

```bash
make test   # backend tests
make lint   # frontend ESLint
```

## Project structure

```text
backend/
  account/        users, login sessions, the demo data command
  dish/           products and dishes
  meal/           meals, meal templates, AI photo analysis
  training/       trainings, exercises, sets, templates
  DailyMetrics/   daily values, measurement types, analytics
  GoalRecords/    goals and their progress
  ai/             AI provider interface (OpenAI and an offline stub)
  common/         shared services, rate limits, error handling
  fixtures/       system products, exercises and measurement types
frontend/
  src/ui-kit/     the UI kit: design tokens and components
  src/pages/      one folder per feature
  src/api/        API client, one file per resource
  docs/           frontend architecture and UI kit notes
docs/screenshots/ the pictures in this file
```

More detail: [frontend architecture](frontend/docs/architecture.md) and [UI kit](frontend/docs/ui-kit.md).

The screenshots come from the demo account. To take them again after a UI change, run `node frontend/scripts/readme-screenshots.mjs` (with the app running and `make demo` done).

## License

[PolyForm Noncommercial 1.0.0](LICENSE.md): free to read, use and change for noncommercial purposes.
