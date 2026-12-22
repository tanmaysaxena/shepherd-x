// Behaviour checks. Each `inPage` function is serialised and runs in the browser.
import { join } from 'node:path';

const inPage = {
  'events fire in the documented order': async () => {
    h.reset();
    const log = [];
    const t = h.tour([{ id: 'one', text: '1' }, { id: 'two', text: '2' }]);
    for (const name of ['start', 'active', 'show', 'hide', 'complete', 'cancel', 'inactive']) {
      t.on(name, (e) => log.push(name === 'show' ? `show:${e.previous?.id ?? '-'}>${e.step.id}` : name));
    }
    const any = [];
    const heard = (e) => any.push(e.tour === t);
    ShepherdX.on('show', heard);
    for (const step of t.steps) {
      for (const name of ['before-show', 'show', 'before-hide', 'hide', 'destroy']) step.on(name, () => log.push(`${step.id}.${name}`));
    }
    await t.start();
    const during = ShepherdX.activeTour === t && t.isActive() && t.getCurrentStep().id === 'one';
    await t.next();
    await t.next();
    ShepherdX.off('show', heard);
    const expected =
      'start active one.before-show one.show show:->one one.before-hide one.hide hide two.before-show two.show show:one>two two.before-hide two.hide hide one.destroy two.destroy complete inactive';
    return { ok: during && log.join(' ') === expected && any.length === 2 && any.every(Boolean) && !t.isActive() && ShepherdX.activeTour === null, log: log.join(' ') };
  },

  'navigation, getById, addStep at index, removeStep': async () => {
    h.reset();
    const t = h.tour([{ id: 'a', text: 'a' }, { id: 'c', text: 'c' }]);
    t.addStep({ id: 'b', text: 'b' }, 1);
    const ids = t.steps.map((s) => s.id).join('');
    await t.start();
    await t.back();
    const first = t.getCurrentStep().id;
    await t.show('c');
    await t.back();
    const middle = t.getCurrentStep().id;
    await t.show(0);
    t.removeStep('a');
    await h.frames();
    const after = t.getCurrentStep().id;
    t.removeStep('b');
    t.removeStep('c');
    return { ok: ids === 'abc' && first === 'a' && middle === 'b' && after === 'b' && !t.isActive() && !document.querySelector('.sx-element') && t.getById('a') === undefined, ids, first, middle, after };
  },

  'text, title and buttons in every form; actions bound to the tour': async () => {
    h.reset();
    const node = document.createElement('em');
    node.textContent = 'a node';
    let boundTo;
    const t = h.tour([
      {
        title: () => 'Computed <b>title</b>',
        text: () => ['first', 'second'],
        classes: 'mine',
        buttons: [
          { text: () => 'Go', label: 'Go on', classes: 'extra', attrs: { 'data-test': 'go' }, action() { boundTo = this; this.next(); } },
          { text: 'No', disabled: () => true, secondary: true, action: 'cancel' },
        ],
      },
      { text: node, buttons: [] },
    ], { defaultStepOptions: { classes: 'base' } });
    await t.start();
    const el = h.bubble();
    const [go, no] = el.querySelectorAll('.sx-button');
    const ok =
      el.querySelector('.sx-title b') && el.querySelectorAll('.sx-text p').length === 2 && el.classList.contains('mine') && el.classList.contains('base') &&
      go.getAttribute('aria-label') === 'Go on' && go.classList.contains('extra') && go.dataset.test === 'go' && no.disabled && no.classList.contains('sx-button-secondary');
    go.click();
    await h.frames();
    const second = h.bubble();
    return { ok: Boolean(ok) && boundTo === t && second.querySelector('em') === node && !second.querySelector('.sx-footer') };
  },

  'dialog role, names and descriptions, cancel icon, progress': async () => {
    h.reset();
    const t = h.tour([
      { title: 'Named', text: 'Described', cancelIcon: { enabled: true, label: 'Dismiss', attrs: { 'data-x': 1 } } },
      { text: 'No title', label: 'Spoken name', cancelIcon: { enabled: false } },
    ]);
    await t.start();
    const el = h.bubble();
    const named = el.getAttribute('role') === 'dialog' && document.getElementById(el.getAttribute('aria-labelledby')).textContent === 'Named' &&
      document.getElementById(el.getAttribute('aria-describedby')).textContent === 'Described';
    const progress = el.querySelector('.sx-progress');
    const dots = progress.getAttribute('aria-label') === 'Step 1 of 2' && progress.children.length === 2;
    const close = el.querySelector('.sx-cancel-icon');
    const icon = close.getAttribute('aria-label') === 'Dismiss' && close.dataset.x === '1';
    await t.next();
    const second = h.bubble();
    const label = second.getAttribute('aria-label') === 'Spoken name' && !second.querySelector('.sx-cancel-icon');
    await t.back();
    let cancelled = false;
    t.on('cancel', () => (cancelled = true));
    h.bubble().querySelector('.sx-cancel-icon').click();
    return { ok: named && dots && icon && label && cancelled, named, dots, icon, label, cancelled };
  },

  'confirmCancel: message, refusal, async function': async () => {
    h.reset();
    const asked = [];
    const real = window.confirm;
    window.confirm = (message) => (asked.push(message), false);
    let t = h.tour([{ text: 'x' }], { confirmCancel: true, confirmCancelMessage: 'Sure?' });
    await t.start();
    await t.cancel();
    const stayed = t.isActive();
    window.confirm = real;
    t = h.tour([{ text: 'x' }], { confirmCancel: async () => true });
    await t.start();
    await t.cancel();
    return { ok: stayed && asked[0] === 'Sure?' && !t.isActive() };
  },

  'beforeShowPromise, showOn and when': async () => {
    h.reset();
    const log = [];
    const t = h.tour([
      { id: 'a', text: 'a', when: { show() { log.push(`show ${this.id}`); }, hide() { log.push(`hide ${this.id}`); } } },
      { id: 'skip', text: 'no', showOn: () => false },
      { id: 'late', text: 'late', attachTo: { element: '#made', on: 'bottom' }, beforeShowPromise: () => h.wait(60).then(() => h.target('40%', '40%', {}, 'made')) },
    ]);
    await t.start();
    const pending = t.next();
    const hidden = !h.bubble();
    await pending;
    const forward = t.getCurrentStep().id === 'late' && h.bubble().dataset.sxMode === 'anchored';
    await t.back();
    return { ok: hidden && forward && t.getCurrentStep().id === 'a' && log.join() === 'show a,hide a,show a', log };
  },

  'waitForElement and skipMissingElement': async () => {
    h.reset();
    let t = h.tour([{ id: 'w', text: 'w', attachTo: { element: '#soon', on: 'bottom' }, waitForElement: 2000 }]);
    setTimeout(() => h.target('40%', '40%', {}, 'soon'), 80);
    await t.start();
    const waited = h.bubble()?.dataset.sxMode === 'anchored';
    h.reset();
    t = h.tour([{ id: 'w', text: 'w', attachTo: { element: '#never', on: 'bottom' }, waitForElement: 50 }]);
    await t.start();
    const centred = h.bubble()?.dataset.sxMode === 'center';
    h.reset();
    const gone = { element: '#never', on: 'bottom' };
    t = h.tour([{ id: 'm', text: 'm', attachTo: gone, skipMissingElement: true }, { id: 'n', text: 'n' }, { id: 'o', text: 'o', attachTo: gone, skipMissingElement: true }]);
    let completed = false;
    t.on('complete', () => (completed = true));
    await t.start();
    const skipped = t.getCurrentStep().id === 'n';
    await t.next();
    return { ok: waited && centred && skipped && completed, waited, centred, skipped, completed };
  },

  'target classes, data attribute, highlightClass, classPrefix, cleanup': async () => {
    h.reset();
    const a = h.target('10%', '30%');
    const b = h.target('50%', '30%', {}, 'b');
    const t = h.tour([{ id: 's', text: 'x', attachTo: { element: a, on: 'bottom' }, highlightClass: 'glow hot', extraHighlights: ['#b'], canClickTarget: false }], { classPrefix: 'my' });
    await t.start();
    const marked = ['my-sx-enabled', 'my-sx-target', 'glow', 'hot', 'sx-target-click-disabled'].every((c) => a.classList.contains(c)) &&
      a.getAttribute('data-my-sx-step-id') === 's' && b.classList.contains('my-sx-target') && getComputedStyle(a).pointerEvents === 'none';
    const holes = document.querySelector('.sx-openings').getAttribute('d').split('M').length - 1;
    const step = t.getCurrentStep();
    const got = step.getTarget() === a && step.getElement() === h.bubble() && step.isOpen() && step.getTour() === t;
    t.complete();
    return { ok: marked && holes === 2 && got && a.className === 't' && b.className === 't' && !a.hasAttribute('data-my-sx-step-id') && step.getElement() === null, marked, holes, got };
  },

  'updateStepOptions, step.hide, step.show, step.destroy': async () => {
    h.reset();
    const t = h.tour([{ id: 'u', title: 'Before', text: 'x' }]);
    await t.start();
    const step = t.getCurrentStep();
    step.updateStepOptions({ title: 'After' });
    const updated = h.bubble().querySelector('.sx-title').textContent === 'After';
    step.hide();
    const hidden = !h.bubble() && !step.isOpen() && step.getElement().hidden && document.querySelector('.sx-modal-overlay-container').hidden;
    await step.show();
    const shown = step.isOpen() && Boolean(h.bubble());
    let destroyed = false;
    step.on('destroy', () => (destroyed = true));
    step.destroy();
    return { ok: updated && hidden && shown && destroyed && !document.querySelector('.sx-element'), updated, hidden, shown, destroyed };
  },

  'the bubble follows a target that moves or grows': async () => {
    h.reset();
    const a = h.target('10%', '20%');
    const t = h.tour([{ text: 'x', attachTo: { element: '#a', on: 'bottom' } }]);
    await t.start();
    const offset = () => h.rect(h.bubble()).top - h.rect(a).bottom;
    const before = offset();
    a.style.left = '60%';
    a.style.top = '40%';
    await h.frames(3);
    const moved = Math.abs(offset() - before) < 1 && Math.abs(h.rect(h.bubble()).left + h.rect(h.bubble()).width / 2 - (h.rect(a).left + 36)) < 1;
    a.style.height = '120px';
    await h.frames(3);
    const grown = Math.abs(offset() - before) < 1;
    const clone = a.cloneNode(true);
    a.replaceWith(clone);
    clone.style.left = '20%';
    await h.frames(3);
    const replaced = clone.classList.contains('sx-target') && Math.abs(h.rect(h.bubble()).left + h.rect(h.bubble()).width / 2 - (h.rect(clone).left + 36)) < 1;
    return { ok: moved && grown && replaced, moved, grown, replaced };
  },

  'page scroll and scroll containers: follows, clips, scrollTo': async () => {
    h.reset();
    h.stage.style.cssText = 'position: static; height: 3000px';
    const far = h.target('40%', '2000px', {}, 'far');
    const t = h.tour([{ text: 'x', attachTo: { element: far, on: 'top' }, scrollTo: true }, { text: 'y', attachTo: { element: far, on: 'top' }, scrollToHandler: () => scrollTo(0, 1700) }]);
    await t.start();
    const scrolled = scrollY > 1000 && h.bubble().dataset.sxMode === 'anchored';
    const gap = () => h.rect(far).top - h.rect(h.bubble()).bottom;
    const before = gap();
    scrollBy(0, -60);
    await h.frames(3);
    const followed = Math.abs(gap() - before) < 1;
    await t.next();
    const custom = scrollY === 1700;
    t.complete();
    scrollTo(0, 0);
    h.reset();
    const box = document.createElement('div');
    box.style.cssText = 'position:absolute;left:40px;top:200px;width:300px;height:100px;overflow:auto';
    box.innerHTML = '<div style="height:600px;position:relative"><div class="t" id="in" style="left:0;top:80px"></div></div>';
    h.stage.append(box);
    const u = h.tour([{ text: 'z', attachTo: { element: '#in', on: 'right' } }]);
    await u.start();
    const holeHeight = () => document.querySelector('.sx-openings').getBBox().height;
    await h.wait(400);
    const clipped = Math.abs(holeHeight() - (20 + 12)) < 1;
    box.scrollTop = 300;
    await h.wait(100);
    const gone = holeHeight() === 0 && h.bubble().dataset.sxMode === 'center';
    return { ok: scrolled && followed && custom && clipped && gone, scrolled, followed, custom, clipped, gone };
  },

  'virtual rectangle: a spot on a canvas, moving': async () => {
    h.reset();
    let x = 200;
    const spot = { getBoundingClientRect: () => ({ x, y: 300, width: 0, height: 0 }) };
    const t = h.tour([{ text: 'x', attachTo: { element: spot, on: 'bottom' } }]);
    await t.start();
    const centre = () => h.rect(h.bubble().querySelector('.sx-arrow')).left + h.rect(h.bubble().querySelector('.sx-arrow')).width / 2;
    await h.wait(300);
    const first = Math.abs(centre() - 200) < 2;
    x = 600;
    await h.frames(3);
    return { ok: first && Math.abs(centre() - 600) < 2, first, now: centre() };
  },

  'target inside a transformed container, and a transformed stepsContainer': async () => {
    h.reset();
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:absolute;left:100px;top:100px;width:600px;height:400px;transform:translate(120px,60px) scale(0.5)';
    wrap.innerHTML = '<div class="t" id="a" style="left:300px;top:100px"></div>';
    h.stage.append(wrap);
    const a = wrap.firstChild;
    const aligned = () => {
      const bubble = h.rect(h.bubble());
      const goal = h.rect(a);
      return Math.abs(bubble.left + bubble.width / 2 - (goal.left + goal.width / 2)) < 1.5 && bubble.top > goal.bottom;
    };
    let t = h.tour([{ text: 'x', attachTo: { element: a, on: 'bottom' } }]);
    await t.start();
    const inside = aligned();
    const host = document.createElement('div');
    host.style.cssText = 'position:absolute;left:50px;top:30px;transform:scale(0.8);transform-origin:0 0;width:900px;height:600px';
    document.body.append(host);
    t = h.tour([{ text: 'x', attachTo: { element: a, on: 'bottom' } }], { stepsContainer: host, modalContainer: host });
    await t.start();
    await h.wait(400);
    const contained = aligned() && h.bubble().parentElement === host;
    t.complete();
    host.remove();
    return { ok: inside && contained, inside, contained };
  },

  'safe-area insets keep the bubble away from the edges': async () => {
    h.reset();
    document.documentElement.style.cssText = '--sx-safe-top: 60px; --sx-safe-left: 50px';
    h.target('0px', '0px');
    const t = h.tour([{ text: 'x', attachTo: { element: '#a', on: 'right' } }]);
    await t.start();
    const box = h.rect(h.bubble());
    document.documentElement.style.cssText = '';
    return { ok: box.top >= 68 && box.left >= 58, top: box.top, left: box.left };
  },

  'theming: variables, raised floors, dark class': async () => {
    h.reset();
    document.documentElement.style.cssText = '--sx-bg: rgb(1, 2, 3); --sx-min-text: 19px; --sx-min-tap: 60px';
    const t = h.tour([{ title: 't', text: 'x' }]);
    await t.start();
    const el = h.bubble();
    const bg = getComputedStyle(el.querySelector('.sx-content')).backgroundColor === 'rgb(1, 2, 3)';
    const text = parseFloat(getComputedStyle(el.querySelector('.sx-text')).fontSize) === 19;
    const taps = [...el.querySelectorAll('button')].every((b) => b.offsetWidth >= 60 && b.offsetHeight >= 60);
    document.documentElement.style.cssText = '';
    t.getCurrentStep().updateStepOptions({ classes: 'sx-theme-dark' });
    const dark = getComputedStyle(h.bubble().querySelector('.sx-content')).backgroundColor === 'rgb(30, 41, 59)';
    return { ok: bg && text && taps && dark, bg, text, taps, dark };
  },

  'the overlay stays up between steps': async () => {
    h.reset();
    const t = h.tour([{ text: 'a' }, { text: 'b' }]);
    await t.start();
    let toggled = 0;
    const observer = new MutationObserver((list) => (toggled += list.length));
    observer.observe(document.querySelector('.sx-modal-overlay-container'), { attributes: true, attributeFilter: ['hidden'], attributeOldValue: true });
    const before = document.querySelector('.sx-modal-overlay-container');
    let hiddenBetween = false;
    t.steps[1].on('before-show', () => (hiddenBetween = before.hidden));
    await t.next();
    await h.frames();
    observer.disconnect();
    return { ok: !hiddenBetween && !before.hidden && document.querySelector('.sx-modal-overlay-container') === before, hiddenBetween };
  },

  'the ESM build has the same API': async () => {
    const m = await import('/dist/shepherd-x.js');
    const t = new m.Tour({ tourName: 'esm', id: '7' });
    t.addStep({ text: 'x' });
    await t.start();
    const ok = m.default.Tour === m.Tour && m.default.activeTour === t && m.activeTour === t && t.id === 'esm--7' && typeof m.place === 'function';
    t.complete();
    return { ok: ok && m.activeTour === null };
  },
};

