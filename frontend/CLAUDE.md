# HealthChecker 2.0 — Frontend

## Project Overview
React SPA for health and fitness tracking. Users log meals, workouts, daily metrics, goals, and recipes. Communicates with a Django REST Framework backend at `http://localhost:8000`.

## Tech Stack
| Layer | Technology |
|---|---|
| UI Framework | React 19 |
| Component Library | MUI (Material-UI) v7 |
| Routing | React Router v7 |
| HTTP Client | Axios with interceptors |
| Charts | Recharts |
| Build Tool | Vite |
| Security | DOMPurify |

## Key Directories
| Path | Purpose |
|---|---|
| [src/api/](src/api/) | One file per backend resource; all share the axios instance in [src/api/client.js](src/api/client.js) |
| [src/components/common/](src/components/common/) | Shared UI pieces: `ConfirmDialog`, `MacroBadges`, `ProtectedRoute` |
| [src/components/Layout/](src/components/Layout/) | App shell: sidebar nav + app bar |
| [src/contexts/](src/contexts/) | Global auth state only (`AuthContext.jsx`) |
| [src/pages/](src/pages/) | One folder per feature (Meals, Products, Dishes, Trainings, Metrics, Goals, Profile, Auth, Dashboard) |
| [src/theme/](src/theme/) | MUI theme config (colors, typography, component overrides) |
| [src/utils/sanitize.js](src/utils/sanitize.js) | DOMPurify wrappers — call before every API write |

## Environment
Copy `.env.example` → `.env` and set:
```
VITE_API_URL=http://localhost:8000
```

## Commands
```bash
npm run dev        # Vite dev server
npm run build      # Production build
npm run preview    # Preview production build
npm run lint       # ESLint
```

## Routing ([src/App.jsx](src/App.jsx))
- Public: `/login`, `/register`
- Protected (require auth): `/` (Dashboard), `/meals`, `/products`, `/dishes`, `/trainings`, `/metrics`, `/goals`, `/profile`
- Catch-all redirects to `/`

## Security Requirements ([.requirements](.requirements))
- **Sanitize all user inputs** before API calls using `sanitizeFormData()` from [src/utils/sanitize.js](src/utils/sanitize.js) — no exceptions
- CSP is configured in [index.html](index.html) — do not weaken it
- Access token lives in `window.__accessToken` (memory only); refresh token in `localStorage`

## Additional Documentation
- [.claude/docs/architectural_patterns.md](.claude/docs/architectural_patterns.md) — API client design, auth token flow, state management conventions, UI patterns
