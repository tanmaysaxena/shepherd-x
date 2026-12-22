import { focusables, make, resolveElement } from './dom.ts';
import { Evented, globalEvents } from './events.ts';
import { Overlay } from './overlay.ts';
import { intersect } from './place.ts';
import type { Rect } from './place.ts';
import { Step } from './step.ts';
import type { StepOptions, TourOptions } from './types.ts';

/** The tour that is running, or null. */
export let activeTour: Tour | null = null;

export class Tour extends Evented {
  options: TourOptions;
  steps: Step[] = [];
  id: string;
  /** Empty, or the classPrefix option followed by "-". */
  classPrefix: string;
  currentStep: Step | undefined;
  focusedElBeforeOpen: HTMLElement | null = null;
  /** The overlay, while a tour with useModalOverlay runs. */
  modal: Overlay | null = null;
  private active = false;
  private sequence = 0;
  private confirming = false;
  /** True while one step replaces another: the overlay stays up. */
  switching = false;
  private probe: HTMLElement | null = null;
  private teardown: (() => void)[] = [];
  private stopWaiting: (() => void) | null = null;

  constructor(options: TourOptions = {}) {
    super();
    this.options = { exitOnEsc: true, keyboardNavigation: true, ...options };
    this.classPrefix = options.classPrefix ? `${options.classPrefix}-` : '';
    this.id = `${options.tourName ?? 'tour'}--${options.id ?? Math.random().toString(36).slice(2, 10)}`;
    if (options.steps) this.addSteps(options.steps);
  }

  get stepsContainer(): HTMLElement {
    return this.options.stepsContainer ?? document.body;
  }

  addStep(options: StepOptions | Step, index?: number): Step {
    let step: Step;
    if (options instanceof Step) {
      step = options;
      step.tour = this;
    } else step = new Step(this, options);
    if (index === undefined) this.steps.push(step);
    else this.steps.splice(index, 0, step);
    return step;
  }

  addSteps(steps: readonly (StepOptions | Step)[] = []): this {
    for (const step of steps) this.addStep(step);
    return this;
  }

  removeStep(id: string): void {
    const step = this.getById(id);
    if (!step) return;
    const current = this.currentStep === step;
    step.destroy();
    this.steps.splice(this.steps.indexOf(step), 1);
    if (!current) return;
    this.currentStep = undefined;
    if (!this.active) return;
    if (this.steps.length) void this.show(0);
    else this.end('cancel');
  }

  getById(id: string): Step | undefined {
    return this.steps.find((step) => step.id === id);
  }

  getCurrentStep(): Step | undefined {
    return this.currentStep;
  }

  isActive(): boolean {
    return this.active;
  }

  start(): Promise<void> {
    if (activeTour && activeTour !== this) activeTour.end('cancel');
    this.activate(true);
    return this.show(0);
  }

  next(): Promise<void> {
    if (!this.active) return Promise.resolve();
    const index = this.currentStep ? this.steps.indexOf(this.currentStep) : -1;
    if (index >= this.steps.length - 1) {
      this.complete();
      return Promise.resolve();
    }
    return this.show(index + 1);
  }

  back(): Promise<void> {
    const index = this.currentStep ? this.steps.indexOf(this.currentStep) : -1;
    return this.active && index > 0 ? this.show(index - 1, false) : Promise.resolve();
  }

