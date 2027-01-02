# HealthChecker

[![CI](https://github.com/AndrewwSSS/HealthChecker2.0/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/AndrewwSSS/HealthChecker2.0/actions/workflows/ci.yml?query=branch%3Adevelop)

A health tracker for meals, workouts, body measurements and goals. I designed and built it end to end: the database, the REST API, the React interface, the AI features and the Docker setup.

**Django · Django REST Framework · PostgreSQL · React · Tailwind CSS · OpenAI API · Docker**

https://github.com/user-attachments/assets/52a71cac-a849-44ba-aa2b-67364d5a6c77

## Features

- AI nutrition estimates from a photo of a meal or from a recipe
- Meals built from products and your own dishes, with daily calories and macros
- Workouts with exercises, sets and reusable templates
- Daily weight, steps, water and body measurements, with charts
- Goals: reach a number, get down to one, or stay under a daily limit
- Works on phones as well as on desktop

| | |
| --- | --- |
| ![Goals](docs/screenshots/goals.png) | ![Metrics](docs/screenshots/metrics.png) |
| ![Meals](docs/screenshots/meals.png) | ![Trainings](docs/screenshots/trainings.png) |

<p align="center"><img src="docs/screenshots/dashboard-mobile.png" width="280" alt="Dashboard on a phone"></p>

## Built to be used, not just shown

- **Secure accounts.** Logging out really ends the session on the server, and changing the password logs out every other device.
- **AI costs stay under control.** Each user has a limit on AI requests.
- **Reliable.** About 500 automated tests check the business rules, the API and the riskiest parts of the interface.
- **One consistent design.** Every page is built from the same small component library.

<details>
<summary>Technical details</summary>

- Access token in memory only; refresh token in an HTTP-only, `SameSite=Strict` cookie that rotates on every use and is blacklisted afterwards. Browser tabs coordinate refreshes with the Web Locks API.
- Business logic in services (writes) and selectors (reads); API views stay thin.
- Database unique constraints back up the service checks, and a central DRF error handler turns a race on them into a normal 400.
- Per-user rate limit on AI endpoints, per-IP limit on sign-up, with readable messages.
- AI behind a provider interface (OpenAI or an offline stub); tests can never call the paid API.
- User text shown only as plain text, a strict Content Security Policy and upload size limits on the frontend side; the charts page is lazy-loaded.

</details>

## Running it

You need Docker and `make`.

```bash
make env       # creates .env, fill in the values
make rebuild   # builds and starts everything
make demo      # optional: a demo account with a month of data
```

Then open http://localhost:3000 and log in as `demo` / `Demo-pass-2026`.

For the AI features, put an `OPENAI_API_KEY` in `.env`, or set `AI_PROVIDER=stub` to get sample answers without a key. `make test` runs the backend tests, and `make test-frontend` the frontend ones.

To find photo files that nothing uses any more, run `docker compose exec django python manage.py delete_orphan_photos`. It only lists them; add `--delete` to delete them.

## License

[PolyForm Noncommercial 1.0.0](LICENSE.md)
