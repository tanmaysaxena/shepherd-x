// \0@oxc-project+runtime@0.163.0/helpers/esm/typeof.js
function _typeof(o) {
	"@babel/helpers - typeof";
	return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function(o) {
		return typeof o;
	} : function(o) {
		return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o;
	}, _typeof(o);
}
// \0@oxc-project+runtime@0.163.0/helpers/esm/toPrimitive.js
function toPrimitive(t, e) {
	if ("object" != _typeof(t) || !t) return t;
	var r;
	if ("undefined" != typeof Symbol && void 0 !== (r = t[Symbol.toPrimitive])) {
		var i = r.call(t, e || "default");
		if ("object" != _typeof(i)) return i;
		throw new TypeError("@@toPrimitive must return a primitive value.");
	}
	return ("string" === e ? String : Number)(t);
}
// \0@oxc-project+runtime@0.163.0/helpers/esm/toPropertyKey.js
function toPropertyKey(t) {
	var i = toPrimitive(t, "string");
	return "symbol" == _typeof(i) ? i : i + "";
}
// \0@oxc-project+runtime@0.163.0/helpers/esm/defineProperty.js
function _defineProperty(e, r, t) {
	return (r = toPropertyKey(r)) in e ? Object.defineProperty(e, r, {
		value: t,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[r] = t, e;
}
// src/events.ts
var Evented = class {
	constructor() {
		_defineProperty(this, "bindings", {});
	}
	on(event, handler, ctx, once = false) {
		var _this$bindings;
		((_this$bindings = this.bindings)[event] ?? (_this$bindings[event] = [])).push({
			handler,
			ctx,
			once
		});
		return this;
	}
	once(event, handler, ctx) {
		return this.on(event, handler, ctx, true);
	}
	/** Without a handler, removes every handler of the event. */
	off(event, handler) {
		const list = this.bindings[event];
		if (list) this.bindings[event] = handler ? list.filter((b) => b.handler !== handler) : [];
		return this;
	}
	trigger(event, ...args) {
		for (const binding of [...this.bindings[event] ?? []]) {
			if (binding.once) this.bindings[event] = this.bindings[event].filter((b) => b !== binding);
			try {
				binding.handler.apply(binding.ctx ?? this, args);
			} catch (error) {
				console.error(error);
			}
		}
		return this;
	}
};
/** Events of any tour; each payload carries `tour`. */
var globalEvents = new Evented();
// src/place.ts
var OPPOSITE = {
	top: "bottom",
	bottom: "top",
	left: "right",
	right: "left"
};
var AUTO_ORDER = [
	"bottom",
	"top",
	"right",
	"left"
];
var clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));
var right = (r) => r.x + r.width;
var bottom = (r) => r.y + r.height;
function inset(rect, by) {
	const dx = Math.min(by, rect.width / 2);
	const dy = Math.min(by, rect.height / 2);
	return {
		x: rect.x + dx,
		y: rect.y + dy,
		width: rect.width - 2 * dx,
		height: rect.height - 2 * dy
	};
}
/** The overlapping part of two rectangles, or null. A zero-size spot inside counts. */
function intersect(a, b) {
	const x = Math.max(a.x, b.x);
	const y = Math.max(a.y, b.y);
	const width = Math.min(right(a), right(b)) - x;
	const height = Math.min(bottom(a), bottom(b)) - y;
	return width < 0 || height < 0 ? null : {
		x,
		y,
		width,
		height
	};
}
function overlaps(a, b) {
	return a.x < right(b) && right(a) > b.x && a.y < bottom(b) && bottom(a) > b.y;
}
/** Free room on each side of the anchor, along the axis that side uses. */
function room(bounds, anchor, offset) {
	return {
		top: anchor.y - offset - bounds.y,
		bottom: bottom(bounds) - bottom(anchor) - offset,
		left: anchor.x - offset - bounds.x,
		right: right(bounds) - right(anchor) - offset
	};
}
function place(input) {
	const { viewport, size } = input;
	const offset = input.offset ?? 12;
	const bounds = inset(viewport, input.padding ?? 8);
	const width = Math.min(size.width, bounds.width);
	const height = Math.min(size.height, bounds.height);
	const anchor = input.target ? intersect(input.target, viewport) : null;
	const centred = {
		mode: "center",
		side: null,
		edge: null,
		x: bounds.x + (bounds.width - width) / 2,
		y: bounds.y + (bounds.height - height) / 2,
		width,
		height,
		maxHeight: bounds.height,
		arrow: null
	};
	if (!anchor) return centred;
	let placement = input.placement ?? null;
	let arrowWanted = true;
	if (placement === null) {
		if (!overlaps(centred, anchor)) return centred;
		placement = "auto";
		arrowWanted = false;
	}
	const [name, alignment] = placement.split("-");
	const space = room(bounds, anchor, offset);
	const need = (side) => side === "top" || side === "bottom" ? size.height : width;
	const fits = (side) => space[side] >= need(side);
	const bySlack = (sides) => [...sides].sort((a, b) => space[b] - need(b) - (space[a] - need(a)));
	let order;
	if (name === "auto") order = bySlack(AUTO_ORDER);
	else if (input.flip === false) order = [name];
	else {
		const across = name === "top" || name === "bottom" ? ["right", "left"] : ["bottom", "top"];
		order = [
			name,
			OPPOSITE[name],
			...bySlack(across)
		];
	}
	const side = order.find(fits) ?? (input.flip === false && name !== "auto" ? name : null);
	if (!side) return sheet(input, bounds, anchor, offset);
	const vertical = side === "top" || side === "bottom";
	let x;
	let y;
	if (vertical) {
		x = alignment === "start" ? anchor.x : alignment === "end" ? right(anchor) - width : anchor.x + (anchor.width - width) / 2;
		x = clamp(x + (input.crossOffset ?? 0), bounds.x, right(bounds) - width);
		y = side === "top" ? anchor.y - offset - height : bottom(anchor) + offset;
		y = clamp(y, bounds.y, bottom(bounds) - height);
	} else {
		y = alignment === "start" ? anchor.y : alignment === "end" ? bottom(anchor) - height : anchor.y + (anchor.height - height) / 2;
		y = clamp(y + (input.crossOffset ?? 0), bounds.y, bottom(bounds) - height);
		x = side === "left" ? anchor.x - offset - width : right(anchor) + offset;
		x = clamp(x, bounds.x, right(bounds) - width);
	}
	let arrow = null;
	if (arrowWanted) {
		const length = vertical ? width : height;
		const pad = Math.min(input.arrowPadding ?? 16, length / 2);
		const centre = vertical ? anchor.x + anchor.width / 2 - x : anchor.y + anchor.height / 2 - y;
		arrow = {
			side: OPPOSITE[side],
			offset: clamp(centre, pad, length - pad)
		};
	}
	return {
		mode: "anchored",
		side,
		edge: null,
		x,
		y,
		width,
		height,
		maxHeight: bounds.height,
		arrow
	};
}
/** No side holds the bubble: dock it to a screen edge, away from the target if at all possible. */
function sheet(input, bounds, anchor, offset) {
	const { viewport, size } = input;
	const space = room(bounds, anchor, offset);
	const portrait = viewport.height >= viewport.width;
	const banner = () => {
		const natural = Math.min(input.sheetHeight ?? size.height, bounds.height);
		const least = Math.min(160, natural, bounds.height);
		let edge;
		let height;
		if (space.bottom >= natural) [edge, height] = ["bottom", natural];
		else if (space.top >= natural) [edge, height] = ["top", natural];
		else if (Math.max(space.bottom, space.top) >= least) {
			edge = space.bottom >= space.top ? "bottom" : "top";
			height = space[edge];
		} else return null;
		const y = edge === "bottom" ? bottom(bounds) - height : bounds.y;
		return docked(edge, {
			x: bounds.x,
			y,
			width: bounds.width,
			height
		}, height);
	};
	const sideWidth = Math.min(bounds.width, clamp(bounds.width * .45, 260, 360));
	const panel = (edge, width) => {
		return docked(edge, {
			x: edge === "right" ? right(bounds) - width : bounds.x,
			y: bounds.y,
			width,
			height: bounds.height
		}, bounds.height);
	};
	const column = () => {
		const least = Math.min(220, bounds.width);
		if (space.right >= least) return panel("right", Math.min(sideWidth, space.right));
		if (space.left >= least) return panel("left", Math.min(sideWidth, space.left));
		return null;
	};
	const clear = portrait ? banner() ?? column() : column() ?? banner();
	if (clear) return clear;
	if (!portrait) return panel("right", sideWidth);
	const height = Math.min(input.sheetHeight ?? size.height, Math.max(160, bounds.height * .5), bounds.height);
	return docked("bottom", {
		x: bounds.x,
		y: bottom(bounds) - height,
		width: bounds.width,
		height
	}, height);
}
function docked(edge, rect, maxHeight) {
	return {
		mode: "sheet",
		side: null,
		edge,
		...rect,
		maxHeight,
		arrow: null
	};
}
// src/dom.ts
function resolveElement(value) {
	const found = typeof value === "function" ? value() : value;
	if (!found) return null;
	if (typeof found !== "string") return found;
	try {
		return document.querySelector(found);
	} catch {
		console.warn(`shepherd-x: invalid selector "${found}"`);
		return null;
	}
}
function isElement(target) {
	return typeof Element !== "undefined" && target instanceof Element;
}
/** The target's visible rectangle: elements are cropped by the scroll containers around them. */
function visibleRect(target) {
	const box = target.getBoundingClientRect();
	let rect = {
		x: box.x,
		y: box.y,
		width: box.width,
		height: box.height
	};
	if (!isElement(target)) return rect;
	if (!target.isConnected || target.getClientRects().length === 0) return null;
	let position = getComputedStyle(target).position;
	for (let parent = target.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
		if (position === "fixed" || parent === document.documentElement) break;
		const style = getComputedStyle(parent);
		const applies = position !== "absolute" || style.position !== "static";
		if (applies && (style.overflowX !== "visible" || style.overflowY !== "visible")) {
			const clip = parent.getBoundingClientRect();
			rect = intersect(rect, {
				x: clip.x,
				y: clip.y,
				width: clip.width,
				height: clip.height
			});
			if (!rect) return null;
		}
		if (applies) position = style.position;
	}
	return rect;
}
function reducedMotion() {
	return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}
