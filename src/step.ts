import { isElement, reducedMotion, resolveElement, visibleRect } from './dom.ts';
import type { Target } from './dom.ts';
import { Evented } from './events.ts';
import type { Hole } from './holes.ts';
import { intersect, place } from './place.ts';
import type { PlaceInput, Rect } from './place.ts';
import { render } from './render.ts';
import type { StepOptions } from './types.ts';
import type { Tour } from './tour.ts';

const OVERLAY_PADDING = 6;
const OVERLAY_RADIUS = 8;
let count = 0;
let warned = false;

export class Step extends Evented {
  tour: Tour;
  id: string;
  options: StepOptions = {};
  /** The bubble, once shown. null after destroy. */
  el: HTMLElement | null | undefined;
  /** The attachTo element, when it is an element. */
  target: HTMLElement | null | undefined;
  private spot: Target | null = null;
  private highlights: Element[] = [];
  private arrowEl: HTMLElement | null = null;
  private opened = false;
  private whenBound: [string, (...args: any[]) => unknown][] = [];
  private undo: (() => void)[] = [];
  private own: StepOptions;

  constructor(tour: Tour, options: StepOptions = {}) {
    super();
    this.tour = tour;
    this.own = options;
    this.id = options.id ?? `step-${++count}`;
    this.apply(options);
  }

  private apply(options: StepOptions): void {
    const defaults = this.tour.options.defaultStepOptions ?? {};
    const classes = [defaults.classes, options.classes].filter(Boolean).join(' ');
    this.options = { ...defaults, ...options };
    if (classes) this.options.classes = classes;
    if (defaults.positionOptions || options.positionOptions) {
      this.options.positionOptions = { ...defaults.positionOptions, ...options.positionOptions };
    }
    for (const [event, handler] of this.whenBound) this.off(event, handler);
    this.whenBound = Object.entries(this.options.when ?? {}).map(([event, handler]) => [event, handler.bind(this)]);
    for (const [event, handler] of this.whenBound) this.on(event, handler);
  }

  getTour(): Tour {
    return this.tour;
  }

  getElement(): HTMLElement | null | undefined {
    return this.el;
  }

  getTarget(): HTMLElement | null | undefined {
    return this.target;
  }

  isOpen(): boolean {
    return this.opened;
  }

  show(): Promise<void> {
    return this.tour.show(this);
  }

  hide(): void {
    if (!this.opened) return;
    this.trigger('before-hide');
    this.opened = false;
    this.release();
    if (this.el) this.el.hidden = true;
    if (!this.tour.switching) this.tour.modal?.hide();
    this.trigger('hide');
    this.tour.stepHidden(this);
  }

  cancel(): void {
    void this.tour.cancel();
    this.trigger('cancel');
  }

  complete(): void {
    this.tour.complete();
    this.trigger('complete');
  }

  destroy(): void {
    this.hide();
    this.el?.remove();
    this.el = null;
    this.target = null;
    this.trigger('destroy');
  }

  updateStepOptions(options: StepOptions): void {
    this.own = { ...this.own, ...options };
    if (options.id) this.id = options.id;
    this.apply(this.own);
    if (this.opened) {
      this.release();
      this.mount();
    }
  }

  /** Used by the tour: resolves beforeShowPromise, then puts the step on screen. */
  async open(stale: () => boolean): Promise<void> {
    this.trigger('before-show');
    const { beforeShowPromise } = this.options;
    if (beforeShowPromise) {
      try {
        await beforeShowPromise();
      } catch (error) {
        console.error(error);
      }
      if (stale()) return;
    }
    if (this.opened) this.release();
    this.opened = true;
    this.mount();
    this.trigger('show');
  }

