# UI kit

The UI kit is the set of reusable components and design tokens that every page is built from. It lives in [`src/ui-kit/`](../src/ui-kit/) and is styled with Tailwind CSS.

The kit carries the "System window" design: dark glass windows with glowing blue frames, a light-blue accent, a red one for warnings and a gold one for achievements. The reference mockups are in [`/mockups/solo-leveling/`](../../mockups/solo-leveling/) (open them with any local static server, for example `python3 -m http.server` in that folder).

> **Status:** Tailwind, the design tokens and the first components (for the Login page) are done. See the **Status** column in [Components](#components).

## The rule: kit first

**Before you build or change any UI, everything the design needs must already be in the kit.** Pages only put kit components together; they don't style anything themselves.

Why: one component per visual piece means a design change is made once, every page looks the same, and pages stay short.

### Workflow

1. **Take the design** (a mockup or a screenshot) and list every visual piece on it: windows, buttons, bars, chips, inputs, and so on.
2. **Check the kit.** Compare the list with [`src/ui-kit/index.js`](../src/ui-kit/index.js) and the [component list](#components) below.
3. **Add what's missing to the kit first.** That means a new component, a new variant of an existing one, or a new token. Follow the [component rules](#component-rules) and show it on the [preview page](#preview-page).
4. **Check the kit change:** `npm run lint`, `npm run build`, and the `/ui-kit` preview page in a browser.
5. **Commit the kit change on its own:** `feat(ui-kit): add ProgressBar`.
6. **Build the page** from kit components plus [layout classes](#what-pages-may-use).
7. **Compare the page** with the design, fix the differences, then commit the page: `feat(goals): move goals page to UI kit`.

If you find yourself writing a color, shadow or border class in a page, stop: that piece belongs in the kit.

### Changing an existing component

A kit change shows up on every page that uses the component. Before you change one:

- Find every usage: `grep -rn "<ComponentName" src/pages src/components`.
- Prefer adding a variant over changing what the existing one looks like.
- Say in the commit message which pages change visually.

### What pages may use

| Allowed in pages | Not allowed in pages |
| --- | --- |
| Kit components and their props | Colors: `bg-*`, `text-*` colors, `border-*` colors |
| Layout: `flex`, `grid`, `grid-cols-*`, `col-span-*`, `gap-*`, `items-*`, `justify-*` | Shadows, rings, outlines |
| Spacing and size: `p-*`, `m-*`, `w-*`, `max-w-*`, `min-h-*` | Fonts, font sizes, letter spacing |
| Breakpoints on the above: `md:grid-cols-2` | Borders, rounded corners |
| Showing and hiding: `hidden`, `md:block` | Animations, transitions |
| | Arbitrary values: `p-[13px]`, `bg-[#4fc3ff]` |
| | `style={{ ... }}` for anything but runtime values (e.g. a progress width) |

## Folder structure

```text
src/ui-kit/
  index.js        Public exports. Pages import only from here
  theme.css       Tailwind import, design tokens (@theme), keyframes
  cx.js           Joins class names (a few lines; no library needed)
  Window.jsx      One file per component
  Button.jsx
  ProgressBar.jsx
  ...
  preview/
    UiKitPreview.jsx   The /ui-kit preview page (development only)
```

Keep it flat: one file per component. Give a component its own folder only when it grows sub-parts (for example `Tabs/Tabs.jsx`, `Tabs/Tab.jsx`, `Tabs/index.js`).

Pages import from the kit's index, never from a single file:

```jsx
import { Window, Button, ProgressBar } from '../../ui-kit';
```

## Design tokens

All tokens are defined once, in `src/ui-kit/theme.css`, inside Tailwind's `@theme` block. Each token becomes Tailwind classes automatically (`--color-system` → `bg-system`, `text-system`, `border-system/50`).

Tailwind's default color palette is switched off (`--color-*: initial`), so classes like `bg-blue-500` don't exist. Use only the tokens below. For transparency, use the opacity modifier: `border-system/50`, `bg-glass/80`.

### Colors

| Token | Value | Use for |
| --- | --- | --- |
| `void` | `#050a16` | Page background |
| `glass` | `#0a1a34` | Window background (with opacity, e.g. `bg-glass/80`) |
| `glass-raised` | `#10264a` | Top of the window gradient, inputs on hover |
| `system` | `#4fc3ff` | Frames, glows, links, active states, progress |
| `system-deep` | `#1f7fd6` | Start of progress gradients, primary button |
| `frost` | `#dcefff` | Main text |
| `mist` | `#8fa9cc` | Secondary text, labels, inactive items |
| `danger` | `#ff4060` | Warnings, failed goals, time running out |
| `danger-deep` | `#3c0a18` | Background of danger windows |
| `gold` | `#ffd27a` | Achieved goals, keyboard focus ring |
| `aura` | `#8a6cff` | Page background glow only |

Text contrast on `glass`: `frost` and `mist` both pass WCAG AA (4.5:1). Don't put `system-deep` or `aura` text on dark backgrounds.

### Type

| Token | Font | Use for |
| --- | --- | --- |
| `font-display` | Chakra Petch 500/600/700 | Headings, numbers, buttons, labels, window tags |
| `font-body` | Saira 400/500/600 | Body text, inputs |
| `leading-body` | line height 1.7 | Body text (set by `Screen`) |
| `tracking-display` | -0.03em | Large headings |
| `tracking-tag` | 0.18em | Window tags |

- Capital letters with wide tracking only for window tags (NOTIFICATION, WARNING), as in the design.
- Numbers that change or line up (stats, timers, sets) use `tabular-nums`.
- Fonts are self-hosted (font files in the app bundle, for example from the `@fontsource` packages), not loaded from Google Fonts. This keeps the CSP strict and doesn't send users' IP addresses to a third party.

### Shape, depth and motion

| Token | Value | Use for |
| --- | --- | --- |
| `shadow-glow` | blue edge + soft blue glow + dark drop shadow | Normal windows |
| `shadow-glow-lg` | stronger version of `shadow-glow` | Floating windows: notifications, dialogs |
| `shadow-glow-danger` | the same in red | Warning windows |
| `shadow-bar-system`, `shadow-bar-gold`, `shadow-bar-danger` | small glow under a progress fill | `ProgressBar` |
| `inset-shadow-glow`, `inset-shadow-glow-danger` | soft inner glow | Window tags |
| `text-shadow-glow` | soft blue text glow | Current link in the top bar |
| `ease-spring` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Hover lift, press |
| `ease-out-expo` | `cubic-bezier(0.16, 1, 0.3, 1)` | Windows opening, bars filling |
| `animate-window-open` | 720 ms: a thin line of light widens, then unfolds to full height | Windows appearing |
| `animate-bar-fill` | 1100 ms: bar grows from 0 | Progress bars appearing |

### Utilities

Styles that plain Tailwind classes can't express. They're defined with `@utility` in `theme.css` and used only inside kit components.

| Utility | What it draws | Used by |
| --- | --- | --- |
| `bg-system-grid` | Glows at the top and bottom corner, plus a faint 48 px grid | `PageTitle` | Page heading (h1) with an optional description and actions | `title`, `description`, `actions` | list pages | Done |
| `Screen` |
| `bg-scanlines` | Faint horizontal scanlines (as an overlay) | `Screen` |
| `window-brackets` | Glowing corner brackets, top left and bottom right | `Window` |
| `brackets-<color>` | Color of the brackets, e.g. `brackets-danger` | `Window` |
| `autofill-dark` | Covers the browser's yellow autofill background and keeps the text light | `TextField` |

- **No rounded corners.** System windows are sharp. Only circles use `rounded-full`.
- **Depth levels:** page (`void`) → window (`glass`, `shadow-glow`) → floating window (`shadow-glow-lg`). Inside a window, nested boxes are darker (`bg-void/45`), not lighter.

## Components

Everything the mockups need. Build them as pages need them (kit first); update the **Status** column as you go.

| Component | What it is | Props / variants | Seen in mockup | Status |
| --- | --- | --- | --- | --- |
| `Screen` | Full-height dark page background (grid, glows, scanlines); sets body font and text color | `centered` | every page | Done |
| `Window` | Glass panel with a glowing frame, corner brackets and the opening animation | `variant`: `default`, `float`, `danger`; `tag`; `tagIcon`; `title`; `description`; `headingLevel`; `centered`; `action` (e.g. a "View all" link); `footer` (small grey text under the content) | every page | Done |
| `WindowTag` | Centered label at the top of a window (NOTIFICATION, WARNING, STATUS) | `icon`: `alert`, `none`; `tone`: `system`, `danger` | every page | Done |
| `Button` | Action button, or a link when it gets `to`. `buttonClasses(variant, size)` gives the same look to elements that can't be a `<button>` | `variant`: `primary`, `ghost`, `danger`; `size`: `md`, `sm`; `to` | every page | Done |
| `Chip` | Small framed label, e.g. "420 kcal" | `tone`: `default`, `system`, `gold`, `danger` | status, quests | Done |
| `ProgressBar` | Thin glowing bar with a label row (name left, value right); announced to screen readers | `value` (0–1); `label`; `valueText` (default: percent); `tone`: `system`, `gold`, `danger` | status, quests | Done |
| `StatTile` | Big number with a label; clickable | `value`, `unit`, `label`, `to`, `plain` (no box) | status, goals | Done |
| `List` + `ListRow` | Rows with dividers: text on the left, a value on the right | `List`: `label`; `ListRow`: `title`, `subtitle`, `aside` | status, daily quest | Done |
| `Tile` | Small boxed item inside a window, e.g. one recent training; clickable | `title`, `subtitle`, `to` | status | Done |
| `FieldGroup` | Titled group of fields (Body, Activity, Nutrition) | `legend`; pass the field grid in `className` | status | Done |
| `TextField` | Label + input | `label`; `end` (content inside the right edge); standard input props | status, quests, login | Done |
| `PasswordField` | `TextField` with a Show/Hide button | same as `TextField` | login | Done |
| `TextArea` | Label + multi-line input, looks like `TextField`; optional character counter | `label`, `rows` (default 4), `maxLength` (shows `12 / 500` when `value` is given); standard textarea props | profile | Done |
| `Select` | Label + native select | `label`, `options` (`{value, label}[]`); standard select props | goals | Done |
| `ChoiceList` | Scrollable list where one item is picked, e.g. a search result; real radio buttons | `label`, `options` (`{value, label, description}[]`), `value`, `onChange`, `empty` | meals | Done |
| `FileField` | "Choose file" button (ghost `Button` look) with the chosen file's name | `label`, `file`; standard file input props (`accept`, `onChange`) | meals | Done |
| `Checkbox` | Square check box with a label (same box as `CheckboxList`) | `label`, `description`; standard checkbox props | daily quest, trainings | Done |
| `CheckboxList` | Scrollable list where several items are picked (a visible box with ✓ per row); real check boxes | `label`, `options` (`{value, label, description}[]`), `values`, `onChange`, `empty` | dishes | Done |
| `SegmentedControl` | Row of options, one selected (filters); real radio buttons, so arrow keys work | `label`, `options`, `value`, `onChange` | goals | Done |
| `Tabs` | Tabs with one panel (the page passes the selected tab's content as children); arrow keys, Home and End move between tabs | `label`, `tabs` (`{value, label}[]`), `value`, `onChange` | daily quest, meals | Done |
| `StatusRibbon` | Diagonal corner ribbon on a window | `tone`: `gold` (Achieved), `danger` | goals | Done |
| `Alert` | Message box: errors are announced right away, success messages politely | `tone`: `danger`, `system` | login, goals | Done |
| `ToastStack` | Short pop-up messages under the top bar (✓ success, ! error), slide in and out; announced to screen readers. Pages don't render it: they call `useToast()` (see [architecture.md](architecture.md#ui-patterns)) | `toasts` (`{id, text, tone, leaving}[]`), `onDismiss` | meals | Done |
| `TextLink` | Inline link to a route, always underlined | `to` | login | Done |
| `Dialog` | Modal window for forms, built on native `<dialog>` (focus stays inside; Escape or a click outside the window closes it) | `open`, `onClose`, `title`, `variant`, `actions` | goals | Done |
| `ConfirmDialog` | Asks before a delete | `open`, `title`, `message`, `confirmLabel`, `onConfirm`, `onCancel` | goals | Done |
| `TopBar` | Sticky top bar: brand, links (current one highlighted), actions. Below 1280 px the links move behind a Menu button (Escape closes it) | `brand`, `brandTo`, `links` (`{to, label}[]`), `actions` | every page | Done |
| `Pagination` | Previous / Next with "Page 2 of 5"; hidden when there is one page; the page number is announced when it changes | `page` (from 1), `pageCount`, `onChange`, `label` | products | Done |
| `Fab` | Floating "+" button, bottom right, for a page's main add action | `label` (accessible name), `onClick`, `floating` | list pages | Done |
| `Spinner` | Loading indicator, announced to screen readers | `label` | every page | Done |
| `Text` | Text in one of the design's colors, so pages never set colors | `tone`: `default`, `muted`, `system`, `danger`, `gold`; `size`: `sm`, `base`; `as`: `p`, `span` | every page | Done |

App-level pieces (the top bar, `ProtectedRoute`) stay in `src/components/` and are built from kit components.

## Component rules

**What a kit component is**

- Presentational only: props in, markup out. No API calls, no app contexts, no knowledge of meals, goals or trainings.
- No sanitizing inside the kit. The page sanitizes before it sends data (see [architecture.md](architecture.md#input-sanitizing)).
- Plain JavaScript and JSX, like the rest of the project. Describe the props in a short JSDoc comment above the component.

**Styling**

- Only tokens: no hex codes, no arbitrary values, no default palette.
- Variants are props (`variant="danger"`), mapped to class strings inside the component. Callers never override how it looks.
- `className` is accepted only for outer layout (grid placement, margins, width), and is added last.

**Accessibility**

- The right element for the job: `<button>` for actions, a router `<Link>` for navigation, `<label>` for every input.
- Keyboard focus shows a `gold` outline (`focus-visible`).
- Works with the keyboard alone. Tabs and segmented controls follow the WAI-ARIA patterns (arrow keys, `role`, `aria-selected`).
- `ProgressBar` uses `role="progressbar"` with `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and a label.
- Windows with a tag use it as their accessible name (`aria-labelledby`).

**Motion**

- Wrap every animation in `motion-safe:` so it turns off when the user asks for reduced motion.
- Animation plays when something opens or changes. Nothing loops by itself.

## Preview page

`src/ui-kit/preview/UiKitPreview.jsx` shows every component in every variant, on one page at `/ui-kit`. Add the route only in development:

```jsx
{import.meta.env.DEV && <Route path="/ui-kit" element={<UiKitPreview />} />}
```

When you add a component or a variant, add it to the preview page in the same commit.

## Setup

Already done; this is how it works.

| File | What it does |
| --- | --- |
| [`vite.config.js`](../vite.config.js) | Adds the `@tailwindcss/vite` plugin |
| [`src/ui-kit/theme.css`](../src/ui-kit/theme.css) | Imports Tailwind and defines every [design token](#design-tokens) in `@theme`. Change token values here only |
| [`src/main.jsx`](../src/main.jsx) | Imports the fonts (`@fontsource/chakra-petch` 500/600/700, `@fontsource/saira` 400/500/600) and `theme.css` |
| [`src/App.jsx`](../src/App.jsx) | Wraps the app in `StyledEngineProvider enableCssLayer` and declares the CSS layer order with `GlobalStyles` |

### MUI and Tailwind together

While MUI is still used, the CSS is split into layers, from lowest to highest priority: `theme`, `base` (Tailwind's reset), `mui`, `components`, `utilities`.

- MUI's styles beat Tailwind's reset, so old pages look exactly as before.
- Tailwind utility classes beat MUI.
- The order is declared twice on purpose: in `theme.css`, and by MUI's `GlobalStyles` in `App.jsx`. In development MUI adds its styles before `theme.css` loads; without `GlobalStyles` the `mui` layer would end up lowest and old pages would lose their padding and font weights.
- `src/theme/theme.js` is a dark MUI theme with the kit's colors and fonts, and `CssBaseline enableColorScheme` tells the browser the page is dark (date pickers, scrollbars). Both are a bridge for old pages.
- `theme.css` resets `vertical-align` on MUI icons (`.MuiSvgIcon-root`), because Tailwind's reset changes it and MUI doesn't set it.

### After changing `package.json` or `vite.config.js`

The Docker container mounts only `src/` and `index.html`. After adding a package or changing the Vite config, rebuild the frontend container:

```bash
docker compose up -d --build frontend
```

## Moving away from MUI

Existing pages use MUI. They move to the kit one at a time.

1. **Setup** (done, see above). MUI pages look exactly as before.
2. **Login page first** (done). It has no app shell, so it's the easiest start. It needs `Window`, `WindowTag`, `TextField` and `Button`.
3. **App shell and Dashboard.** The shell is done: `Layout.jsx` is built from `Screen`, `TopBar` and `Fab`. Until each page moves, old MUI pages use a dark MUI theme (`src/theme/theme.js`) with the kit's colors, so they stay readable inside the dark shell. The Dashboard is done too.
4. **The other pages, one at a time** (done: Goals, Profile, Meals, Products, Dishes, Trainings, Exercises, Metrics). Each page follows the [kit first workflow](#workflow). A page uses either MUI or the kit, never both.
5. **Remove MUI** when no file imports `@mui/*` any more: uninstall `@mui/material`, `@mui/icons-material`, `@emotion/react` and `@emotion/styled`, delete `src/theme/`, remove `StyledEngineProvider` and `GlobalStyles` from `App.jsx`, and remove the `mui` layer and the `.MuiSvgIcon-root` fix from `theme.css`, and turn `CssBaseline enableColorScheme` into `scheme-dark` on `html` if it's still needed.

Until step 5 is done, the app mixes the old light look and the new dark look. Do the move on a feature branch and merge it when the main pages are done.