function make(tag, className) {
	const element = document.createElement(tag);
	element.className = className;
	return element;
}
function setAttrs(element, attrs) {
	for (const [name, value] of Object.entries(attrs ?? {})) if (![
		"type",
		"onclick",
		"class",
		"aria-label"
	].includes(name.toLowerCase())) element.setAttribute(name, String(value));
}
var FOCUSABLE = "a[href],area[href],button,input,select,textarea,iframe,summary,[tabindex],[contenteditable]:not([contenteditable=\"false\"])";
function focusables(root) {
	return [...root.matches(FOCUSABLE) ? [root] : [], ...root.querySelectorAll(FOCUSABLE)].filter((e) => !e.hasAttribute("disabled") && e.tabIndex >= 0 && e.getClientRects().length > 0);
}
// src/render.ts
var count$2 = 0;
var value = (input) => typeof input === "function" ? input() : input ?? "";
function fillText(node, step) {
	let content = step.options.text;
	if (typeof content === "function") content = content();
	if (content === void 0) return;
	if (typeof content === "string") node.innerHTML = content;
	else if (Array.isArray(content)) for (const part of content) {
		const paragraph = document.createElement("p");
		paragraph.innerHTML = part;
		node.append(paragraph);
	}
	else node.append(content);
}
function button(step, config) {
	const element = make("button", `sx-button${config.secondary ? " sx-button-secondary" : ""} ${config.classes ?? ""}`.trim());
	element.type = "button";
	element.innerHTML = value(config.text);
	const label = value(config.label);
	if (label) element.setAttribute("aria-label", label);
	element.disabled = typeof config.disabled === "function" ? config.disabled() : config.disabled ?? false;
	setAttrs(element, config.attrs);
	element.addEventListener("click", () => {
		const { action } = config;
		if (typeof action === "function") action.call(step.tour);
		else if (action) step.tour[action]();
	});
	return element;
}
/** Builds the bubble of a step. It is not yet in the document. */
function render(step) {
	const { options, tour } = step;
	const prefix = tour.classPrefix;
	const id = `sx-step-${++count$2}`;
	const element = make("div", `sx-element ${prefix}sx-element ${options.classes ?? ""}`.trim());
	element.id = id;
	element.tabIndex = -1;
	element.setAttribute("role", "dialog");
	element.setAttribute(`data-${prefix}sx-step-id`, step.id);
	const arrow = options.arrow === false || !options.attachTo?.on ? null : make("div", "sx-arrow");
	if (arrow) {
		arrow.setAttribute("aria-hidden", "true");
		element.append(arrow);
	}
	const content = make("div", "sx-content");
	element.append(content);
	const title = value(options.title);
	const cancel = options.cancelIcon?.enabled;
	if (title || cancel) {
		const header = make("header", "sx-header");
		if (title) {
			const heading = make("h3", "sx-title");
			heading.id = `${id}-title`;
			heading.innerHTML = title;
			header.append(heading);
			element.setAttribute("aria-labelledby", heading.id);
			element.classList.add("sx-has-title");
		}
		if (cancel) {
			const close = make("button", "sx-cancel-icon");
			close.type = "button";
			close.setAttribute("aria-label", options.cancelIcon?.label ?? "Close tour");
			close.innerHTML = "<span aria-hidden=\"true\">&times;</span>";
			setAttrs(close, options.cancelIcon?.attrs);
			close.addEventListener("click", () => void tour.cancel());
			header.append(close);
		}
		content.append(header);
	}
	if (!title) {
		const label = value(options.label).trim();
		if (label) element.setAttribute("aria-label", label);
	}
	if (options.text !== void 0) {
		const text = make("div", "sx-text");
		text.id = `${id}-text`;
		fillText(text, step);
		content.append(text);
		element.setAttribute("aria-describedby", text.id);
	}
	if ((options.progress ?? tour.options.progress) && tour.steps.length > 1) {
		const current = tour.steps.indexOf(step);
		const progress = make("div", "sx-progress");
		progress.setAttribute("role", "img");
		progress.setAttribute("aria-label", `Step ${current + 1} of ${tour.steps.length}`);
		tour.steps.forEach((_, index) => progress.append(make("span", index === current ? "sx-dot sx-dot-active" : "sx-dot")));
		content.append(progress);
	}
	if (options.buttons?.length) {
		const footer = make("footer", "sx-footer");
		for (const config of options.buttons) footer.append(button(step, config));
		content.append(footer);
	}
	return {
		element,
		arrow
	};
}
// src/step.ts
var OVERLAY_PADDING = 6;
var OVERLAY_RADIUS = 8;
var count$1 = 0;
var warned = false;
var Step = class extends Evented {
	constructor(tour, options = {}) {
		super();
		_defineProperty(this, "tour", void 0);
		_defineProperty(this, "id", void 0);
		_defineProperty(this, "options", {});
		_defineProperty(
			this,
			/** The bubble, once shown. null after destroy. */
			"el",
			void 0
		);
		_defineProperty(
			this,
			/** The attachTo element, when it is an element. */
			"target",
			void 0
		);
		_defineProperty(this, "spot", null);
		_defineProperty(this, "highlights", []);
		_defineProperty(this, "arrowEl", null);
		_defineProperty(this, "opened", false);
		_defineProperty(this, "whenBound", []);
		_defineProperty(this, "undo", []);
		_defineProperty(this, "own", void 0);
		this.tour = tour;
		this.own = options;
		this.id = options.id ?? `step-${++count$1}`;
		this.apply(options);
	}
	apply(options) {
		const defaults = this.tour.options.defaultStepOptions ?? {};
		const classes = [defaults.classes, options.classes].filter(Boolean).join(" ");
		this.options = {
			...defaults,
			...options
		};
		if (classes) this.options.classes = classes;
		if (defaults.positionOptions || options.positionOptions) this.options.positionOptions = {
			...defaults.positionOptions,
			...options.positionOptions
		};
		for (const [event, handler] of this.whenBound) this.off(event, handler);
		this.whenBound = Object.entries(this.options.when ?? {}).map(([event, handler]) => [event, handler.bind(this)]);
		for (const [event, handler] of this.whenBound) this.on(event, handler);
	}
	getTour() {
		return this.tour;
	}
	getElement() {
		return this.el;
	}
	getTarget() {
		return this.target;
	}
	isOpen() {
		return this.opened;
	}
	show() {
		return this.tour.show(this);
	}
	hide() {
		if (!this.opened) return;
		this.trigger("before-hide");
		this.opened = false;
		this.release();
		if (this.el) this.el.hidden = true;
		if (!this.tour.switching) this.tour.modal?.hide();
		this.trigger("hide");
		this.tour.stepHidden(this);
	}
	cancel() {
		this.tour.cancel();
		this.trigger("cancel");
	}
	complete() {
		this.tour.complete();
		this.trigger("complete");
	}
	destroy() {
		this.hide();
		this.el?.remove();
		this.el = null;
		this.target = null;
		this.trigger("destroy");
	}
	updateStepOptions(options) {
		this.own = {
			...this.own,
			...options
		};
		if (options.id) this.id = options.id;
		this.apply(this.own);
		if (this.opened) {
			this.release();
			this.mount();
		}
	}
	/** Used by the tour: resolves beforeShowPromise, then puts the step on screen. */
	async open(stale) {
		this.trigger("before-show");
		const { beforeShowPromise } = this.options;
		if (beforeShowPromise) {
			try {
				await beforeShowPromise();
			} catch (error) {
				console.error(error);
			}
			if (stale()) return;
		}
		if (this.opened) this.release();
		this.opened = true;
		this.mount();
		this.trigger("show");
	}
	mount() {
		const { options, tour } = this;
		this.spot = resolveElement(options.attachTo?.element);
		this.target = isElement(this.spot) ? this.spot : null;
		this.highlights = (options.extraHighlights ?? []).flatMap((selector) => {
			try {
				return [...document.querySelectorAll(selector)];
			} catch {
				console.warn(`shepherd-x: invalid selector "${selector}"`);
				return [];
			}
		});
		this.mark();
		this.el?.remove();
		const { element, arrow } = render(this);
		this.el = element;
		this.arrowEl = arrow;
		element.setAttribute("aria-modal", String(Boolean(tour.options.useModalOverlay && options.canClickTarget === false)));
		tour.stepsContainer.append(element);
		if (!warned && !getComputedStyle(element).getPropertyValue("--sx-css")) {
			warned = true;
			console.warn("shepherd-x: the stylesheet (shepherd-x.css) is not loaded");
		}
		if (this.target && options.scrollToHandler) options.scrollToHandler(this.target);
		else if (this.target && options.scrollTo) {
			const how = options.scrollTo === true ? {
				block: "center",
				inline: "nearest"
			} : { ...options.scrollTo };
			if (reducedMotion()) how.behavior = "auto";
			this.target.scrollIntoView(how);
		}
		this.listen();
		this.position(true);
		element.focus({ preventScroll: true });
	}
	listen() {
		const advance = this.options.advanceOn;
		if (!advance) return;
		const handler = (event) => {
			if (!(event.target instanceof Element) || !event.target.closest(advance.selector)) return;
			setTimeout(() => {
				if (this.opened) this.tour.next();
			});
		};
		document.addEventListener(advance.event, handler, true);
		this.undo.push(() => document.removeEventListener(advance.event, handler, true));
	}
	classNames() {
		const prefix = this.tour.classPrefix;
		const base = [`${prefix}sx-enabled`, `${prefix}sx-target`];
		if (this.options.canClickTarget === false) base.push("sx-target-click-disabled");
		const extra = this.highlights.map((element) => ({
			element,
			names: base
		}));
		if (!this.target) return extra;
		const own = [...base, ...this.options.highlightClass?.split(/\s+/).filter(Boolean) ?? []];
		return [...extra, {
			element: this.target,
			names: own
		}];
	}
	mark() {
		const attribute = `data-${this.tour.classPrefix}sx-step-id`;
		for (const { element, names } of this.classNames()) {
			const added = names.filter((name) => !element.classList.contains(name));
			element.classList.add(...added);
			element.setAttribute(attribute, this.id);
			this.undo.push(() => {
				element.classList.remove(...added);
				element.removeAttribute(attribute);
			});
		}
	}
	release() {
		for (const undo of this.undo.splice(0)) undo();
	}
	/** Elements the step tracks, for resize observation. */
	watched() {
		return [
			this.el,
			this.target,
			...this.highlights
		].filter(isElement);
	}
	currentSpot() {
		if (isElement(this.spot) && !this.spot.isConnected) {
			const next = resolveElement(this.options.attachTo?.element);
			if (next && next !== this.spot) {
				this.release();
				this.spot = next;
				this.target = isElement(next) ? next : null;
				this.mark();
				this.listen();
			}
		}
		return this.spot;
	}
	/** A string that changes whenever the step has to be laid out again. */
	signature(viewport) {
		const spot = this.currentSpot();
		return `${[
			viewport,
			spot && visibleRect(spot),
			...this.highlights.map(visibleRect)
		].map((r) => r ? [
			r.x,
			r.y,
			r.width,
			r.height
		].map(Math.round).join(",") : "-").join(";")};${this.el?.offsetWidth},${this.el?.offsetHeight},${this.el?.querySelector(".sx-text")?.scrollHeight}`;
	}
	/** Lays out the overlay openings, the bubble and its arrow. */
	position(glide = false) {
		const el = this.el;
		if (!el || !this.opened) return;
		const { options, tour } = this;
		const spot = this.currentSpot();
		const seen = spot ? visibleRect(spot) : null;
		const viewport = tour.viewportRect();
		const target = seen && intersect(seen, viewport) ? seen : null;
		const padding = options.modalOverlayOpeningPadding ?? OVERLAY_PADDING;
		const modal = tour.modal;
		if (modal) {
			const radius = options.modalOverlayOpeningRadius ?? OVERLAY_RADIUS;
			const holes = [target, ...this.highlights.map(visibleRect)].filter((r) => r !== null).map((r) => ({
				x: r.x - padding + (options.modalOverlayOpeningXOffset ?? 0),
				y: r.y - padding + (options.modalOverlayOpeningYOffset ?? 0),
				width: r.width + 2 * padding,
				height: r.height + 2 * padding,
				radius
			}));
			modal.update(holes, options.canClickTarget !== false, glide);
		}
		const settings = options.positionOptions ?? {};
		const gap = typeof settings.offset === "number" ? { mainAxis: settings.offset } : settings.offset ?? {};
		const margin = settings.padding ?? 8;
		const scrolled = el.querySelector(".sx-text")?.scrollTop ?? 0;
		el.classList.remove("sx-sheet");
		Object.assign(el.style, {
			left: "0px",
			top: "0px",
			width: "",
			height: "",
			maxHeight: "",
			maxWidth: ""
		});
		const origin = el.getBoundingClientRect();
		const ratio = el.offsetWidth ? origin.width / el.offsetWidth : 1;
		const scale = Math.abs(ratio - 1) < .01 ? 1 : ratio;
		el.style.maxWidth = `${Math.max(0, viewport.width - 2 * margin) / scale}px`;
		const input = {
			viewport,
			target,
			size: {
				width: el.offsetWidth * scale,
				height: el.offsetHeight * scale
			},
			placement: options.attachTo?.on ?? null,
			offset: (this.arrowEl ? 12 : 8) + (modal ? padding : 0) + (gap.mainAxis ?? 0),
			crossOffset: gap.crossAxis ?? 0,
			padding: margin,
			flip: settings.flip ?? true
		};
		const arrowPadding = typeof options.arrow === "object" ? options.arrow.padding : void 0;
		if (arrowPadding !== void 0) input.arrowPadding = Math.max(16, arrowPadding);
		let result = place(input);
		if (result.mode === "sheet") {
			el.classList.add("sx-sheet");
			el.style.width = el.style.maxWidth = `${result.width / scale}px`;
			result = place({
				...input,
				sheetHeight: el.offsetHeight * scale
			});
			el.style.width = el.style.maxWidth = `${result.width / scale}px`;
			el.style.height = `${result.height / scale}px`;
		}
		el.style.maxHeight = `${result.maxHeight / scale}px`;
		el.style.left = `${(result.x - origin.x) / scale}px`;
		el.style.top = `${(result.y - origin.y) / scale}px`;
		el.dataset.sxMode = result.mode;
		el.dataset.sxSide = result.side ?? result.edge ?? "";
		const text = el.querySelector(".sx-text");
		if (text) {
			text.scrollTop = scrolled;
			if (text.scrollHeight > text.clientHeight + 1) text.tabIndex = 0;
			else text.removeAttribute("tabindex");
		}
		const arrow = this.arrowEl;
		if (arrow) {
			arrow.hidden = !result.arrow;
			if (result.arrow) {
				const { side, offset } = result.arrow;
				arrow.dataset.sxSide = side;
				const across = side === "top" || side === "bottom";
				arrow.style.left = across ? `${offset / scale}px` : "";
				arrow.style.top = across ? "" : `${offset / scale}px`;
			}
		}
	}
};
// src/holes.ts
var n = (value) => Math.round(value * 100) / 100;
/** SVG path data for a rectangle with rounded corners. */
function roundedRect({ x, y, width, height, radius }) {
	const max = Math.min(width, height) / 2;
	const r = (value) => n(Math.max(0, Math.min(value ?? 0, max)));
	const each = typeof radius === "number" ? {
		topLeft: radius,
		topRight: radius,
		bottomLeft: radius,
		bottomRight: radius
	} : radius;
	const [tl, tr, br, bl] = [
		r(each.topLeft),
		r(each.topRight),
		r(each.bottomRight),
		r(each.bottomLeft)
	];
	return `M${n(x + tl)},${n(y)}H${n(x + width - tr)}A${tr},${tr} 0 0 1 ${n(x + width)},${n(y + tr)}V${n(y + height - br)}A${br},${br} 0 0 1 ${n(x + width - br)},${n(y + height)}H${n(x + bl)}A${bl},${bl} 0 0 1 ${n(x)},${n(y + height - bl)}V${n(y + tl)}A${tl},${tl} 0 0 1 ${n(x + tl)},${n(y)}Z`;
}
/**
* Splits `area` minus all `holes` into rectangles that do not overlap. These take
* the clicks, so a click inside any opening reaches the page. Holes may overlap.
*/
function blockers(area, holes) {
	const cuts = (start, end, values) => [.../* @__PURE__ */ new Set([
		start,
		end,
		...values.filter((v) => v > start && v < end)
	])].sort((a, b) => a - b);
	const xs = cuts(area.x, area.x + area.width, holes.flatMap((h) => [h.x, h.x + h.width]));
	const ys = cuts(area.y, area.y + area.height, holes.flatMap((h) => [h.y, h.y + h.height]));
	const out = [];
	for (let row = 0; row < ys.length - 1; row++) {
		const top = ys[row];
		const height = ys[row + 1] - top;
		let open = null;
		for (let col = 0; col < xs.length - 1; col++) {
			const left = xs[col];
			const width = xs[col + 1] - left;
			const cx = left + width / 2;
			const cy = top + height / 2;
			if (holes.some((h) => cx > h.x && cx < h.x + h.width && cy > h.y && cy < h.y + h.height)) open = null;
			else if (open) open.width += width;
			else out.push(open = {
				x: left,
				y: top,
				width,
				height
			});
		}
	}
	return out;
}
// src/overlay.ts
var SVG = "http://www.w3.org/2000/svg";
var GLIDE_MS = 260;
var count = 0;
function svg(tag, attrs) {
	const element = document.createElementNS(SVG, tag);
	for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
	return element;
}
/**
* The dimmed layer. An SVG mask draws the rounded openings; a separate invisible
* path covers everything else and takes the clicks (masks do not affect hit tests).
*/
var Overlay = class {
	constructor(container, prefix) {
		_defineProperty(this, "element", void 0);
		_defineProperty(this, "root", void 0);
		_defineProperty(this, "openings", void 0);
		_defineProperty(this, "blocker", void 0);
		_defineProperty(this, "shown", []);
		_defineProperty(this, "frame", 0);
		const id = `sx-mask-${++count}-${Math.random().toString(36).slice(2, 7)}`;
		this.element = document.createElement("div");
		this.element.className = `sx-modal-overlay-container ${prefix}sx-modal-overlay-container`;
		this.element.setAttribute("aria-hidden", "true");
		this.root = svg("svg", {
			class: "sx-overlay",
			width: "100%",
			height: "100%"
		});
		const defs = svg("defs", {});
		const mask = svg("mask", {
			id,
			maskUnits: "userSpaceOnUse",
			x: "0",
			y: "0",
			width: "100%",
			height: "100%"
		});
		this.openings = svg("path", {
			class: "sx-openings",
			fill: "black",
			"fill-rule": "nonzero"
		});
		mask.append(svg("rect", {
			x: "0",
			y: "0",
			width: "100%",
			height: "100%",
			fill: "white"
		}), this.openings);
		defs.append(mask);
		this.blocker = svg("path", {
			class: "sx-blocker",
			fill: "transparent"
		});
		this.root.append(defs, svg("rect", {
			class: "sx-dim",
			x: "0",
			y: "0",
			width: "100%",
			height: "100%",
			mask: `url(#${id})`
		}), this.blocker);
		this.element.append(this.root);
		container.append(this.element);
	}
	/**
	* @param holes openings in viewport coordinates
	* @param clickable false lets no click through, not even inside an opening
	* @param glide animate from the previous openings
	*/
	update(holes, clickable, glide) {
		cancelAnimationFrame(this.frame);
		this.element.hidden = false;
		const box = this.root.getBoundingClientRect();
		const scale = this.root.clientWidth ? box.width / this.root.clientWidth : 1;
		const local = holes.map((h) => ({
			x: (h.x - box.x) / scale,
			y: (h.y - box.y) / scale,
			width: h.width / scale,
			height: h.height / scale,
			radius: h.radius
		}));
		const area = {
			x: 0,
			y: 0,
			width: box.width / scale,
			height: box.height / scale
		};
		this.blocker.setAttribute("d", blockers(area, clickable ? local : []).map((r) => `M${r.x},${r.y}h${r.width}v${r.height}h${-r.width}Z`).join(""));
		const from = this.shown[0];
		const draw = (list) => {
			this.shown = list;
			this.openings.setAttribute("d", list.map(roundedRect).join(""));
		};
		if (!glide || !from || !local[0] || reducedMotion()) return draw(local);
		const to = local[0];
		const start = performance.now();
		const step = (now) => {
			const t = Math.min(1, Math.max(0, (now - start) / GLIDE_MS));
			const ease = 1 - (1 - t) ** 3;
			const mix = (a, b) => a + (b - a) * ease;
			const first = {
				x: mix(from.x, to.x),
				y: mix(from.y, to.y),
				width: mix(from.width, to.width),
				height: mix(from.height, to.height),
				radius: to.radius
			};
			draw(t < 1 ? [first] : local);
			if (t < 1) this.frame = requestAnimationFrame(step);
		};
		step(start);
	}
	hide() {
		cancelAnimationFrame(this.frame);
		this.element.hidden = true;
	}
	destroy() {
		cancelAnimationFrame(this.frame);
		this.element.remove();
		this.shown = [];
	}
};
// src/tour.ts
/** The tour that is running, or null. */
var activeTour = null;
var Tour = class extends Evented {
	constructor(options = {}) {
		super();
		_defineProperty(this, "options", void 0);
		_defineProperty(this, "steps", []);
		_defineProperty(this, "id", void 0);
		_defineProperty(
			this,
			/** Empty, or the classPrefix option followed by "-". */
			"classPrefix",
			void 0
		);
		_defineProperty(this, "currentStep", void 0);
		_defineProperty(this, "focusedElBeforeOpen", null);
		_defineProperty(
			this,
			/** The overlay, while a tour with useModalOverlay runs. */
			"modal",
			null
		);
		_defineProperty(this, "active", false);
		_defineProperty(this, "sequence", 0);
		_defineProperty(this, "confirming", false);
		_defineProperty(
			this,
			/** True while one step replaces another: the overlay stays up. */
			"switching",
			false
		);
		_defineProperty(this, "probe", null);
		_defineProperty(this, "teardown", []);
		_defineProperty(this, "stopWaiting", null);
		_defineProperty(this, "untracking", null);
		this.options = {
			exitOnEsc: true,
			keyboardNavigation: true,
			...options
		};
		this.classPrefix = options.classPrefix ? `${options.classPrefix}-` : "";
		this.id = `${options.tourName ?? "tour"}--${options.id ?? Math.random().toString(36).slice(2, 10)}`;
		if (options.steps) this.addSteps(options.steps);
	}
	get stepsContainer() {
		return this.options.stepsContainer ?? document.body;
	}
	addStep(options, index) {
		let step;
		if (options instanceof Step) {
			step = options;
			step.tour = this;
		} else step = new Step(this, options);
		if (index === void 0) this.steps.push(step);
		else this.steps.splice(index, 0, step);
		return step;
	}
	addSteps(steps = []) {
		for (const step of steps) this.addStep(step);
		return this;
	}
	removeStep(id) {
		const step = this.getById(id);
		if (!step) return;
		const current = this.currentStep === step;
		step.destroy();
		this.steps.splice(this.steps.indexOf(step), 1);
		if (!current) return;
		this.currentStep = void 0;
		if (!this.active) return;
		if (this.steps.length) this.show(0);
		else this.end("cancel");
	}
	getById(id) {
		return this.steps.find((step) => step.id === id);
	}
	getCurrentStep() {
		return this.currentStep;
	}
	isActive() {
		return this.active;
	}
	start() {
		if (activeTour && activeTour !== this) activeTour.end("cancel");
		this.activate(true);
		return this.show(0);
	}
	next() {
		if (!this.active) return Promise.resolve();
		const index = this.currentStep ? this.steps.indexOf(this.currentStep) : -1;
		if (index >= this.steps.length - 1) {
			this.complete();
			return Promise.resolve();
		}
		return this.show(index + 1);
	}
	back() {
		const index = this.currentStep ? this.steps.indexOf(this.currentStep) : -1;
		return this.active && index > 0 ? this.show(index - 1, false) : Promise.resolve();
	}
	async show(key = 0, forward = true) {
		const index = typeof key === "number" ? key : key instanceof Step ? this.steps.indexOf(key) : this.steps.findIndex((s) => s.id === key);
		if (index < 0 || index >= this.steps.length) return;
		this.activate(false);
		this.stopWaiting?.();
		const token = ++this.sequence;
		const stale = () => token !== this.sequence;
		const previous = this.currentStep;
		let missing = false;
		for (let i = index; i >= 0 && i < this.steps.length; i += forward ? 1 : -1) {
			const step = this.steps[i];
			if (step.options.showOn && !step.options.showOn()) continue;
			const wanted = step.options.attachTo?.element;
			if (wanted && step.options.waitForElement && !resolveElement(wanted)) {
				previous?.hide();
				await this.waitFor(step);
				if (stale()) return;
			}
			if (wanted && step.options.skipMissingElement && !resolveElement(wanted)) {
				missing = true;
				continue;
			}
			this.switching = true;
			previous?.hide();
			this.switching = false;
			if (stale()) return;
			this.currentStep = step;
			await step.open(stale);
			if (stale() || !step.isOpen()) return;
			this.track(step);
			this.emit("show", {
				step,
				previous
			});
			return;
		}
		if (forward) this.complete();
		else if (missing) this.end("cancel");
	}
	async cancel() {
		if (!this.active || this.confirming) return;
		const { confirmCancel, confirmCancelMessage } = this.options;
		if (confirmCancel) {
			this.confirming = true;
			try {
				let answer = typeof confirmCancel === "function" ? confirmCancel() : window.confirm(confirmCancelMessage ?? "Are you sure you want to stop the tour?");
				if (typeof answer !== "boolean") answer = await answer;
				if (!answer) return;
			} finally {
				this.confirming = false;
			}
		}
		this.end("cancel");
	}
	complete() {
		this.end("complete");
	}
	hide() {
		this.currentStep?.hide();
	}
	/** Creates the overlay. start() does this when useModalOverlay is set. */
	setupModal() {
		this.modal ?? (this.modal = new Overlay(this.options.modalContainer ?? document.body, this.classPrefix));
		this.modal.hide();
	}
	/** Called by a step that has just been hidden. */
	stepHidden(step) {
		this.untrack();
		this.emit("hide", { step });
	}
	/** The part of the page that is visible and clear of safe-area insets. */
	viewportRect() {
		const visual = window.visualViewport;
		const seen = visual ? {
			x: visual.offsetLeft,
			y: visual.offsetTop,
			width: visual.width,
			height: visual.height
		} : {
			x: 0,
			y: 0,
			width: document.documentElement.clientWidth,
			height: window.innerHeight
		};
		if (!this.probe) return seen;
		const style = getComputedStyle(this.probe);
		const [top, right, bottom, left] = [
			style.paddingTop,
			style.paddingRight,
			style.paddingBottom,
			style.paddingLeft
		].map((v) => parseFloat(v) || 0);
		return intersect(seen, {
			x: left,
			y: top,
			width: window.innerWidth - left - right,
			height: window.innerHeight - top - bottom
		}) ?? seen;
	}
	emit(event, payload = {}) {
		this.trigger(event, {
			...payload,
			tour: this
		});
		globalEvents.trigger(event, {
			...payload,
			tour: this
		});
	}
	activate(starting) {
		const fresh = !this.active;
		if (fresh) {
			this.active = true;
			activeTour = this;
			this.focusedElBeforeOpen = document.activeElement;
			this.probe = make("div", "sx-safe-probe");
			document.body.append(this.probe);
			if (this.options.useModalOverlay) this.setupModal();
			const onKey = (event) => this.onKey(event);
			document.addEventListener("keydown", onKey);
			this.teardown.push(() => document.removeEventListener("keydown", onKey));
		}
		if (starting) this.emit("start");
		if (fresh) this.emit("active");
	}
	end(reason) {
		if (!this.active) return;
		const index = this.currentStep ? this.steps.indexOf(this.currentStep) : -1;
		this.sequence++;
		this.active = false;
		this.stopWaiting?.();
		this.currentStep?.hide();
		for (const step of this.steps) step.destroy();
		this.untrack();
		for (const undo of this.teardown.splice(0)) undo();
		this.modal?.destroy();
		this.modal = null;
		this.probe?.remove();
		this.probe = null;
		this.currentStep = void 0;
		if (activeTour === this) activeTour = null;
		const before = this.focusedElBeforeOpen;
		this.focusedElBeforeOpen = null;
		if (before?.isConnected) before.focus?.({ preventScroll: true });
		this.emit(reason, { index });
		this.emit("inactive");
	}
	waitFor(step) {
		return new Promise((resolve) => {
			const done = () => {
				observer.disconnect();
				clearInterval(poll);
				clearTimeout(limit);
				this.stopWaiting = null;
				resolve();
			};
			const check = () => {
				if (resolveElement(step.options.attachTo?.element)) done();
			};
			const observer = new MutationObserver(check);
			observer.observe(document.documentElement, {
				childList: true,
				subtree: true,
				attributes: true
			});
			const poll = setInterval(check, 100);
			const limit = setTimeout(done, step.options.waitForElement);
			this.stopWaiting = done;
		});
	}
	untrack() {
		this.untracking?.();
		this.untracking = null;
	}
	/** Keeps the open step in place while the page moves under it. */
	track(step) {
		this.untrack();
		let last = step.signature(this.viewportRect());
		let frame = 0;
		const check = () => {
			if (!step.isOpen()) return;
			if (step.signature(this.viewportRect()) === last) return;
			step.position();
			last = step.signature(this.viewportRect());
		};
		const tick = () => {
			check();
			frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);
		const force = () => {
			last = "";
		};
		const windowEvents = ["resize", "orientationchange"];
		for (const name of windowEvents) window.addEventListener(name, force);
		window.addEventListener("scroll", check, {
			capture: true,
			passive: true
		});
		window.visualViewport?.addEventListener("resize", force);
		window.visualViewport?.addEventListener("scroll", check);
		const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(check);
		for (const element of step.watched()) observer?.observe(element);
		this.untracking = () => {
			cancelAnimationFrame(frame);
			for (const name of windowEvents) window.removeEventListener(name, force);
			window.removeEventListener("scroll", check, { capture: true });
			window.visualViewport?.removeEventListener("resize", force);
			window.visualViewport?.removeEventListener("scroll", check);
			observer?.disconnect();
		};
	}
	onKey(event) {
		if (event.defaultPrevented) return;
		if (event.key === "Escape") {
			if (!this.options.exitOnEsc) return;
			event.preventDefault();
			this.cancel();
			return;
		}
		const step = this.currentStep;
		if (!step?.isOpen() || !step.el) return;
		if (event.key === "Tab") return this.trapFocus(event, step);
		if (!this.options.keyboardNavigation || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		const from = event.target;
		if (!(from === document.body || from === document.documentElement || from !== null && step.el.contains(from)) || from.closest("input,textarea,select,[contenteditable]:not([contenteditable=\"false\"])")) return;
		if (event.key === "ArrowRight") {
			event.preventDefault();
			this.next();
		} else if (event.key === "ArrowLeft") {
			event.preventDefault();
			this.back();
		}
	}
	trapFocus(event, step) {
		const own = focusables(step.el);
		const target = step.getTarget();
		const list = target && step.options.canClickTarget !== false ? [...own, ...focusables(target)] : own;
		const current = document.activeElement;
		const inside = current === step.el || current !== null && list.includes(current);
		if (!this.modal && !inside) return;
		event.preventDefault();
		if (!list.length) return step.el.focus();
		const at = current ? list.indexOf(current) : -1;
		list[event.shiftKey ? at <= 0 ? list.length - 1 : at - 1 : (at + 1) % list.length].focus();
	}
};
// src/index.ts
/** Shepherd-shaped namespace object, with events of any tour. */
var ShepherdX = {
	Tour,
	Step,
	get activeTour() {
		return activeTour;
	},
	on(event, handler, ctx) {
		globalEvents.on(event, handler, ctx);
	},
	once(event, handler, ctx) {
		globalEvents.once(event, handler, ctx);
	},
	off(event, handler) {
		globalEvents.off(event, handler);
	}
};
export { Step, Tour, activeTour, ShepherdX as default, place };
