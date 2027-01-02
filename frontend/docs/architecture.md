# Frontend architecture

How the code is organized and the patterns to follow. For running the app and general rules, see [README.md](README.md). For UI work, see [ui-kit.md](ui-kit.md).

## API client

Code: [`src/api/client.js`](../src/api/client.js)

- **One file per resource.** Each domain has its own file (`meals.js`, `products.js`, …) that imports the shared Axios instance. Never create a second Axios instance.
- **Bearer auth.** The request interceptor reads `window.__accessToken` and sets `Authorization: Bearer <token>` on every request. Never hardcode tokens.
- **Automatic token refresh.** The response interceptor catches a 401, calls `refreshAccessToken()` (`/api/v1/token/refresh/`), then retries the original request. If the refresh fails, it fires the `auth:logout` event.
- **One refresh at a time.** A refresh token works only once (the server blacklists it after use), so two refreshes must never send the same one. In a tab, all callers share one request; across tabs, a browser lock (`navigator.locks`) makes them take turns, so each sends the cookie the previous one received.

### Response shapes

The backend returns either:

- `{ results: [...], count: N }` for paginated lists, or
- a plain array `[...]` for lists without pagination.

Always handle both:

```js
const items = Array.isArray(data) ? data : data?.results || [];
```

### Nested resources

Some domains have several levels:

- **Meals** → meal items (products or dishes) → nutrition
- **Trainings** → exercises → approaches (sets)

Each level has its own API functions (for example `addApproach`, `updateApproach`, `deleteApproach`). Use them; don't build nested updates by hand.

## Authentication

Code: [`src/contexts/AuthContext.jsx`](../src/contexts/AuthContext.jsx)

| Token | Where | Lifetime |
| --- | --- | --- |
| Access token | `window.__accessToken` (memory only) | Lost on page reload |
| Refresh token | HTTP-only cookie `refresh_token`, sent only to `/api/v1/token/` | 1 day, renewed on each refresh |

Page scripts can't read the cookie, so an XSS bug can't steal it. Requests to the token endpoints use `withCredentials: true` so the browser sends and stores it. The cookie is `SameSite=Strict`: the frontend and the API must be on the same site (`localhost:3000` + `localhost:8000`, or `app.example.com` + `api.example.com`). Opening the app at `127.0.0.1` while the API is `localhost` won't keep you logged in.

- **Session restore.** On start, `AuthContext` calls `refreshAccessToken()` and loads `/api/v1/me/` before the app renders.
- **Log out.** Calls `/api/v1/token/logout/`, which blacklists the cookie's token and deletes the cookie, then clears the tab (even if that request fails). Other open tabs notice when their next refresh fails, within 15 minutes.
- **Password change.** The server ends every session (blacklists all refresh tokens) and starts a new one for this tab: a new access token in the response and a new cookie. Other devices are logged out within 15 minutes, when their access token runs out.
- **`auth:logout` event.** The API client fires it when a refresh fails; `AuthContext` listens and clears the session. This keeps the API layer independent from React.

## State

- **Global state is auth only** (plus the toast context). Lists, forms, loading flags and dialog state live in the page with `useState`.
- Add a new context only for state that is really shared across pages.
- No state library. React's built-in tools are enough here.

## User text and XSS

User text is sent and stored exactly as typed. It is made safe when it is shown, not when it is saved:

- React shows `{text}` as plain text, so typed HTML is visible but never runs.
- Never use `dangerouslySetInnerHTML`; the lint check refuses it.
- React does not check link addresses. Before using user text in `href` or `src`, allow only `http:` and `https:` addresses.
- The Content Security Policy in [`index.html`](../index.html) is a second layer. Don't weaken it.

## UI patterns

- **Create and edit in a dialog.** Forms for new and edited items open in a dialog inside the same page, not on a separate route.
- **Messages after an action.** The result of an action ("Template saved.", "Could not delete the meal.") is a toast: `const toast = useToast()` from [`src/contexts/toast.js`](../src/contexts/toast.js), then `toast(text)` or `toast(text, 'danger')`. Success hides after 1.75 s, errors after 3.5 s. For repeated messages about the same thing (saving measurements), pass a key as the third argument: a new message replaces the old one. Errors the user fixes in a form or dialog (a taken name, a duplicate meal) are an `Alert` inside that form, and the dialog stays open: a toast would disappear, and an open dialog covers it.
- **Confirm before deleting.** Every delete asks for confirmation first, with the kit's `ConfirmDialog`. Its message says what else goes with the item (e.g. "and every value you recorded for it").
- **Nutrition chips.** Protein, carbs, fat and calories are always shown with [`NutritionChips`](../src/components/common/NutritionChips.jsx) (built from the kit `Chip`).
- **Pagination and filters.** Long lists (Products, Dishes, Trainings) send their filters with `limit` and `offset` to the API and show the kit's `Pagination`. Changing a filter goes back to page 1. Products and Dishes are also sorted by the API (`ordering`, e.g. `-calories`), because the browser has only one page of the list; both use `NutritionTable`. Short lists (Exercises) load everything and filter in the browser.
- **Scroll position.** A page opened from a link starts at its top; Back and Forward return to the earlier position once the page's data has loaded. [`ScrollManager`](../src/components/common/ScrollManager.jsx) does this for every route, so pages don't handle it themselves.

## Styling

- Tailwind and the UI kit in `src/ui-kit/`. The design tokens live in the kit; see [ui-kit.md](ui-kit.md).
