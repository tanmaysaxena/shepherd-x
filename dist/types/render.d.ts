import type { Step } from './step.js';
/** Builds the bubble of a step. It is not yet in the document. */
export declare function render(step: Step): {
    element: HTMLDivElement;
    arrow: HTMLDivElement | null;
};
