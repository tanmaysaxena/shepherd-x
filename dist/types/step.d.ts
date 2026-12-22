import { Evented } from './events.js';
import type { Rect } from './place.js';
import type { StepOptions } from './types.js';
import type { Tour } from './tour.js';
export declare class Step extends Evented {
    tour: Tour;
    id: string;
    options: StepOptions;
    /** The bubble, once shown. null after destroy. */
    el: HTMLElement | null | undefined;
    /** The attachTo element, when it is an element. */
    target: HTMLElement | null | undefined;
    private spot;
    private highlights;
    private arrowEl;
    private opened;
    private whenBound;
    private undo;
    private own;
    constructor(tour: Tour, options?: StepOptions);
    private apply;
    getTour(): Tour;
    getElement(): HTMLElement | null | undefined;
    getTarget(): HTMLElement | null | undefined;
    isOpen(): boolean;
    show(): Promise<void>;
    hide(): void;
    cancel(): void;
    complete(): void;
    destroy(): void;
    updateStepOptions(options: StepOptions): void;
    /** Used by the tour: resolves beforeShowPromise, then puts the step on screen. */
    open(stale: () => boolean): Promise<void>;
    private mount;
    private listen;
    private classNames;
    private mark;
    private release;
    /** Elements the step tracks, for resize observation. */
    watched(): Element[];
    private currentSpot;
    /** A string that changes whenever the step has to be laid out again. */
    signature(viewport: Rect): string;
    /** Lays out the overlay openings, the bubble and its arrow. */
    position(glide?: boolean): void;
}
