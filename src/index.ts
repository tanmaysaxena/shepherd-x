import { globalEvents } from './events.ts';
import type { Handler } from './events.ts';
import { Step } from './step.ts';
import { Tour, activeTour } from './tour.ts';

export { Step, Tour, activeTour };
export { place } from './place.ts';
export type { Alignment, PlaceInput, PlaceResult, Placement, Rect, Side, Size } from './place.ts';
export type { CornerRadius } from './holes.ts';
export type { Handler } from './events.ts';
export type * from './types.ts';

/** Shepherd-shaped namespace object, with events of any tour. */
const ShepherdX = {
  Tour,
  Step,
  get activeTour(): Tour | null {
    return activeTour;
  },
  on(event: string, handler: Handler, ctx?: unknown): void {
    globalEvents.on(event, handler, ctx);
  },
  once(event: string, handler: Handler, ctx?: unknown): void {
    globalEvents.once(event, handler, ctx);
  },
  off(event: string, handler?: Handler): void {
    globalEvents.off(event, handler);
  },
};

export default ShepherdX;
