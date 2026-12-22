import { reducedMotion } from './dom.ts';
import { blockers, roundedRect } from './holes.ts';
import type { Hole } from './holes.ts';

const SVG = 'http://www.w3.org/2000/svg';
const GLIDE_MS = 260;
let count = 0;

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string>): SVGElementTagNameMap[K] {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
  return element;
}

/**
 * The dimmed layer. An SVG mask draws the rounded openings; a separate invisible
 * path covers everything else and takes the clicks (masks do not affect hit tests).
 */
export class Overlay {
  element: HTMLDivElement;
  private root: SVGSVGElement;
  private openings: SVGPathElement;
  private blocker: SVGPathElement;
  private shown: Hole[] = [];
  private frame = 0;

  constructor(container: HTMLElement, prefix: string) {
    const id = `sx-mask-${++count}-${Math.random().toString(36).slice(2, 7)}`;
    this.element = document.createElement('div');
    this.element.className = `sx-modal-overlay-container ${prefix}sx-modal-overlay-container`;
    this.element.setAttribute('aria-hidden', 'true');
    this.root = svg('svg', { class: 'sx-overlay', width: '100%', height: '100%' });
    const defs = svg('defs', {});
    const mask = svg('mask', { id, maskUnits: 'userSpaceOnUse', x: '0', y: '0', width: '100%', height: '100%' });
    this.openings = svg('path', { class: 'sx-openings', fill: 'black', 'fill-rule': 'nonzero' });
    mask.append(svg('rect', { x: '0', y: '0', width: '100%', height: '100%', fill: 'white' }), this.openings);
    defs.append(mask);
    this.blocker = svg('path', { class: 'sx-blocker', fill: 'transparent' });
    this.root.append(defs, svg('rect', { class: 'sx-dim', x: '0', y: '0', width: '100%', height: '100%', mask: `url(#${id})` }), this.blocker);
    this.element.append(this.root);
    container.append(this.element);
  }

  /**
   * @param holes openings in viewport coordinates
   * @param clickable false lets no click through, not even inside an opening
   * @param glide animate from the previous openings
   */
  update(holes: Hole[], clickable: boolean, glide: boolean): void {
    cancelAnimationFrame(this.frame);
    this.element.hidden = false;
    // A transformed modalContainer moves and scales the layer: map viewport to local.
    const box = this.root.getBoundingClientRect();
    const scale = this.root.clientWidth ? box.width / this.root.clientWidth : 1;
    const local = holes.map((h) => ({
      x: (h.x - box.x) / scale,
      y: (h.y - box.y) / scale,
      width: h.width / scale,
      height: h.height / scale,
      radius: h.radius,
    }));
    const area = { x: 0, y: 0, width: box.width / scale, height: box.height / scale };
    this.blocker.setAttribute(
      'd',
      blockers(area, clickable ? local : [])
        .map((r) => `M${r.x},${r.y}h${r.width}v${r.height}h${-r.width}Z`)
        .join(''),
    );

    const from = this.shown[0];
    const draw = (list: Hole[]): void => {
      this.shown = list;
      this.openings.setAttribute('d', list.map(roundedRect).join(''));
    };
    if (!glide || !from || !local[0] || reducedMotion()) return draw(local);
    const to = local[0];
    const start = performance.now();
    const step = (now: number): void => {
      const t = Math.min(1, Math.max(0, (now - start) / GLIDE_MS));
      const ease = 1 - (1 - t) ** 3;
      const mix = (a: number, b: number): number => a + (b - a) * ease;
      const first = { x: mix(from.x, to.x), y: mix(from.y, to.y), width: mix(from.width, to.width), height: mix(from.height, to.height), radius: to.radius };
      draw(t < 1 ? [first] : local);
      if (t < 1) this.frame = requestAnimationFrame(step);
    };
    step(start);
  }

  hide(): void {
    cancelAnimationFrame(this.frame);
    this.element.hidden = true;
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    this.element.remove();
    this.shown = [];
  }
}
