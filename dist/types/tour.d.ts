import { Evented } from './events.js';
import { Overlay } from './overlay.js';
import type { Rect } from './place.js';
import { Step } from './step.js';
import type { StepOptions, TourOptions } from './types.js';
/** The tour that is running, or null. */
export declare let activeTour: Tour | null;
export declare class Tour extends Evented {
    options: TourOptions;
    steps: Step[];
    id: string;
    /** Empty, or the classPrefix option followed by "-". */
    classPrefix: string;
    currentStep: Step | undefined;
    focusedElBeforeOpen: HTMLElement | null;
    /** The overlay, while a tour with useModalOverlay runs. */
    modal: Overlay | null;
    private active;
    private sequence;
    private confirming;
    /** True while one step replaces another: the overlay stays up. */
    switching: boolean;
    private probe;
    private teardown;
    private stopWaiting;
    constructor(options?: TourOptions);
    get stepsContainer(): HTMLElement;
    addStep(options: StepOptions | Step, index?: number): Step;
    addSteps(steps?: readonly (StepOptions | Step)[]): this;
    removeStep(id: string): void;
    getById(id: string): Step | undefined;
    getCurrentStep(): Step | undefined;
    isActive(): boolean;
    start(): Promise<void>;
    next(): Promise<void>;
    back(): Promise<void>;
    show(key?: string | number | Step, forward?: boolean): Promise<void>;
    cancel(): Promise<void>;
    complete(): void;
    hide(): void;
    /** Creates the overlay. start() does this when useModalOverlay is set. */
    setupModal(): void;
    /** Called by a step that has just been hidden. */
    stepHidden(step: Step): void;
    /** The part of the page that is visible and clear of safe-area insets. */
    viewportRect(): Rect;
    private emit;
    private activate;
    private end;
    private waitFor;
    private untracking;
    private untrack;
    /** Keeps the open step in place while the page moves under it. */
    private track;
    private onKey;
    private trapFocus;
}