  private mount(): void {
    const { options, tour } = this;
    this.spot = resolveElement(options.attachTo?.element);
    this.target = isElement(this.spot) ? (this.spot as HTMLElement) : null;
    this.highlights = (options.extraHighlights ?? []).flatMap((selector) => {
      try {
        return [...document.querySelectorAll(selector)];
      } catch {
        console.warn(`shepherd-x: invalid selector "${selector}"`);
        return [];
      }
    });
    this.mark();

    this.el?.remove();
    const { element, arrow } = render(this);
    this.el = element;
    this.arrowEl = arrow;
    element.setAttribute('aria-modal', String(Boolean(tour.options.useModalOverlay && options.canClickTarget === false)));
    tour.stepsContainer.append(element);
    if (!warned && !getComputedStyle(element).getPropertyValue('--sx-css')) {
      warned = true;
      console.warn('shepherd-x: the stylesheet (shepherd-x.css) is not loaded');
    }

    if (this.target && options.scrollToHandler) options.scrollToHandler(this.target);
    else if (this.target && options.scrollTo) {
      const how: ScrollIntoViewOptions = options.scrollTo === true ? { block: 'center', inline: 'nearest' } : { ...options.scrollTo };
      if (reducedMotion()) how.behavior = 'auto';
      this.target.scrollIntoView(how);
    }

    this.listen();
    this.position(true);
    element.focus({ preventScroll: true });
  }

  private listen(): void {
    const advance = this.options.advanceOn;
    if (!advance) return;
    const handler = (event: Event): void => {
      if (!(event.target instanceof Element) || !event.target.closest(advance.selector)) return;
      // After the page's own handlers for this event.
      setTimeout(() => {
        if (this.opened) this.tour.next();
      });
    };
    document.addEventListener(advance.event, handler, true);
    this.undo.push(() => document.removeEventListener(advance.event, handler, true));
  }

  private classNames(): { element: Element; names: string[] }[] {
    const prefix = this.tour.classPrefix;
    const base = [`${prefix}sx-enabled`, `${prefix}sx-target`];
    if (this.options.canClickTarget === false) base.push('sx-target-click-disabled');
    const extra = this.highlights.map((element) => ({ element, names: base }));
    if (!this.target) return extra;
    const own = [...base, ...(this.options.highlightClass?.split(/\s+/).filter(Boolean) ?? [])];
    return [...extra, { element: this.target, names: own }];
  }

  private mark(): void {
    const attribute = `data-${this.tour.classPrefix}sx-step-id`;
    for (const { element, names } of this.classNames()) {
      // Only remove later what was not there before.
      const added = names.filter((name) => !element.classList.contains(name));
      element.classList.add(...added);
      element.setAttribute(attribute, this.id);
      this.undo.push(() => {
        element.classList.remove(...added);
        element.removeAttribute(attribute);
      });
    }
  }

  private release(): void {
    for (const undo of this.undo.splice(0)) undo();
  }

  /** Elements the step tracks, for resize observation. */
  watched(): Element[] {
    return [this.el, this.target, ...this.highlights].filter(isElement);
  }

  private currentSpot(): Target | null {
    // The page may have replaced the element (a re-render): look it up again.
    if (isElement(this.spot) && !this.spot.isConnected) {
      const next = resolveElement(this.options.attachTo?.element);
      if (next && next !== this.spot) {
        this.release();
        this.spot = next;
        this.target = isElement(next) ? (next as HTMLElement) : null;
        this.mark();
        this.listen();
      }
    }
    return this.spot;
  }

  /** A string that changes whenever the step has to be laid out again. */
  signature(viewport: Rect): string {
    const spot = this.currentSpot();
    const rects = [viewport, spot && visibleRect(spot), ...this.highlights.map(visibleRect)];
    const key = rects.map((r) => (r ? [r.x, r.y, r.width, r.height].map(Math.round).join(',') : '-'));
    return `${key.join(';')};${this.el?.offsetWidth},${this.el?.offsetHeight},${this.el?.querySelector('.sx-text')?.scrollHeight}`;
  }

