import type { Handler } from './events.js';
import { Step } from './step.js';
import { Tour, activeTour } from './tour.js';
export { Step, Tour, activeTour };
export { place } from './place.js';
export type { Alignment, PlaceInput, PlaceResult, Placement, Rect, Side, Size } from './place.js';
export type { CornerRadius } from './holes.js';
export type { Handler } from './events.js';
export type * from './types.js';
/** Shepherd-shaped namespace object, with events of any tour. */
declare const ShepherdX: {
    Tour: typeof Tour;
    Step: typeof Step;
    readonly activeTour: Tour | null;
    on(event: string, handler: Handler, ctx?: unknown): void;
    once(event: string, handler: Handler, ctx?: unknown): void;
    off(event: string, handler?: Handler): void;
};
export default ShepherdX;