  async show(key: string | number | Step = 0, forward = true): Promise<void> {
    const index =
      typeof key === 'number' ? key : key instanceof Step ? this.steps.indexOf(key) : this.steps.findIndex((s) => s.id === key);
    if (index < 0 || index >= this.steps.length) return;
    this.activate(false);
    this.stopWaiting?.();
    const token = ++this.sequence;
    const stale = (): boolean => token !== this.sequence;
    const previous = this.currentStep;
    let missing = false;

    for (let i = index; i >= 0 && i < this.steps.length; i += forward ? 1 : -1) {
      const step = this.steps[i]!;
      if (step.options.showOn && !step.options.showOn()) continue;
      const wanted = step.options.attachTo?.element;
      if (wanted && step.options.waitForElement && !resolveElement(wanted)) {
        previous?.hide();
        await this.waitFor(step);
        if (stale()) return;
      }
      if (wanted && step.options.skipMissingElement && !resolveElement(wanted)) {
        missing = true;
        continue;
      }
      this.switching = true;
      previous?.hide();
      this.switching = false;
      if (stale()) return;
      this.currentStep = step;
      await step.open(stale);
      if (stale() || !step.isOpen()) return;
      this.track(step);
      this.emit('show', { step, previous });
      return;
    }
    // Every remaining step was skipped.
    if (forward) this.complete();
    else if (missing) this.end('cancel');
  }

  async cancel(): Promise<void> {
    if (!this.active || this.confirming) return;
    const { confirmCancel, confirmCancelMessage } = this.options;
    if (confirmCancel) {
      this.confirming = true;
      try {
        let answer =
          typeof confirmCancel === 'function'
            ? confirmCancel()
            : window.confirm(confirmCancelMessage ?? 'Are you sure you want to stop the tour?');
        if (typeof answer !== 'boolean') answer = await answer;
        if (!answer) return;
      } finally {
        this.confirming = false;
      }
    }
    this.end('cancel');
  }

  complete(): void {
    this.end('complete');
  }

  hide(): void {
    this.currentStep?.hide();
  }

  /** Creates the overlay. start() does this when useModalOverlay is set. */
  setupModal(): void {
    this.modal ??= new Overlay(this.options.modalContainer ?? document.body, this.classPrefix);
    this.modal.hide();
  }

  /** Called by a step that has just been hidden. */
  stepHidden(step: Step): void {
    this.untrack();
    this.emit('hide', { step });
  }

