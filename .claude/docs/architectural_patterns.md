# Architectural Patterns

## API Client ([src/api/client.js](../../src/api/client.js))

**Modular resource files** — each domain has its own file (`meals.js`, `products.js`, etc.) that imports the shared axios instance. Never create a second axios instance.

**Automatic token refresh** — the response interceptor catches 401s, calls `/api/v1/token/refresh/`, retries the original request, and dispatches `auth:logout` on failure. Concurrent 401s are queued and replayed after one refresh, preventing thundering-herd issues.

**Bearer auth** — the request interceptor reads `window.__accessToken` and sets `Authorization: Bearer <token>` on every outgoing request. Never hardcode tokens.

## Authentication ([src/contexts/AuthContext.jsx](../../src/contexts/AuthContext.jsx))

**Two-token storage split:**
- `window.__accessToken` — ephemeral, in-memory; lost on page reload
- `localStorage.refreshToken` — persists across sessions; used to restore session on mount

**Session restore on mount** — `AuthContext` checks for a stored refresh token, exchanges it for a new access token, and fetches `/api/v1/users/` to re-populate the `user` state before the app renders.

**`auth:logout` event** — the API interceptor fires this custom event when refresh fails. `AuthContext` listens and clears state. This decouples the API layer from the context.

## State Management

**Global state = auth only.** Everything else (form state, loading flags, dialog open/close, list data) is local `useState` inside the page component. Do not add new contexts unless the state is truly cross-page.

**No external state library** — the project intentionally uses only React built-ins. Keep it that way.

## Input Sanitization ([src/utils/sanitize.js](../../src/utils/sanitize.js))

All user-supplied data must pass through `sanitizeFormData()` before being sent to the API. This applies to forms in every page and in `AuthContext`. `File` objects are passed through unchanged; all strings are run through DOMPurify.

Pattern used in pages:
```
const sanitized = sanitizeFormData(formState);
await api.create(sanitized);
```

## UI Patterns

**Modals for create/edit** — new and edit forms live in MUI `Dialog` components within the same page file, not separate routes.

**ConfirmDialog for destructive actions** — always use [src/components/common/ConfirmDialog.jsx](../../src/components/common/ConfirmDialog.jsx) before any delete call.

**MacroBadges for nutrition** — use [src/components/common/MacroBadges.jsx](../../src/components/common/MacroBadges.jsx) whenever displaying protein/carbs/fat/calories chips.

**Pagination + search** — list pages (Products, Dishes) pass `{ page, search }` params to the API `list()` function. The response is either `{ results, count }` (paginated) or a plain array — handle both.

## API Response Shape

Backend returns either:
- `{ results: [...], count: N }` for paginated list endpoints
- A plain array `[...]` for non-paginated endpoints

Always check for both shapes before accessing `.results`.

## Nested Resources

Several domains have multi-level nesting:
- **Meals** → meal items (products or dishes) → nutrition
- **Trainings** → exercises → approaches (sets)

CRUD operations at each level have dedicated API functions (e.g., `addApproach`, `updateApproach`, `deleteApproach`). Do not build nested mutations by hand — use the provided functions in the relevant `src/api/*.js` file.

## MUI Theme ([src/theme/theme.js](../../src/theme/theme.js))

Primary color = green (`#4CAF50`), secondary = blue (`#0288D1`). Border radius = 10px globally. Use theme tokens (`theme.palette.primary.main`, etc.) rather than hardcoded hex values in component styles.