/** Geometry of the modal overlay's openings. Pure: no DOM. */
import type { Rect } from './place.ts';

export interface CornerRadius {
  topLeft?: number;
  topRight?: number;
  bottomLeft?: number;
  bottomRight?: number;
}

export interface Hole extends Rect {
  radius: number | CornerRadius;
}

const n = (value: number): number => Math.round(value * 100) / 100;

/** SVG path data for a rectangle with rounded corners. */
export function roundedRect({ x, y, width, height, radius }: Hole): string {
  const max = Math.min(width, height) / 2;
  const r = (value: number | undefined): number => n(Math.max(0, Math.min(value ?? 0, max)));
  const each = typeof radius === 'number' ? { topLeft: radius, topRight: radius, bottomLeft: radius, bottomRight: radius } : radius;
  const [tl, tr, br, bl] = [r(each.topLeft), r(each.topRight), r(each.bottomRight), r(each.bottomLeft)];
  return (
    `M${n(x + tl)},${n(y)}H${n(x + width - tr)}A${tr},${tr} 0 0 1 ${n(x + width)},${n(y + tr)}` +
    `V${n(y + height - br)}A${br},${br} 0 0 1 ${n(x + width - br)},${n(y + height)}` +
    `H${n(x + bl)}A${bl},${bl} 0 0 1 ${n(x)},${n(y + height - bl)}` +
    `V${n(y + tl)}A${tl},${tl} 0 0 1 ${n(x + tl)},${n(y)}Z`
  );
}

/**
 * Splits `area` minus all `holes` into rectangles that do not overlap. These take
 * the clicks, so a click inside any opening reaches the page. Holes may overlap.
 */
export function blockers(area: Rect, holes: readonly Rect[]): Rect[] {
  const cuts = (start: number, end: number, values: number[]): number[] =>
    [...new Set([start, end, ...values.filter((v) => v > start && v < end)])].sort((a, b) => a - b);
  const xs = cuts(area.x, area.x + area.width, holes.flatMap((h) => [h.x, h.x + h.width]));
  const ys = cuts(area.y, area.y + area.height, holes.flatMap((h) => [h.y, h.y + h.height]));
  const out: Rect[] = [];
  for (let row = 0; row < ys.length - 1; row++) {
    const top = ys[row]!;
    const height = ys[row + 1]! - top;
    let open: Rect | null = null;
    for (let col = 0; col < xs.length - 1; col++) {
      const left = xs[col]!;
      const width = xs[col + 1]! - left;
      const cx = left + width / 2;
      const cy = top + height / 2;
      const hole = holes.some((h) => cx > h.x && cx < h.x + h.width && cy > h.y && cy < h.y + h.height);
      if (hole) open = null;
      else if (open) open.width += width;
      else out.push((open = { x: left, y: top, width, height }));
    }
  }
  return out;
}