  /** The part of the page that is visible and clear of safe-area insets. */
  viewportRect(): Rect {
    const visual = window.visualViewport;
    const seen: Rect = visual
      ? { x: visual.offsetLeft, y: visual.offsetTop, width: visual.width, height: visual.height }
      : { x: 0, y: 0, width: document.documentElement.clientWidth, height: window.innerHeight };
    if (!this.probe) return seen;
    const style = getComputedStyle(this.probe);
    const [top, right, bottom, left] = [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map(
      (v) => parseFloat(v) || 0,
    ) as [number, number, number, number];
    const safe = { x: left, y: top, width: window.innerWidth - left - right, height: window.innerHeight - top - bottom };
    return intersect(seen, safe) ?? seen;
  }

  private emit(event: string, payload: Record<string, unknown> = {}): void {
    this.trigger(event, { ...payload, tour: this });
    globalEvents.trigger(event, { ...payload, tour: this });
  }

  private activate(starting: boolean): void {
    const fresh = !this.active;
    if (fresh) {
      this.active = true;
      activeTour = this;
      this.focusedElBeforeOpen = document.activeElement as HTMLElement | null;
      this.probe = make('div', 'sx-safe-probe');
      document.body.append(this.probe);
      if (this.options.useModalOverlay) this.setupModal();
      const onKey = (event: KeyboardEvent): void => this.onKey(event);
      document.addEventListener('keydown', onKey);
      this.teardown.push(() => document.removeEventListener('keydown', onKey));
    }
    if (starting) this.emit('start');
    if (fresh) this.emit('active');
  }

  private end(reason: 'complete' | 'cancel'): void {
    if (!this.active) return;
    const index = this.currentStep ? this.steps.indexOf(this.currentStep) : -1;
    this.sequence++;
    this.active = false;
    this.stopWaiting?.();
    this.currentStep?.hide();
    for (const step of this.steps) step.destroy();
    this.untrack();
    for (const undo of this.teardown.splice(0)) undo();
    this.modal?.destroy();
    this.modal = null;
    this.probe?.remove();
    this.probe = null;
    this.currentStep = undefined;
    if (activeTour === this) activeTour = null;
    const before = this.focusedElBeforeOpen;
    this.focusedElBeforeOpen = null;
    if (before?.isConnected) before.focus?.({ preventScroll: true });
    this.emit(reason, { index });
    this.emit('inactive');
  }

  private waitFor(step: Step): Promise<void> {
    return new Promise((resolve) => {
      const done = (): void => {
        observer.disconnect();
        clearInterval(poll);
        clearTimeout(limit);
        this.stopWaiting = null;
        resolve();
      };
      const check = (): void => {
        if (resolveElement(step.options.attachTo?.element)) done();
      };
      const observer = new MutationObserver(check);
      observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true });
      // For elements a MutationObserver cannot see, such as inside shadow roots.
      const poll = setInterval(check, 100);
      const limit = setTimeout(done, step.options.waitForElement);
      this.stopWaiting = done;
    });
  }

  private untracking: (() => void) | null = null;

  private untrack(): void {
    this.untracking?.();
    this.untracking = null;
  }

  /** Keeps the open step in place while the page moves under it. */
  private track(step: Step): void {
    this.untrack();
    let last = step.signature(this.viewportRect());
    let frame = 0;
    const check = (): void => {
      if (!step.isOpen()) return;
      const now = step.signature(this.viewportRect());
      if (now === last) return;
      step.position();
      last = step.signature(this.viewportRect());
    };
    const tick = (): void => {
      check();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // A rotation can leave every number above unchanged for a frame: lay out again regardless.
    const force = (): void => {
      last = '';
    };
    const windowEvents = ['resize', 'orientationchange'];
    for (const name of windowEvents) window.addEventListener(name, force);
    window.addEventListener('scroll', check, { capture: true, passive: true });
    window.visualViewport?.addEventListener('resize', force);
    window.visualViewport?.addEventListener('scroll', check);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(check);
    for (const element of step.watched()) observer?.observe(element);
    this.untracking = () => {
      cancelAnimationFrame(frame);
      for (const name of windowEvents) window.removeEventListener(name, force);
      window.removeEventListener('scroll', check, { capture: true });
      window.visualViewport?.removeEventListener('resize', force);
      window.visualViewport?.removeEventListener('scroll', check);
      observer?.disconnect();
    };
  }

  private onKey(event: KeyboardEvent): void {
    if (event.defaultPrevented) return;
    // Also while a step is still waiting to appear, so nobody is stuck behind the overlay.
    if (event.key === 'Escape') {
      if (!this.options.exitOnEsc) return;
      event.preventDefault();
      void this.cancel();
      return;
    }
    const step = this.currentStep;
    if (!step?.isOpen() || !step.el) return;
    if (event.key === 'Tab') return this.trapFocus(event, step);
    if (!this.options.keyboardNavigation || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const from = event.target as HTMLElement | null;
    // Arrows belong to the page while one of its own controls has focus.
    const ours = from === document.body || from === document.documentElement || (from !== null && step.el.contains(from));
    if (!ours || from.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"])')) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      void this.next();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      void this.back();
    }
  }

  private trapFocus(event: KeyboardEvent, step: Step): void {
    const own = focusables(step.el!);
    const target = step.getTarget();
    const list = target && step.options.canClickTarget !== false ? [...own, ...focusables(target)] : own;
    const current = document.activeElement as HTMLElement | null;
    const inside = current === step.el || (current !== null && list.includes(current));
    // Without the overlay the rest of the page stays usable.
    if (!this.modal && !inside) return;
    event.preventDefault();
    if (!list.length) return step.el!.focus();
    const at = current ? list.indexOf(current) : -1;
    const next = event.shiftKey ? (at <= 0 ? list.length - 1 : at - 1) : (at + 1) % list.length;
    list[next]!.focus();
  }
}
