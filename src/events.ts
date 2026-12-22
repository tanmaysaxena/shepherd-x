// Handlers receive whatever the event carries, so the argument type stays open.
export type Handler = (...args: any[]) => unknown;

interface Binding {
  handler: Handler;
  ctx: unknown;
  once: boolean;
}

export class Evented {
  bindings: Record<string, Binding[]> = {};

  on(event: string, handler: Handler, ctx?: unknown, once = false): this {
    (this.bindings[event] ??= []).push({ handler, ctx, once });
    return this;
  }

  once(event: string, handler: Handler, ctx?: unknown): this {
    return this.on(event, handler, ctx, true);
  }

  /** Without a handler, removes every handler of the event. */
  off(event: string, handler?: Handler): this {
    const list = this.bindings[event];
    if (list) this.bindings[event] = handler ? list.filter((b) => b.handler !== handler) : [];
    return this;
  }

  trigger(event: string, ...args: unknown[]): this {
    for (const binding of [...(this.bindings[event] ?? [])]) {
      if (binding.once) this.bindings[event] = this.bindings[event]!.filter((b) => b !== binding);
      try {
        binding.handler.apply(binding.ctx ?? this, args);
      } catch (error) {
        // A faulty listener must not leave the tour half shown.
        console.error(error);
      }
    }
    return this;
  }
}

/** Events of any tour; each payload carries `tour`. */
export const globalEvents: Evented = new Evented();
