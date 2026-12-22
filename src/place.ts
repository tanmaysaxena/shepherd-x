/**
 * Placement maths. Pure: no DOM, no globals. All numbers are CSS pixels in one
 * coordinate space (the layout viewport when used by the library).
 */

export type Side = 'top' | 'bottom' | 'left' | 'right';
export type Alignment = 'start' | 'end';
export type Placement = Side | `${Side}-${Alignment}` | 'auto' | `auto-${Alignment}`;

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface PlaceInput {
  /** The visible area, already reduced by any safe-area insets. */
  viewport: Rect;
  /** The target, or null when the step is not attached to anything. */
  target: Rect | null;
  /** The bubble's natural size. */
  size: Size;
  /** Preferred placement. null or undefined centres the bubble. */
  placement?: Placement | null;
  /** Gap between the target and the bubble. */
  offset?: number;
  /** Shift along the target's edge. */
  crossOffset?: number;
  /** Gap kept between the bubble and the viewport edges. */
  padding?: number;
  /** false keeps the preferred side even when it does not fit. */
  flip?: boolean;
  /** Smallest distance between the arrow's centre and the bubble's corner. */
  arrowPadding?: number;
  /** The bubble's natural height at the sheet width, once known. */
  sheetHeight?: number;
}

export interface PlaceResult {
  mode: 'anchored' | 'center' | 'sheet';
  /** The side of the target the bubble is on (anchored only). */
  side: Side | null;
  /** The viewport edge a sheet is docked to (sheet only). */
  edge: Side | null;
  x: number;
  y: number;
  width: number;
  /** The height the bubble takes. It scrolls inside when its content is taller. */
  height: number;
  /** The most height the bubble may take in this mode. */
  maxHeight: number;
  /** Where the arrow sits: the bubble edge facing the target and the distance along it. */
  arrow: { side: Side; offset: number } | null;
}

const OPPOSITE: Record<Side, Side> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
const AUTO_ORDER: readonly Side[] = ['bottom', 'top', 'right', 'left'];

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), Math.max(min, max));
const right = (r: Rect): number => r.x + r.width;
const bottom = (r: Rect): number => r.y + r.height;

export function inset(rect: Rect, by: number): Rect {
  const dx = Math.min(by, rect.width / 2);
  const dy = Math.min(by, rect.height / 2);
  return { x: rect.x + dx, y: rect.y + dy, width: rect.width - 2 * dx, height: rect.height - 2 * dy };
}

/** The overlapping part of two rectangles, or null. A zero-size spot inside counts. */
export function intersect(a: Rect, b: Rect): Rect | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const width = Math.min(right(a), right(b)) - x;
  const height = Math.min(bottom(a), bottom(b)) - y;
  return width < 0 || height < 0 ? null : { x, y, width, height };
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < right(b) && right(a) > b.x && a.y < bottom(b) && bottom(a) > b.y;
}

/** Free room on each side of the anchor, along the axis that side uses. */
function room(bounds: Rect, anchor: Rect, offset: number): Record<Side, number> {
  return {
    top: anchor.y - offset - bounds.y,
    bottom: bottom(bounds) - bottom(anchor) - offset,
    left: anchor.x - offset - bounds.x,
    right: right(bounds) - right(anchor) - offset,
  };
}