export async function behaviour({ browser, check, fresh, shots }) {
  await fresh(1280, 800, false);
  for (const [name, test] of Object.entries(inPage)) {
    try {
      const result = await browser.run(`(${test})()`);
      check(name, result?.ok, JSON.stringify(result));
    } catch (error) {
      check(name, false, error.message);
    }
  }

  // Real pointer and key input.
  const setup = (options) => browser.run(`(async () => {
    h.reset();
    window.clicks = [];
    const a = h.target('100px', '100px');
    const b = h.target('900px', '600px', {}, 'b');
    for (const e of [a, b]) e.addEventListener('click', () => clicks.push(e.id));
    const t = h.tour([{ id: 'one', title: 'One', text: 'x', attachTo: { element: a, on: 'right' }, ...${options} }, { id: 'two', title: 'Two', text: 'y' }, { id: 'three', text: 'z' }]);
    await t.start();
  })()`);
  const current = () => browser.run(`current.getCurrentStep()?.id ?? null`);

  await setup('{}');
  await browser.click(136, 122);
  await browser.click(936, 622);
  let clicks = await browser.run('clicks.join()');
  check('modal: clicks pass inside the opening and are blocked outside', clicks === 'a', clicks);

  await setup('{ canClickTarget: false }');
  await browser.click(136, 122);
  clicks = await browser.run('clicks.join()');
  check('canClickTarget: false blocks the target', clicks === '', clicks);

  await setup("{ advanceOn: { selector: '#a', event: 'click' } }");
  await browser.click(136, 122);
  check('advanceOn moves on after a real click', (await current()) === 'two', await current());

  await setup('{}');
  await browser.key('ArrowRight');
  const right = await current();
  await browser.key('ArrowLeft');
  check('left and right arrows move between steps', right === 'two' && (await current()) === 'one', right);
  await browser.key('Escape');
  check('Escape cancels', (await browser.run('current.isActive()')) === false);

  await setup('{}');
  await browser.run(`(() => { const x = document.createElement('button'); h.stage.append(x); x.focus(); })()`);
  await browser.key('ArrowRight');
  check('arrows are left to the page while its own control has focus', (await current()) === 'one', await current());

  await setup('{}');
  await browser.run(`(() => { current.steps[1].options.beforeShowPromise = () => new Promise(() => {}); current.next(); })()`);
  await browser.key('Escape');
  check('Escape works while a step is still waiting', (await browser.run('current.isActive()')) === false);

  await setup('{}');
  await browser.run(`current.options.keyboardNavigation = false; current.options.exitOnEsc = false`);
  await browser.key('ArrowRight');
  await browser.key('Escape');
  check('keyboardNavigation and exitOnEsc can be turned off', (await current()) === 'one' && (await browser.run('current.isActive()')));

  await browser.run(`h.reset(); window.outside = document.createElement('button'); outside.textContent = 'outside'; outside.id = 'outside'; h.stage.append(outside); outside.focus()`);
  await browser.run(`(async () => {
    const t = h.tour([{ title: 'Trap', text: 'x', attachTo: { element: h.target('100px', '300px'), on: 'right' } }]);
    await t.start();
  })()`);
  const focusedDialog = await browser.run(`document.activeElement.getAttribute('role') === 'dialog'`);
  const seen = new Set();
  let escaped = false;
  for (let i = 0; i < 7; i++) {
    await browser.key('Tab');
    const where = await browser.run(`h.bubble().contains(document.activeElement) ? document.activeElement.textContent : 'OUT ' + document.activeElement.id`);
    escaped ||= where.startsWith('OUT');
    seen.add(where);
  }
  await browser.key('Tab', true);
  await browser.shot(join(shots, '1280x800-focus.png'));
  check('focus starts on the dialog and Tab stays inside', focusedDialog && !escaped && seen.size === 3, [...seen].join());
  await browser.run('current.complete()');
  check('focus returns to where it was', (await browser.run('document.activeElement.id')) === 'outside');

  await browser.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await setup('{}');
  const still = await browser.run(`getComputedStyle(h.bubble().querySelector('.sx-content')).animationName`);
  check('prefers-reduced-motion turns the animation off', still === 'none', still);
  await browser.send('Emulation.setEmulatedMedia', { features: [] });

  await browser.run('h.reset()');
  await browser.viewport(390, 844, true);
  try {
    await browser.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, bottom: 34, left: 0, right: 0 } });
    const gap = await browser.run(`(async () => {
      h.reset();
      const t = h.tour([{ text: 'x'.repeat(10) + ' <br>'.repeat(60) }]);
      await t.start();
      const r = h.rect(h.bubble());
      return { top: r.top, bottom: innerHeight - r.bottom };
    })()`);
    check('real env(safe-area-inset-*) values are honoured', gap.top >= 54.5 && gap.bottom >= 41.5, JSON.stringify(gap));
    await browser.send('Emulation.setSafeAreaInsetsOverride', { insets: {} });
  } catch (error) {
    console.log(`SKIP  real safe-area emulation: ${error.message}`);
  }
}
