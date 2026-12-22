# shepherd-x

Guided tours for the web with a Shepherd-style API, **zero runtime dependencies**, MIT licensed, and a bubble
that stays on screen on any device.

shepherd-x is an independent project. It is **not affiliated with, endorsed by or derived from the source code of
[Shepherd.js](https://shepherdjs.dev)**. It was written from scratch to behave like the features in Shepherd's
public documentation. See [PARITY.md](PARITY.md) for what matches and what does not.

- Bubble always inside the visible screen: flips, shifts, then docks as a bottom or side sheet
- Follows resizes, rotation, pinch zoom, scrolling and moving targets; honours safe-area insets
- Modal overlay with rounded openings; virtual targets (a spot on a canvas)
- Keyboard, focus trap, ARIA dialog, focus restore, reduced motion, 44 px touch targets
- TypeScript types; ESM and `<script>` builds

## Quick start

### ESM

```js
import { Tour } from 'shepherd-x';
import 'shepherd-x/css';

const tour = new Tour({
  useModalOverlay: true,
  defaultStepOptions: {
    cancelIcon: { enabled: true },
    scrollTo: true,
    buttons: [
      { text: 'Back', action: 'back', secondary: true },
      { text: 'Next', action: 'next' },
    ],
  },
});

tour.addSteps([
  { id: 'save', title: 'Save', text: 'Keep your work here.', attachTo: { element: '#save', on: 'bottom' } },
  { id: 'done', title: 'That is all', text: 'Enjoy.', buttons: [{ text: 'Finish', action: 'complete' }] },
]);

tour.start();
```

### Script tag

Copy `dist/shepherd-x.iife.js` and `dist/shepherd-x.css` to your site.

```html
<link rel="stylesheet" href="shepherd-x.css" />
<script src="shepherd-x.iife.js"></script>
<script>
  const tour = new ShepherdX.Tour({ useModalOverlay: true });
  tour.addStep({ text: 'Hello', buttons: [{ text: 'OK', action: 'complete' }] });
  tour.start();
</script>
```

### Install from a git tag

`dist/` is committed, so nothing is built on install. Replace `<owner>` with the repository's owner.

```sh
pnpm add github:<owner>/shepherd-x#v1.0.0
```

### From source

A Vite project can import the TypeScript directly. Its `tsconfig.json` needs `allowImportingTsExtensions`.

```ts
import { Tour } from 'shepherd-x/source';
import 'shepherd-x/source.css';
```

## API

### `new Tour(options)`

| Option | Default | Meaning |
|---|---|---|
| `defaultStepOptions` | `{}` | Applied to every step. `classes` and `positionOptions` merge; everything else is replaced. |
| `steps` | | Steps to add at once. |
| `useModalOverlay` | `false` | Dim the page and cut an opening round the target. |
| `exitOnEsc` | `true` | Escape cancels. |
| `keyboardNavigation` | `true` | Left and right arrows move, while focus is in the bubble or on the page body. |
| `confirmCancel` | `false` | `true` for `window.confirm`, or a (possibly async) function returning a boolean. |
| `confirmCancelMessage` | | Text of that confirm. |
| `classPrefix` | | Prefixes target classes and data attributes. |
| `stepsContainer`, `modalContainer` | `document.body` | Where the bubble and overlay are added. |
| `tourName`, `id` | | Make up `tour.id` as `tourName--id`. |
| `progress` | `false` | Progress dots on every step. |

Methods: `addStep(options, index?)`, `addSteps(list)`, `removeStep(id)`, `getById(id)`, `getCurrentStep()`,
`start()`, `next()`, `back()`, `show(idOrIndex)`, `cancel()`, `complete()`, `hide()`, `isActive()`,
`on(event, fn, ctx?)`, `off(event, fn?)`, `once(event, fn, ctx?)`.

Tour events: `start`, `active`, `show` (`{ step, previous }`), `hide` (`{ step }`), `cancel`, `complete`
(`{ index }`), `inactive`. Each payload carries `tour`. The default export also has `activeTour`, `on`, `off`
and `once` for events of any tour.

### Step options

| Option | Meaning |
|---|---|
| `id`, `title`, `label` | `label` names the dialog when there is no title. |
| `text` | String, array of strings, `HTMLElement`, or a function returning one. |
| `attachTo` | `{ element, on }`. `element`: selector, element, function, or `{ getBoundingClientRect() }`. `on`: `top`, `bottom`, `left`, `right`, each optionally `-start` or `-end`, or `auto`, `auto-start`, `auto-end`. |
| `buttons` | `{ text, action, classes, secondary, disabled, label, attrs }`. `action`: `'next'`, `'back'`, `'cancel'`, `'complete'`, or a function called with the tour as `this`. |
| `cancelIcon` | `{ enabled, label, attrs }` |
| `arrow` | `false`, or `{ padding }` |
| `advanceOn` | `{ selector, event }` |
| `beforeShowPromise`, `showOn`, `waitForElement`, `skipMissingElement` | Timing and conditions. |
| `when` | `{ show() {}, hide() {} }`, called with the step as `this`. |
| `scrollTo`, `scrollToHandler` | Bring the target into view. |
| `canClickTarget` | `false` blocks the target. Default `true`. |
| `classes`, `highlightClass`, `data` | |
| `modalOverlayOpeningPadding` (6), `modalOverlayOpeningRadius` (8), `modalOverlayOpeningXOffset`, `modalOverlayOpeningYOffset` | The opening. |
| `extraHighlights` | Selectors also cut out of the overlay. |
| `positionOptions` | `{ offset, padding, flip }` |
| `progress` | Progress dots. |

Step methods: `show()`, `hide()`, `destroy()`, `cancel()`, `complete()`, `isOpen()`, `getElement()`,
`getTarget()`, `getTour()`, `updateStepOptions(options)`, `on`, `off`, `once`. Step events: `before-show`,
`show`, `before-hide`, `hide`, `cancel`, `complete`, `destroy`.

`title`, `text` and button `text` are inserted as **HTML**. Escape anything you did not write yourself.

### `place(input)`

The placement maths is exported as a pure function, with no DOM access.

## Theming

Set custom properties on `:root`, or on a class you pass as `classes`.

```css
:root {
  --sx-accent: #0d9488;
  --sx-radius: 6px;
  --sx-width: 400px;
}
```

| Property | Use |
|---|---|
| `--sx-bg`, `--sx-fg`, `--sx-muted`, `--sx-border`, `--sx-header-bg` | Bubble colours |
| `--sx-accent`, `--sx-accent-fg`, `--sx-secondary-bg`, `--sx-secondary-fg` | Buttons and dots |
| `--sx-radius`, `--sx-button-radius`, `--sx-shadow`, `--sx-width` | Shape |
| `--sx-font`, `--sx-font-size`, `--sx-title-size` | Type |
| `--sx-overlay-color`, `--sx-overlay-opacity`, `--sx-z` | Overlay and stacking |
| `--sx-min-text`, `--sx-min-tap` | Raise the floors. Text is never under 12 px by default; touch targets never under 44 px. |
| `--sx-safe-top`, `-right`, `-bottom`, `-left` | Override the safe-area insets |

Classes: `sx-theme-dark` (dark colours), `sx-theme-auto` (dark when the system is). For real safe-area insets
on notched phones, the page needs `viewport-fit=cover`.

## Develop

```sh
pnpm install
pnpm typecheck
pnpm test                       # placement maths, overlay geometry, events
pnpm build                      # writes dist/ (commit it)
pnpm test:browser               # headless Chrome; CHROME and SX_SCRATCH are optional
```

Open `examples/index.html` after a build.

## Licence

MIT. See [LICENSE](LICENSE).