export function place(input: PlaceInput): PlaceResult {
  const { viewport, size } = input;
  const offset = input.offset ?? 12;
  const bounds = inset(viewport, input.padding ?? 8);
  const width = Math.min(size.width, bounds.width);
  const height = Math.min(size.height, bounds.height);
  const anchor = input.target ? intersect(input.target, viewport) : null;

  const centred: PlaceResult = {
    mode: 'center',
    side: null,
    edge: null,
    x: bounds.x + (bounds.width - width) / 2,
    y: bounds.y + (bounds.height - height) / 2,
    width,
    height,
    maxHeight: bounds.height,
    arrow: null,
  };
  if (!anchor) return centred;

  let placement = input.placement ?? null;
  let arrowWanted = true;
  if (placement === null) {
    // Attached without a side: stay centred unless that would hide the target.
    if (!overlaps(centred, anchor)) return centred;
    placement = 'auto';
    arrowWanted = false;
  }

  const [name, alignment] = placement.split('-') as [Side | 'auto', Alignment | undefined];
  const space = room(bounds, anchor, offset);
  const need = (side: Side): number => (side === 'top' || side === 'bottom' ? size.height : width);
  const fits = (side: Side): boolean => space[side] >= need(side);
  const bySlack = (sides: readonly Side[]): Side[] => [...sides].sort((a, b) => space[b] - need(b) - (space[a] - need(a)));

  let order: Side[];
  if (name === 'auto') order = bySlack(AUTO_ORDER);
  else if (input.flip === false) order = [name];
  else {
    const across: Side[] = name === 'top' || name === 'bottom' ? ['right', 'left'] : ['bottom', 'top'];
    order = [name, OPPOSITE[name], ...bySlack(across)];
  }

  const side = order.find(fits) ?? (input.flip === false && name !== 'auto' ? name : null);
  if (!side) return sheet(input, bounds, anchor, offset);

  const vertical = side === 'top' || side === 'bottom';
  let x: number;
  let y: number;
  if (vertical) {
    x =
      alignment === 'start'
        ? anchor.x
        : alignment === 'end'
          ? right(anchor) - width
          : anchor.x + (anchor.width - width) / 2;
    x = clamp(x + (input.crossOffset ?? 0), bounds.x, right(bounds) - width);
    y = side === 'top' ? anchor.y - offset - height : bottom(anchor) + offset;
    y = clamp(y, bounds.y, bottom(bounds) - height);
  } else {
    y =
      alignment === 'start'
        ? anchor.y
        : alignment === 'end'
          ? bottom(anchor) - height
          : anchor.y + (anchor.height - height) / 2;
    y = clamp(y + (input.crossOffset ?? 0), bounds.y, bottom(bounds) - height);
    x = side === 'left' ? anchor.x - offset - width : right(anchor) + offset;
    x = clamp(x, bounds.x, right(bounds) - width);
  }

  let arrow: PlaceResult['arrow'] = null;
  if (arrowWanted) {
    const length = vertical ? width : height;
    const pad = Math.min(input.arrowPadding ?? 16, length / 2);
    const centre = vertical ? anchor.x + anchor.width / 2 - x : anchor.y + anchor.height / 2 - y;
    arrow = { side: OPPOSITE[side], offset: clamp(centre, pad, length - pad) };
  }

  return { mode: 'anchored', side, edge: null, x, y, width, height, maxHeight: bounds.height, arrow };
}

/** No side holds the bubble: dock it to a screen edge, away from the target if at all possible. */
function sheet(input: PlaceInput, bounds: Rect, anchor: Rect, offset: number): PlaceResult {
  const { viewport, size } = input;
  const space = room(bounds, anchor, offset);
  const portrait = viewport.height >= viewport.width;

  const banner = (): PlaceResult | null => {
    const natural = Math.min(input.sheetHeight ?? size.height, bounds.height);
    const least = Math.min(160, natural, bounds.height);
    let edge: 'bottom' | 'top';
    let height: number;
    if (space.bottom >= natural) [edge, height] = ['bottom', natural];
    else if (space.top >= natural) [edge, height] = ['top', natural];
    else if (Math.max(space.bottom, space.top) >= least) {
      edge = space.bottom >= space.top ? 'bottom' : 'top';
      height = space[edge];
    } else return null;
    const y = edge === 'bottom' ? bottom(bounds) - height : bounds.y;
    return docked(edge, { x: bounds.x, y, width: bounds.width, height }, height);
  };

  const sideWidth = Math.min(bounds.width, clamp(bounds.width * 0.45, 260, 360));
  const panel = (edge: 'right' | 'left', width: number): PlaceResult => {
    const x = edge === 'right' ? right(bounds) - width : bounds.x;
    return docked(edge, { x, y: bounds.y, width, height: bounds.height }, bounds.height);
  };
  const column = (): PlaceResult | null => {
    const least = Math.min(220, bounds.width);
    if (space.right >= least) return panel('right', Math.min(sideWidth, space.right));
    if (space.left >= least) return panel('left', Math.min(sideWidth, space.left));
    return null;
  };

  const clear = portrait ? (banner() ?? column()) : (column() ?? banner());
  if (clear) return clear;

  // The target is too big to avoid.
  if (!portrait) return panel('right', sideWidth);
  const height = Math.min(input.sheetHeight ?? size.height, Math.max(160, bounds.height * 0.5), bounds.height);
  return docked('bottom', { x: bounds.x, y: bottom(bounds) - height, width: bounds.width, height }, height);
}

function docked(edge: Side, rect: Rect, maxHeight: number): PlaceResult {
  return { mode: 'sheet', side: null, edge, ...rect, maxHeight, arrow: null };
}
