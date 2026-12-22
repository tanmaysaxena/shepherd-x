import { intersect } from './place.ts';
import type { Rect } from './place.ts';
import type { AttachElement, VirtualElement } from './types.ts';

export type Target = Element | VirtualElement;

export function resolveElement(value: AttachElement | (() => AttachElement)): Target | null {
  const found = typeof value === 'function' ? value() : value;
  if (!found) return null;
  if (typeof found !== 'string') return found;
  try {
    return document.querySelector(found);
  } catch {
    console.warn(`shepherd-x: invalid selector "${found}"`);
    return null;
  }
}

export function isElement(target: unknown): target is Element {
  return typeof Element !== 'undefined' && target instanceof Element;
}

/** The target's visible rectangle: elements are cropped by the scroll containers around them. */
export function visibleRect(target: Target): Rect | null {
  const box = target.getBoundingClientRect();
  let rect: Rect | null = { x: box.x, y: box.y, width: box.width, height: box.height };
  if (!isElement(target)) return rect;
  if (!target.isConnected || target.getClientRects().length === 0) return null;
  let position = getComputedStyle(target).position;
  for (let parent = target.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
    if (position === 'fixed' || parent === document.documentElement) break;
    const style = getComputedStyle(parent);
    // An absolutely positioned box escapes the overflow of non-positioned ancestors.
    const applies = position !== 'absolute' || style.position !== 'static';
    if (applies && (style.overflowX !== 'visible' || style.overflowY !== 'visible')) {
      const clip = parent.getBoundingClientRect();
      rect = intersect(rect!, { x: clip.x, y: clip.y, width: clip.width, height: clip.height });
      if (!rect) return null;
    }
    if (applies) position = style.position;
  }
  return rect;
}

export function reducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function make<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  return element;
}

export function setAttrs(element: Element, attrs: Record<string, string | number | boolean> | undefined): void {
  for (const [name, value] of Object.entries(attrs ?? {})) {
    if (!['type', 'onclick', 'class', 'aria-label'].includes(name.toLowerCase())) element.setAttribute(name, String(value));
  }
}

const FOCUSABLE = 'a[href],area[href],button,input,select,textarea,iframe,summary,[tabindex],[contenteditable]:not([contenteditable="false"])';

export function focusables(root: Element): HTMLElement[] {
  const all = [...(root.matches(FOCUSABLE) ? [root] : []), ...root.querySelectorAll(FOCUSABLE)] as HTMLElement[];
  return all.filter((e) => !e.hasAttribute('disabled') && e.tabIndex >= 0 && e.getClientRects().length > 0);
}
