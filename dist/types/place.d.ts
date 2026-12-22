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
    arrow: {
        side: Side;
        offset: number;
    } | null;
}
export declare function inset(rect: Rect, by: number): Rect;
/** The overlapping part of two rectangles, or null. A zero-size spot inside counts. */
export declare function intersect(a: Rect, b: Rect): Rect | null;
export declare function overlaps(a: Rect, b: Rect): boolean;
export declare function place(input: PlaceInput): PlaceResult;
