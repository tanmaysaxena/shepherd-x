import { make, setAttrs } from './dom.ts';
import type { Step } from './step.ts';
import type { StepButton, StringOrFunction } from './types.ts';

let count = 0;

const value = (input: StringOrFunction | undefined): string => (typeof input === 'function' ? input() : (input ?? ''));

function fillText(node: HTMLElement, step: Step): void {
  let content = step.options.text;
  if (typeof content === 'function') content = content();
  if (content === undefined) return;
  if (typeof content === 'string') node.innerHTML = content;
  else if (Array.isArray(content)) {
    for (const part of content) {
      const paragraph = document.createElement('p');
      paragraph.innerHTML = part;
      node.append(paragraph);
    }
  } else node.append(content as HTMLElement);
}

function button(step: Step, config: StepButton): HTMLButtonElement {
  const element = make('button', `sx-button${config.secondary ? ' sx-button-secondary' : ''} ${config.classes ?? ''}`.trim());
  element.type = 'button';
  element.innerHTML = value(config.text);
  const label = value(config.label);
  if (label) element.setAttribute('aria-label', label);
  element.disabled = typeof config.disabled === 'function' ? config.disabled() : (config.disabled ?? false);
  setAttrs(element, config.attrs);
  element.addEventListener('click', () => {
    const { action } = config;
    if (typeof action === 'function') action.call(step.tour);
    else if (action) void step.tour[action]();
  });
  return element;
}

/** Builds the bubble of a step. It is not yet in the document. */
export function render(step: Step): { element: HTMLDivElement; arrow: HTMLDivElement | null } {
  const { options, tour } = step;
  const prefix = tour.classPrefix;
  const id = `sx-step-${++count}`;
  const element = make('div', `sx-element ${prefix}sx-element ${options.classes ?? ''}`.trim());
  element.id = id;
  element.tabIndex = -1;
  element.setAttribute('role', 'dialog');
  element.setAttribute(`data-${prefix}sx-step-id`, step.id);

  const arrow = options.arrow === false || !options.attachTo?.on ? null : make('div', 'sx-arrow');
  if (arrow) {
    arrow.setAttribute('aria-hidden', 'true');
    element.append(arrow);
  }
  const content = make('div', 'sx-content');
  element.append(content);

  const title = value(options.title);
  const cancel = options.cancelIcon?.enabled;
  if (title || cancel) {
    const header = make('header', 'sx-header');
    if (title) {
      const heading = make('h3', 'sx-title');
      heading.id = `${id}-title`;
      heading.innerHTML = title;
      header.append(heading);
      element.setAttribute('aria-labelledby', heading.id);
      element.classList.add('sx-has-title');
    }
    if (cancel) {
      const close = make('button', 'sx-cancel-icon');
      close.type = 'button';
      close.setAttribute('aria-label', options.cancelIcon?.label ?? 'Close tour');
      close.innerHTML = '<span aria-hidden="true">&times;</span>';
      setAttrs(close, options.cancelIcon?.attrs);
      close.addEventListener('click', () => void tour.cancel());
      header.append(close);
    }
    content.append(header);
  }
  if (!title) {
    const label = value(options.label).trim();
    if (label) element.setAttribute('aria-label', label);
  }

  if (options.text !== undefined) {
    const text = make('div', 'sx-text');
    text.id = `${id}-text`;
    fillText(text, step);
    content.append(text);
    element.setAttribute('aria-describedby', text.id);
  }

  if ((options.progress ?? tour.options.progress) && tour.steps.length > 1) {
    const current = tour.steps.indexOf(step);
    const progress = make('div', 'sx-progress');
    progress.setAttribute('role', 'img');
    progress.setAttribute('aria-label', `Step ${current + 1} of ${tour.steps.length}`);
    tour.steps.forEach((_, index) => progress.append(make('span', index === current ? 'sx-dot sx-dot-active' : 'sx-dot')));
    content.append(progress);
  }

  if (options.buttons?.length) {
    const footer = make('footer', 'sx-footer');
    for (const config of options.buttons) footer.append(button(step, config));
    content.append(footer);
  }

  return { element, arrow };
}
