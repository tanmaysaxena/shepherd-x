import { describe, expect, it } from 'vitest';
import { inset, intersect, overlaps, place } from '../src/place.ts';
import type { PlaceInput, PlaceResult, Placement, Rect } from '../src/place.ts';

const desktop: Rect = { x: 0, y: 0, width: 1920, height: 1080 };
const phone: Rect = { x: 0, y: 0, width: 390, height: 844 };
const sideways: Rect = { x: 0, y: 0, width: 844, height: 390 };
const size = { width: 360, height: 200 };

const run = (over: Partial<PlaceInput>): PlaceResult =>
  place({ viewport: desktop, target: { x: 900, y: 500, width: 120, height: 40 }, size, placement: 'bottom', ...over });

function inside(result: PlaceResult, viewport: Rect): void {
  expect(result.x).toBeGreaterThanOrEqual(viewport.x);
  expect(result.y).toBeGreaterThanOrEqual(viewport.y);
  expect(result.x + result.width).toBeLessThanOrEqual(viewport.x + viewport.width + 1e-6);
  expect(result.y + result.height).toBeLessThanOrEqual(viewport.y + viewport.height + 1e-6);
}

const sides = ['top', 'bottom', 'left', 'right'] as const;
const all: Placement[] = sides.flatMap((s) => [s, `${s}-start`, `${s}-end`] as Placement[]);

describe('the twelve placements', () => {
  const target = { x: 900, y: 500, width: 120, height: 40 };
  it.each(all)('%s: on that side, aligned, clear of the target', (placement) => {
    const result = run({ placement, target });
    const [side, alignment] = placement.split('-');
    expect(result.mode).toBe('anchored');
    expect(result.side).toBe(side);
    inside(result, desktop);
    expect(overlaps(result, target)).toBe(false);
    const horizontal = side === 'top' || side === 'bottom';
    const [at, length, from, span] = horizontal
      ? [result.x, result.width, target.x, target.width]
      : [result.y, result.height, target.y, target.height];
    if (alignment === 'start') expect(at).toBe(from);
    else if (alignment === 'end') expect(at + length).toBe(from + span);
    else expect(at + length / 2).toBe(from + span / 2);
    expect(result.arrow?.side).toBe({ top: 'bottom', bottom: 'top', left: 'right', right: 'left' }[side as 'top']);
  });
});

describe('auto placement', () => {
  it.each(['auto', 'auto-start', 'auto-end'] as const)('%s picks a side that fits', (placement) => {
    const target = { x: 5, y: 500, width: 100, height: 40 };
    const result = run({ placement, target });
    expect(result.side).toBe('right');
    inside(result, desktop);
  });
});

describe('flip and shift', () => {
  it('flips to the opposite side', () => {
    expect(run({ target: { x: 900, y: 1030, width: 100, height: 40 } }).side).toBe('top');
  });
  it('tries the other axis when neither fits', () => {
    const result = run({ target: { x: 900, y: 100, width: 100, height: 900 } });
    expect(['left', 'right']).toContain(result.side);
  });
  it('shifts along the edge and keeps the arrow on the target', () => {
    const target = { x: 1880, y: 500, width: 30, height: 30 };
    const result = run({ target });
    inside(result, desktop);
    expect(result.x + result.width).toBe(1912);
    expect(result.x + result.arrow!.offset).toBeCloseTo(1895, 0);
  });
  it('flip: false keeps the side', () => {
    const result = run({ target: { x: 900, y: 1030, width: 100, height: 40 }, flip: false });
    expect(result.side).toBe('bottom');
    inside(result, desktop);
  });
});

describe('every corner of every screen', () => {
  const screens = [phone, sideways, desktop, { x: 0, y: 0, width: 360, height: 780 }, { x: 0, y: 0, width: 915, height: 412 }];
  const cases = screens.flatMap((viewport) =>
    [0, 1, 0.5].flatMap((fx) => [0, 1, 0.5].map((fy) => ({ viewport, fx, fy }))),
  );
  it.each(cases)('$viewport.width x $viewport.height at $fx,$fy', ({ viewport, fx, fy }) => {
    const target = { x: fx * (viewport.width - 60), y: fy * (viewport.height - 40), width: 60, height: 40 };
    for (const placement of [...all, 'auto' as const]) {
      const result = place({ viewport, target, size: { width: 360, height: 220 }, placement });
      inside(result, viewport);
      expect(overlaps(result, target), `${placement} ${result.mode}`).toBe(false);
    }
  });
});