  /** Lays out the overlay openings, the bubble and its arrow. */
  position(glide = false): void {
    const el = this.el;
    if (!el || !this.opened) return;
    const { options, tour } = this;
    const spot = this.currentSpot();
    const seen = spot ? visibleRect(spot) : null;
    const viewport = tour.viewportRect();
    const target = seen && intersect(seen, viewport) ? seen : null;
    const padding = options.modalOverlayOpeningPadding ?? OVERLAY_PADDING;
    const modal = tour.modal;

    if (modal) {
      const radius = options.modalOverlayOpeningRadius ?? OVERLAY_RADIUS;
      const rects = [target, ...this.highlights.map(visibleRect)].filter((r): r is Rect => r !== null);
      const holes: Hole[] = rects.map((r) => ({
        x: r.x - padding + (options.modalOverlayOpeningXOffset ?? 0),
        y: r.y - padding + (options.modalOverlayOpeningYOffset ?? 0),
        width: r.width + 2 * padding,
        height: r.height + 2 * padding,
        radius,
      }));
      modal.update(holes, options.canClickTarget !== false, glide);
    }

    const settings = options.positionOptions ?? {};
    const gap = typeof settings.offset === 'number' ? { mainAxis: settings.offset } : (settings.offset ?? {});
    const margin = settings.padding ?? 8;
    const scrolled = el.querySelector('.sx-text')?.scrollTop ?? 0;

    el.classList.remove('sx-sheet');
    Object.assign(el.style, { left: '0px', top: '0px', width: '', height: '', maxHeight: '', maxWidth: '' });
    // Where (0, 0) really is: not the viewport corner inside a transformed stepsContainer.
    const origin = el.getBoundingClientRect();
    const ratio = el.offsetWidth ? origin.width / el.offsetWidth : 1;
    const scale = Math.abs(ratio - 1) < 0.01 ? 1 : ratio;
    el.style.maxWidth = `${Math.max(0, viewport.width - 2 * margin) / scale}px`;

    const input: PlaceInput = {
      viewport,
      target,
      size: { width: el.offsetWidth * scale, height: el.offsetHeight * scale },
      placement: options.attachTo?.on ?? null,
      offset: (this.arrowEl ? 12 : 8) + (modal ? padding : 0) + (gap.mainAxis ?? 0),
      crossOffset: gap.crossAxis ?? 0,
      padding: margin,
      flip: settings.flip ?? true,
    };
    const arrowPadding = typeof options.arrow === 'object' ? options.arrow.padding : undefined;
    if (arrowPadding !== undefined) input.arrowPadding = Math.max(16, arrowPadding);

    let result = place(input);
    if (result.mode === 'sheet') {
      el.classList.add('sx-sheet');
      el.style.width = el.style.maxWidth = `${result.width / scale}px`;
      result = place({ ...input, sheetHeight: el.offsetHeight * scale });
      el.style.width = el.style.maxWidth = `${result.width / scale}px`;
      el.style.height = `${result.height / scale}px`;
    }
    el.style.maxHeight = `${result.maxHeight / scale}px`;
    el.style.left = `${(result.x - origin.x) / scale}px`;
    el.style.top = `${(result.y - origin.y) / scale}px`;
    el.dataset.sxMode = result.mode;
    el.dataset.sxSide = result.side ?? result.edge ?? '';

    const text = el.querySelector<HTMLElement>('.sx-text');
    if (text) {
      text.scrollTop = scrolled;
      // Keyboard users must be able to scroll it.
      if (text.scrollHeight > text.clientHeight + 1) text.tabIndex = 0;
      else text.removeAttribute('tabindex');
    }

    const arrow = this.arrowEl;
    if (arrow) {
      arrow.hidden = !result.arrow;
      if (result.arrow) {
        const { side, offset } = result.arrow;
        arrow.dataset.sxSide = side;
        const across = side === 'top' || side === 'bottom';
        arrow.style.left = across ? `${offset / scale}px` : '';
        arrow.style.top = across ? '' : `${offset / scale}px`;
      }
    }
  }
}
