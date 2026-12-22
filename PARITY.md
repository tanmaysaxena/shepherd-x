# Parity with the documented Shepherd.js features

Compiled from the public documentation at docs.shepherdjs.dev (Tour, Step, TourOptions and StepOptions pages,
the Usage and Styling guides, and the Cookbook). No Shepherd source or stylesheet was read.

Tests: **U** = `pnpm test` (`test/*.test.ts`), **B** = `pnpm test:browser` (check name in `test/browser/`).
"none" means the feature is implemented but no test covers it.

## Covered

| Documented feature | Where | Test |
|---|---|---|
| `addStep` (with index), `addSteps`, `removeStep`, `getById`, `getCurrentStep`, `isActive` | `tour.ts` | B "navigation, getById, addStep at index, removeStep" |
| `start`, `next`, `back`, `show(id or index)`, `complete`, `cancel` | `tour.ts` | B "navigation…", "events fire in the documented order" |
| `tour.hide`, `steps` option, `addStep(stepInstance)` | `tour.ts` | none |
| `on`, `off`, `once` | `events.ts` | U "Evented" |
| Tour events `start`, `active`, `show {step, previous}`, `complete`, `cancel`, `inactive` (plus `hide`) | `tour.ts` | B "events fire in the documented order" |
| Global `activeTour`, `on`, `off` across tours | `index.ts` | B "events fire…" |
| `tourName` and `id` | `tour.ts` | B "the ESM build has the same API" |
| `defaultStepOptions` (replace; `classes` merge) | `step.ts` | B "text, title and buttons in every form" |
| `useModalOverlay`, openings, click blocking, `modalContainer` | `overlay.ts`, `holes.ts` | U "blockers"; B "modal: clicks pass inside…", "…transformed stepsContainer" |
| Opening glide between steps, off for reduced motion | `overlay.ts` | none (the overlay staying up is tested) |
| `exitOnEsc`, `keyboardNavigation` | `tour.ts` | B "Escape cancels", "left and right arrows…", "…can be turned off" |
| `confirmCancel` (boolean or async function), `confirmCancelMessage` | `tour.ts` | B "confirmCancel" |
| `classPrefix`, target classes, `data-sx-step-id` | `step.ts` | B "target classes, data attribute…" |
| `stepsContainer` | `tour.ts` | B "…transformed stepsContainer" |
| `title`, `text` (string, array, element, function) | `render.ts` | B "text, title and buttons in every form" |
| `label`, dialog role and ARIA names | `render.ts` | B "dialog role, names and descriptions" |
| `attachTo` element: selector, element, function | `dom.ts` | B (most checks) |
| `attachTo.on`: 12 placements, `auto`, `auto-start`, `auto-end` | `place.ts` | U "the twelve placements", "auto placement"; B "every placement at nine spots" |
| No `attachTo`, or no `on`: centred | `place.ts` | U "centred steps" |
| `arrow`, `arrow.padding` | `render.ts`, `place.ts` | U "offsets and spots" (the `false` value: none) |
| Buttons: `text`, `label`, `action`, `classes`, `secondary`, `disabled`, `attrs` | `render.ts` | B "text, title and buttons in every form" |
| `cancelIcon` `enabled`, `label`, `attrs` | `render.ts` | B "dialog role…" |
| `advanceOn` | `step.ts` | B "advanceOn moves on after a real click" |
| `beforeShowPromise`, `showOn`, `when` | `tour.ts`, `step.ts` | B "beforeShowPromise, showOn and when" |
| `waitForElement`, `skipMissingElement` | `tour.ts` | B "waitForElement and skipMissingElement" |
| `scrollTo`, `scrollToHandler` | `step.ts` | B "page scroll and scroll containers" |
| `canClickTarget` | `step.ts`, CSS | B "canClickTarget: false blocks the target" |
| `highlightClass`, `extraHighlights` | `step.ts` | B "target classes…" |
| `classes`, `data` | `render.ts`, `step.ts` | B "text, title…" (`data` is only stored) |
| `modalOverlayOpeningPadding`, `…Radius` (per corner) | `step.ts`, `holes.ts` | U "roundedRect"; B "page scroll and scroll containers" |
| `modalOverlayOpeningXOffset`, `…YOffset` | `step.ts` | none |
| `positionOptions` `offset`, `flip` | `place.ts` | U "offsets and spots", "flip and shift" |
| `positionOptions.padding` | `step.ts` | U "offsets and spots" (maths only) |
| Step `show`, `hide`, `destroy`, `updateStepOptions` | `step.ts` | B "updateStepOptions, step.hide…" |
| Step `isOpen`, `getElement`, `getTarget`, `getTour` | `step.ts` | B "target classes…" |
| Step `cancel`, `complete` and their events | `step.ts` | none |
| Step events `before-show`, `show`, `before-hide`, `hide`, `destroy` | `step.ts` | B "events fire in the documented order" |
| Openings clipped by scroll containers | `dom.ts` | B "page scroll and scroll containers" |
| Progress indicator (a Cookbook recipe; built in here) | `render.ts` | B "dialog role…" |
| Styling through CSS custom properties, optional dark theme | `shepherd-x.css` | B "theming" |
| Missing stylesheet warning | `step.ts` | none |

## Not covered

| Documented feature | Why |
|---|---|
| `positionOptions.strategy` | Accepted and ignored: the bubble is always `position: fixed` and tracked every frame. |
| `shepherd.js/motion` (`glideSteps`, `stepProgress`) | Optional add-on. The overlay glides and progress dots are built in; the bubble itself does not glide. |
| Separate `theme.css` file | One stylesheet; dark colours are the classes `sx-theme-dark` and `sx-theme-auto`. |
| Shepherd's class names, CSS variables and `data-shepherd-*` names | Ours use the `sx` prefix, so existing Shepherd stylesheets and selectors do not apply. |
| Framework wrappers (the React recipe and similar) | Out of scope: the library has no dependencies. |
| Disable-scroll recipe | Relies on a third-party package in Shepherd too; use one if you need it. |
| `Tour` / `Step` internals (`cleanup`, `shepherdElementComponent`, `trackedEvents`) | Implementation details, not behaviour. |

## Deliberate differences

- When a side does not fit, the bubble flips, shifts, then docks as a sheet. It never leaves the screen.
- The opening has 6 px padding and an 8 px radius by default.
- A step attached without `on` is centred, but moves aside if centring would cover the target.
- `scrollTo: true` centres the target.
- Arrow keys are ignored while one of the page's own controls has focus.
- Starting a tour cancels a tour that is already running, without asking.