describe('when no side fits', () => {
  const big = { width: 360, height: 500 };
  it('docks as a bottom sheet in portrait, below the target', () => {
    const target = { x: 10, y: 100, width: 370, height: 250 };
    const result = place({ viewport: phone, target, size: big, placement: 'top' });
    expect(result).toMatchObject({ mode: 'sheet', edge: 'bottom', width: 374 });
    inside(result, phone);
    expect(overlaps(result, target)).toBe(false);
  });
  it('docks at the top when the target is low', () => {
    const target = { x: 10, y: 500, width: 370, height: 250 };
    const result = place({ viewport: phone, target, size: big, placement: 'bottom' });
    expect(result.edge).toBe('top');
    expect(overlaps(result, target)).toBe(false);
  });
  it('docks as a side sheet in landscape, away from the target', () => {
    const target = { x: 20, y: 20, width: 500, height: 350 };
    const result = place({ viewport: sideways, target, size: big, placement: 'bottom' });
    expect(result).toMatchObject({ mode: 'sheet', edge: 'right', height: 374 });
    expect(overlaps(result, target)).toBe(false);
    const mirrored = place({ viewport: sideways, target: { ...target, x: 320 }, size: big, placement: 'bottom' });
    expect(mirrored.edge).toBe('left');
  });
  it('uses the other kind of sheet when only that avoids the target', () => {
    const bar = { x: 0, y: 0, width: 844, height: 100 };
    const result = place({ viewport: sideways, target: bar, size: { width: 360, height: 300 }, placement: 'top' });
    expect(result.edge).toBe('bottom');
    expect(overlaps(result, bar)).toBe(false);
  });
  it('covers as little as it can of a huge target', () => {
    const result = place({ viewport: phone, target: phone, size: big, placement: 'auto' });
    expect(result).toMatchObject({ mode: 'sheet', edge: 'bottom' });
    expect(result.height).toBeLessThanOrEqual(phone.height * 0.5);
    inside(result, phone);
    inside(place({ viewport: sideways, target: sideways, size: big, placement: 'auto' }), sideways);
  });
  it('stays inside tiny viewports', () => {
    for (const viewport of [
      { x: 0, y: 0, width: 200, height: 160 },
      { x: 0, y: 0, width: 120, height: 400 },
      { x: 0, y: 0, width: 10, height: 10 },
    ]) {
      for (const target of [null, { x: 0, y: 0, width: 50, height: 20 }, viewport]) {
        const result = place({ viewport, target, size: big, placement: 'bottom' });
        inside(result, viewport);
        expect(result.height).toBeGreaterThanOrEqual(0);
        expect(result.height).toBeLessThanOrEqual(result.maxHeight);
      }
    }
  });
  it('uses the height measured at the sheet width', () => {
    const target = { x: 10, y: 100, width: 370, height: 250 };
    expect(place({ viewport: phone, target, size: big, placement: 'top', sheetHeight: 300 }).height).toBe(300);
  });
});

describe('centred steps', () => {
  it('centres without a target', () => {
    const result = run({ target: null });
    expect(result).toMatchObject({ mode: 'center', x: 780, y: 440, arrow: null });
  });
  it('centres when the target is off screen', () => {
    expect(run({ target: { x: 0, y: 4000, width: 10, height: 10 } }).mode).toBe('center');
  });
  it('centres without a placement, unless that would cover the target', () => {
    expect(run({ placement: null, target: { x: 0, y: 0, width: 10, height: 10 } }).mode).toBe('center');
    const target = { x: 900, y: 500, width: 120, height: 40 };
    const result = run({ placement: null, target });
    expect(result.arrow).toBeNull();
    expect(overlaps(result, target)).toBe(false);
  });
});

describe('offsets and spots', () => {
  it('respects offset, crossOffset, padding and arrowPadding', () => {
    const target = { x: 900, y: 500, width: 100, height: 40 };
    expect(run({ target, offset: 30 }).y).toBe(570);
    expect(run({ target, crossOffset: 15 }).x).toBe(785);
    expect(run({ target: { x: 0, y: 500, width: 4, height: 4 }, padding: 20 }).x).toBe(20);
    expect(run({ target, placement: 'bottom-start', arrowPadding: 80 }).arrow!.offset).toBe(80);
  });
  it('anchors to a zero-size spot', () => {
    const result = run({ target: { x: 400, y: 300, width: 0, height: 0 } });
    expect(result).toMatchObject({ mode: 'anchored', side: 'bottom', y: 312 });
    expect(result.x + result.arrow!.offset).toBe(400);
  });
  it('works in an offset visual viewport', () => {
    const viewport = { x: 100, y: 200, width: 390, height: 400 };
    inside(run({ viewport, target: { x: 120, y: 220, width: 40, height: 40 } }), viewport);
  });
});

describe('rectangle helpers', () => {
  it('insets without turning negative, and intersects', () => {
    expect(inset({ x: 0, y: 0, width: 10, height: 10 }, 20)).toEqual({ x: 5, y: 5, width: 0, height: 0 });
    expect(intersect(desktop, { x: 2000, y: 0, width: 1, height: 1 })).toBeNull();
  });
});
