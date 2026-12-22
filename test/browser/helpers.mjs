// Runs inside the page (serialised), after the IIFE build has loaded.
export function helpers() {
  const stage = document.getElementById('stage');
  const frames = (n = 2) =>
    new Promise((done) => {
      const next = (left) => (left ? requestAnimationFrame(() => next(left - 1)) : done());
      next(n);
    });
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));

  const target = (left, top, style = {}, id = 'a') => {
    const element = document.createElement('div');
    element.className = 't';
    element.id = id;
    element.textContent = id;
    Object.assign(element.style, { left, top, ...style });
    stage.append(element);
    return element;
  };

  const bubble = () => [...document.querySelectorAll('.sx-element')].find((e) => !e.hidden);
  const rect = (element) => element.getBoundingClientRect();
  const overlap = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;

  const BUTTONS = [
    { text: 'Back', action: 'back', secondary: true },
    { text: 'Next', action: 'next' },
  ];

  const tour = (steps, options = {}) => {
    window.current?.complete();
    window.current = new ShepherdX.Tour({
      useModalOverlay: true,
      ...options,
      defaultStepOptions: { cancelIcon: { enabled: true }, buttons: BUTTONS, progress: true, ...options.defaultStepOptions },
    });
    window.current.addSteps(steps);
    return window.current;
  };

  const reset = () => {
    window.current?.complete();
    window.current = null;
    stage.textContent = '';
    stage.style.cssText = '';
  };

  /** Everything wrong with the bubble as it is on screen now. */
  const measure = (touch, selector = '#a', avoid = true) => {
    const bad = [];
    const element = bubble();
    if (!element) return ['no bubble'];
    const box = rect(element);
    const view = window.visualViewport;
    if (box.left < view.offsetLeft - 0.5 || box.top < view.offsetTop - 0.5) bad.push(`out: left/top ${box.left},${box.top}`);
    if (box.right > view.offsetLeft + view.width + 0.5 || box.bottom > view.offsetTop + view.height + 0.5) {
      bad.push(`out: right/bottom ${box.right},${box.bottom} of ${view.width}x${view.height}`);
    }
    const goal = selector && document.querySelector(selector);
    if (goal && avoid && overlap(box, rect(goal))) bad.push(`covers target (${element.dataset.sxMode} ${element.dataset.sxSide})`);
    for (const node of element.querySelectorAll('button, .sx-title, .sx-text')) {
      const size = parseFloat(getComputedStyle(node).fontSize);
      if (size < 12) bad.push(`text ${size}px`);
    }
    for (const node of element.querySelectorAll('button')) {
      const b = rect(node);
      // offset sizes ignore the entry animation's scale.
      if (touch && (node.offsetWidth < 44 || node.offsetHeight < 44)) bad.push(`button ${node.offsetWidth}x${node.offsetHeight}`);
      const content = rect(element.querySelector('.sx-content'));
      if (b.bottom > content.bottom + 1 || b.top < content.top - 1) bad.push(`button "${node.textContent}" not visible`);
    }
    return bad;
  };

  const SPOTS = [];
  for (const [fx, x] of [[0, 'left'], [0.5, 'middle'], [1, 'right']]) {
    for (const [fy, y] of [[0, 'top'], [0.5, 'centre'], [1, 'bottom']]) SPOTS.push({ fx, fy, name: `${y}-${x}` });
  }
  const at = (fx, fy) => [`calc((100% - 72px) * ${fx})`, `calc((100% - 44px) * ${fy})`];

  const sweep = async (touch) => {
    const placements = ['top', 'bottom', 'left', 'right'].flatMap((s) => [s, `${s}-start`, `${s}-end`]).concat('auto');
    const bad = [];
    let count = 0;
    for (const spot of SPOTS) {
      for (const on of placements) {
        reset();
        target(...at(spot.fx, spot.fy));
        const t = tour([{ title: 'A placement', text: `Placed ${on} of the target. A second sentence gives it height.`, attachTo: { element: '#a', on } }]);
        await t.start();
        count++;
        for (const problem of measure(touch)) bad.push(`${spot.name} ${on}: ${problem}`);
      }
    }
    reset();
    return { bad, count };
  };

  const longText = async () => {
    reset();
    target(...at(0.5, 0.5));
    const t = tour([{ title: 'Long', text: '<p>This paragraph repeats to make a tall bubble.</p>'.repeat(30), attachTo: { element: '#a', on: 'bottom' } }]);
    await t.start();
    await frames();
    const text = bubble().querySelector('.sx-text');
    const bad = measure(matchMedia('(pointer: coarse)').matches);
    const scrolls = text.scrollHeight > text.clientHeight;
    text.scrollTop = 40;
    await frames(4);
    return { ok: !bad.length && scrolls && text.scrollTop === 40 && text.tabIndex === 0, bad, scrolls, kept: text.scrollTop };
  };

  const hugeTarget = async () => {
    reset();
    target('2%', '2%', { width: '96%', height: '96%' });
    const t = tour([{ title: 'Huge target', text: 'The target fills the screen, so the bubble docks to an edge.', attachTo: { element: '#a', on: 'auto' } }]);
    await t.start();
    const bad = measure(matchMedia('(pointer: coarse)').matches, '#a', false);
    return { ok: !bad.length && bubble().dataset.sxMode === 'sheet', bad, mode: bubble().dataset.sxMode };
  };

  const turning = async (spot, on) => {
    reset();
    target(...(spot === 'centre' ? at(0.5, 0.5) : at(1, 0)));
    const t = tour([{ title: 'Turn the screen', text: 'This step stays readable and clear of its target in both orientations.', attachTo: { element: '#a', on } }]);
    await t.start();
  };

  window.h = { stage, frames, wait, target, bubble, rect, overlap, tour, reset, measure, sweep, longText, hugeTarget, turning, BUTTONS };
}
