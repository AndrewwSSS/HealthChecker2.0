# Frontend docs

How we build the HealthChecker frontend. For running the app, see the [root README](../../README.md).

| Document | What it covers |
| --- | --- |
| [architecture.md](architecture.md) | API client, auth tokens, state, sanitizing, UI patterns |
| [ui-kit.md](ui-kit.md) | The UI kit: the "kit first" rule, design tokens, components, Tailwind setup, moving away from MUI |

## Where the frontend is going

The UI moves from MUI to **Tailwind CSS and our own UI kit** in `src/ui-kit/`, with the new "System window" design: dark glass windows with glowing blue frames. The reference mockups are static HTML pages in [`/mockups/solo-leveling/`](../../mockups/solo-leveling/).

## Building UI

1. **Kit first.** Before you build or change a page, everything the design needs must already be in the UI kit. If something is missing, add it to `src/ui-kit/` first, in its own commit, and only then build the page. The full workflow is in [ui-kit.md](ui-kit.md#the-rule-kit-first).
2. **Pages compose, the kit styles.** In pages, Tailwind classes are only for layout (grid, flex, gap, spacing, width, breakpoints). Colors, fonts, borders, shadows and animations come from kit components.
3. **One style per page.** During the move away from MUI, a page uses either MUI or the kit, never both.

### Where does new code go?

| It… | Goes in |
| --- | --- |
| could be reused by any page and knows nothing about meals, goals or the API | `src/ui-kit/` |
| loads data or knows about one feature | that feature's folder in `src/pages/` |
| is part of the app frame (top bar, route guards) | `src/components/`, built from kit components |

## Commits

- UI kit changes get their own commit with the `ui-kit` scope, before the page that uses them: `feat(ui-kit): add ProgressBar`, then `feat(goals): move goals page to UI kit`.
- A kit change that alters existing pages says which pages in the commit message.
