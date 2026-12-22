/** Geometry of the modal overlay's openings. Pure: no DOM. */
import type { Rect } from './place.js';
export interface CornerRadius {
    topLeft?: number;
    topRight?: number;
    bottomLeft?: number;
    bottomRight?: number;
}
export interface Hole extends Rect {
    radius: number | CornerRadius;
}
/** SVG path data for a rectangle with rounded corners. */
export declare function roundedRect({ x, y, width, height, radius }: Hole): string;
/**
 * Splits `area` minus all `holes` into rectangles that do not overlap. These take
 * the clicks, so a click inside any opening reaches the page. Holes may overlap.
 */
export declare function blockers(area: Rect, holes: readonly Rect[]): Rect[];
