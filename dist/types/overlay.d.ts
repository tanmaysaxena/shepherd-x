import type { Hole } from './holes.js';
/**
 * The dimmed layer. An SVG mask draws the rounded openings; a separate invisible
 * path covers everything else and takes the clicks (masks do not affect hit tests).
 */
export declare class Overlay {
    element: HTMLDivElement;
    private root;
    private openings;
    private blocker;
    private shown;
    private frame;
    constructor(container: HTMLElement, prefix: string);
    /**
     * @param holes openings in viewport coordinates
     * @param clickable false lets no click through, not even inside an opening
     * @param glide animate from the previous openings
     */
    update(holes: Hole[], clickable: boolean, glide: boolean): void;
    hide(): void;
    destroy(): void;
}
