import type { CornerRadius } from './holes.js';
import type { Placement, Rect } from './place.js';
import type { Step } from './step.js';
import type { Tour } from './tour.js';
/** Anything with a rectangle in viewport coordinates, for example a spot on a canvas. */
export interface VirtualElement {
    getBoundingClientRect(): Rect | DOMRect;
}
export type AttachElement = string | Element | VirtualElement | null | undefined;
export interface AttachTo {
    element?: AttachElement | (() => AttachElement);
    on?: Placement;
}
export type StringOrFunction = string | (() => string);
export type StepContent = string | readonly string[] | HTMLElement;
export type StepText = StepContent | (() => StepContent);
export type ButtonAction = 'next' | 'back' | 'cancel' | 'complete';
export interface StepButton {
    text?: StringOrFunction;
    /** A tour method name, or a function called with the tour as `this`. */
    action?: ButtonAction | ((this: Tour) => unknown);
    classes?: string;
    secondary?: boolean;
    disabled?: boolean | (() => boolean);
    /** Accessible name (aria-label). */
    label?: StringOrFunction;
    attrs?: Record<string, string | number | boolean>;
}
export interface CancelIcon {
    enabled?: boolean;
    label?: string;
    attrs?: Record<string, string | number | boolean>;
}
export interface PositionOptions {
    /** Extra gap from the target, on top of the arrow and the overlay padding. */
    offset?: number | {
        mainAxis?: number;
        crossAxis?: number;
    };
    /** Gap kept from the screen edges. Default 8. */
    padding?: number;
    /** Accepted for compatibility; the bubble is always positioned as fixed. */
    strategy?: 'absolute' | 'fixed';
    /** false keeps the preferred side. */
    flip?: boolean;
}
export interface StepOptions {
    id?: string;
    title?: StringOrFunction;
    /** Strings render as HTML: escape anything you did not write. */
    text?: StepText;
    /** Accessible name of the dialog when there is no title. */
    label?: StringOrFunction;
    attachTo?: AttachTo;
    arrow?: boolean | {
        padding?: number;
    };
    buttons?: readonly StepButton[];
    cancelIcon?: CancelIcon;
    advanceOn?: {
        selector: string;
        event: string;
    };
    beforeShowPromise?: () => Promise<unknown>;
    showOn?: () => boolean;
    when?: Record<string, (this: Step, ...args: any[]) => unknown>;
    scrollTo?: boolean | ScrollIntoViewOptions;
    scrollToHandler?: (element: HTMLElement) => void;
    waitForElement?: number;
    skipMissingElement?: boolean;
    canClickTarget?: boolean;
    highlightClass?: string;
    classes?: string;
    data?: Record<string, unknown>;
    modalOverlayOpeningPadding?: number;
    modalOverlayOpeningRadius?: number | CornerRadius;
    modalOverlayOpeningXOffset?: number;
    modalOverlayOpeningYOffset?: number;
    extraHighlights?: readonly string[];
    positionOptions?: PositionOptions;
    /** Progress dots in the bubble. */
    progress?: boolean;
}
export interface TourOptions {
    id?: string;
    tourName?: string;
    steps?: readonly (StepOptions | Step)[];
    defaultStepOptions?: StepOptions;
    useModalOverlay?: boolean;
    exitOnEsc?: boolean;
    keyboardNavigation?: boolean;
    confirmCancel?: boolean | (() => boolean | Promise<boolean>);
    confirmCancelMessage?: string;
    classPrefix?: string;
    stepsContainer?: HTMLElement;
    modalContainer?: HTMLElement;
    progress?: boolean;
}
