import { describe, expect, it, vi } from 'vitest';
import { Evented } from '../src/events.ts';
import { blockers, roundedRect } from '../src/holes.ts';
import type { Rect } from '../src/place.ts';

const area: Rect = { x: 0, y: 0, width: 100, height: 100 };
const covered = (rects: Rect[], x: number, y: number): number =>
  rects.filter((r) => x > r.x && x < r.x + r.width && y > r.y && y < r.y + r.height).length;

describe('blockers', () => {
  it('cover everything but the openings, without overlapping, even when openings overlap', () => {
    const holes = [
      { x: 10, y: 10, width: 30, height: 30 },
      { x: 30, y: 30, width: 40, height: 20 },
      { x: 90, y: -5, width: 40, height: 20 },
    ];
    const rects = blockers(area, holes);
    for (let x = 0.5; x < 100; x += 3) {
      for (let y = 0.5; y < 100; y += 3) {
        const open = holes.some((h) => x > h.x && x < h.x + h.width && y > h.y && y < h.y + h.height);
        expect(covered(rects, x, y), `${x},${y}`).toBe(open ? 0 : 1);
      }
    }
  });
  it('covers the whole area without openings', () => {
    expect(blockers(area, [])).toEqual([area]);
  });
});

describe('roundedRect', () => {
  it('limits the radius to half the box and takes each corner', () => {
    expect(roundedRect({ x: 0, y: 0, width: 10, height: 10, radius: 50 })).toContain('A5,5');
    const path = roundedRect({ x: 0, y: 0, width: 40, height: 40, radius: { topLeft: 4, bottomRight: 8 } });
    expect(path).toContain('A4,4');
    expect(path).toContain('A8,8');
    expect(path).toContain('A0,0');
  });
});

describe('Evented', () => {
  it('on, once, off and ctx', () => {
    const events = new Evented();
    const seen: unknown[] = [];
    const ctx = {};
    const stay = function (this: unknown, value: unknown): void {
      seen.push(this === ctx, value);
    };
    const single = vi.fn();
    events.on('x', stay, ctx).once('x', single);
    events.trigger('x', 1).trigger('x', 2);
    expect(seen).toEqual([true, 1, true, 2]);
    expect(single).toHaveBeenCalledTimes(1);
    events.off('x', stay).trigger('x', 3);
    expect(seen).toHaveLength(4);
  });
  it('keeps going when a handler throws', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const events = new Evented();
    const after = vi.fn();
    events.on('x', () => {
      throw new Error('boom');
    });
    events.on('x', after).trigger('x');
    expect(after).toHaveBeenCalled();
    error.mockRestore();
  });
});
