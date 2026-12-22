export type Handler = (...args: any[]) => unknown;
interface Binding {
    handler: Handler;
    ctx: unknown;
    once: boolean;
}
export declare class Evented {
    bindings: Record<string, Binding[]>;
    on(event: string, handler: Handler, ctx?: unknown, once?: boolean): this;
    once(event: string, handler: Handler, ctx?: unknown): this;
    /** Without a handler, removes every handler of the event. */
    off(event: string, handler?: Handler): this;
    trigger(event: string, ...args: unknown[]): this;
}
/** Events of any tour; each payload carries `tour`. */
export declare const globalEvents: Evented;
export {};
