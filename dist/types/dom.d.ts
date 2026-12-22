import type { Rect } from './place.js';
import type { AttachElement, VirtualElement } from './types.js';
export type Target = Element | VirtualElement;
export declare function resolveElement(value: AttachElement | (() => AttachElement)): Target | null;
export declare function isElement(target: unknown): target is Element;
/** The target's visible rectangle: elements are cropped by the scroll containers around them. */
export declare function visibleRect(target: Target): Rect | null;
export declare function reducedMotion(): boolean;
export declare function make<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K];
export declare function setAttrs(element: Element, attrs: Record<string, string | number | boolean> | undefined): void;
export declare function focusables(root: Element): HTMLElement[];
