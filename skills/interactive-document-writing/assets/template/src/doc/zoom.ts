import { motionValue } from "motion";
import { coast, halt, springs, springTo } from "../motion";
import { labels } from "./labels";

interface View {
  x: number;
  y: number;
  scale: number;
}

const MAX_SCALE = 8;
/** Free space around a whole picture; the buttons sit in the vertical part. */
const INSET = { x: 24, y: 72 };
const icon = (path: string) =>
  `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="${path}"/></svg>`;

/** Opens a figure full screen. The picture itself travels there and back. */
export function setUpZoom() {
  document.addEventListener("click", (event) => {
    const trigger = (event.target as Element).closest("[data-expand], [data-zoom]");
    if (!trigger || getSelection()?.toString()) return;
    const figure = trigger.closest("figure")!;
    open(
      figure.querySelector<SVGSVGElement | HTMLImageElement>("[data-zoom] > :is(svg, img)")!,
      figure.querySelector<HTMLButtonElement>("[data-expand]")!,
    );
  });
}

function open(source: SVGSVGElement | HTMLImageElement, button: HTMLButtonElement) {
  const text = labels(document.documentElement.lang);
  const size = {
    width: Number(source.getAttribute("width")),
    height: Number(source.getAttribute("height")),
  };

  const dialog = document.createElement("dialog");
  dialog.className = "zoom";
  dialog.setAttribute(
    "aria-label",
    source.getAttribute("alt") ?? source.parentElement!.getAttribute("aria-label")!,
  );
  dialog.innerHTML = `
    <div class="zoom-stage"></div>
    <button type="button" class="zoom-close" data-act="close" aria-label="${text.close}">${
    icon("M3.5 3.5l9 9m0-9l-9 9")
  }</button>
    <div class="zoom-tools">
      <button type="button" data-act="out" aria-label="${text.zoomOut}">${icon("M3 8h10")}</button>
      <button type="button" data-act="reset" aria-label="${text.resetZoom}"><span data-percent></span></button>
      <button type="button" data-act="in" aria-label="${text.zoomIn}">${
    icon("M3 8h10M8 3v10")
  }</button>
    </div>`;
  const stage = dialog.querySelector<HTMLElement>(".zoom-stage")!;
  const percent = dialog.querySelector<HTMLElement>("[data-percent]")!;
  const picture = source.cloneNode(true) as SVGSVGElement | HTMLImageElement;
  picture.setAttribute(
    "style",
    `${source.getAttribute("style") ?? ""};width:${size.width}px;height:${size.height}px`,
  );
  stage.append(picture);

  const fromSource = (): View => {
    const rect = source.getBoundingClientRect();
    return { x: rect.left, y: rect.top, scale: rect.width / size.width };
  };
  /** The smallest scale and the one it opens at: actual size, or less if the window is too small. */
  const homeScale = () =>
    Math.min((innerWidth - INSET.x * 2) / size.width, (innerHeight - INSET.y * 2) / size.height, 1);
  /** Where an axis may rest: centred if the picture fits, otherwise its edges can come into view. */
  const limits = (length: number, available: number, inset: number) => {
    const overflow = length - (available - inset * 2);
    // The margin comes from the same inset as homeScale, so a picture at its smallest cannot move.
    if (overflow <= 0.5) return { min: (available - length) / 2, max: (available - length) / 2 };
    const margin = Math.min(inset + overflow, 72);
    return { min: available - margin - length, max: margin };
  };
  const limitsAt = (scale: number) => ({
    x: limits(size.width * scale, innerWidth, INSET.x),
    y: limits(size.height * scale, innerHeight, INSET.y),
  });
  const clamp = (value: number, { min, max }: { min: number; max: number; }) =>
    Math.min(Math.max(value, min), max);
  const clampScale = (scale: number) => clamp(scale, { min: homeScale(), max: MAX_SCALE });
  const settle = (view: View): View => {
    const scale = clampScale(view.scale);
    const range = limitsAt(scale);
    return { scale, x: clamp(view.x, range.x), y: clamp(view.y, range.y) };
  };
  const home = (): View => {
    const scale = homeScale();
    return {
      scale,
      x: (innerWidth - size.width * scale) / 2,
      y: (innerHeight - size.height * scale) / 2,
    };
  };

  const first = fromSource();
  const values = {
    x: motionValue(first.x),
    y: motionValue(first.y),
    scale: motionValue(first.scale),
  };
  const keys = ["x", "y", "scale"] as const;
  const current = (): View => ({ x: values.x.get(), y: values.y.get(), scale: values.scale.get() });
  /** Where the picture is heading, so that repeated key presses add up. */
  let goal = first;
  const draw = () => {
    const { x, y, scale } = current();
    picture.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    percent.textContent = `${Math.round(scale * 100)}%`;
  };
  for (const key of keys) values[key].on("change", draw);
  /** Follows a finger or wheel directly. `set` keeps the speed that a release needs. */
  const follow = (view: View) => {
    goal = view;
    for (const key of keys) {
      values[key].stop();
      values[key].set(view[key]);
    }
  };
  const animateTo = (view: View, speedY?: number) => {
    goal = view;
    return Promise.all([
      springTo(values.x, view.x, springs.surface),
      springTo(values.y, view.y, springs.surface, speedY),
      springTo(values.scale, view.scale, springs.surface),
    ]);
  };
  const zoomed = (factor: number, x: number, y: number, from = current()): View => {
    const scale = clampScale(from.scale * factor);
    const ratio = scale / from.scale;
    return { scale, x: x - (x - from.x) * ratio, y: y - (y - from.y) * ratio };
  };

  // On the way back the dialog is part of the page, so scrolling carries the picture together with
  // its destination and the spring only has to cover the distance between the two.
  let isClosing = false;
  let pageTop = 0;
  const close = () => {
    if (isClosing) return;
    isClosing = true;
    pageTop = scrollY;
    dialog.style.top = `${pageTop}px`;
    dialog.dataset.state = "closing";
    travelBack();
  };
  const travelBack = () => {
    const target = fromSource();
    target.y += scrollY - pageTop;
    animateTo(target).then(() => {
      // Reopened, or sent to a new place because the window was resized.
      if (!isClosing || goal !== target) return;
      source.style.opacity = "";
      dialog.close();
      dialog.remove();
      removeEventListener("resize", refit);
      button.focus({ preventScroll: true });
    });
  };
  const reopen = () => {
    isClosing = false;
    // Back to window coordinates at the same place on screen and the same speed.
    const speed = halt(values.y);
    values.y.jump(values.y.get() + pageTop - scrollY);
    dialog.style.top = "";
    dialog.dataset.state = "open";
    animateTo(home(), speed);
  };
  const zoomFromCentre = (factor: number) =>
    animateTo(settle(zoomed(factor, innerWidth / 2, innerHeight / 2, goal)));
  let smallest = homeScale();
  const refit = () => {
    const wasWhole = goal.scale <= smallest * 1.001;
    smallest = homeScale();
    if (isClosing) travelBack();
    else follow(wasWhole ? home() : settle(current()));
  };

  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener("click", (event) => {
    const act = (event.target as Element).closest<HTMLElement>("[data-act]")?.dataset.act;
    if (act === "close") close();
    if (act === "reset") animateTo(home());
    if (act === "in") zoomFromCentre(1.5);
    if (act === "out") zoomFromCentre(1 / 1.5);
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || isClosing) return;
    const pan = {
      ArrowLeft: [80, 0],
      ArrowRight: [-80, 0],
      ArrowUp: [0, 80],
      ArrowDown: [0, -80],
    }[event.key];
    if (pan) animateTo(settle({ ...goal, x: goal.x + pan[0]!, y: goal.y + pan[1]! }));
    else if (event.key === "+" || event.key === "=") zoomFromCentre(1.5);
    else if (event.key === "-") zoomFromCentre(1 / 1.5);
    else if (event.key === "0") animateTo(home());
    else return;
    event.preventDefault();
  });

  // A trackpad sends two-finger scrolling as wheel events, and a pinch as wheel with ctrlKey.
  dialog.addEventListener("wheel", (event) => {
    // While the picture travels back, the page underneath already scrolls again.
    if (isClosing) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : 1;
    const view = current();
    follow(settle(
      event.ctrlKey || event.metaKey
        ? zoomed(Math.exp(-event.deltaY * unit * 0.01), event.clientX, event.clientY)
        : { ...view, x: view.x - event.deltaX * unit, y: view.y - event.deltaY * unit },
    ));
  }, { passive: false });
  // Safari reports a trackpad pinch only through its own gesture events.
  let gestureStart = first;
  dialog.addEventListener("gesturestart", (event) => {
    event.preventDefault();
    gestureStart = current();
  });
  dialog.addEventListener("gesturechange", (event) => {
    event.preventDefault();
    const { scale, clientX, clientY } = event as Event & {
      scale: number;
      clientX: number;
      clientY: number;
    };
    if (!isClosing && pointers.size === 0) {
      follow(settle(zoomed(scale, clientX, clientY, gestureStart)));
    }
  });

  const isInside = (event: MouseEvent) => {
    const rect = picture.getBoundingClientRect();
    return event.clientX >= rect.left && event.clientX <= rect.right
      && event.clientY >= rect.top && event.clientY <= rect.bottom;
  };
  const pointers = new Map<number, { x: number; y: number; }>();
  let moved = 0;
  /** The dragged position before the edges resist it. */
  let free = first;
  /** Past an edge, the picture follows with growing resistance. */
  const resist = (value: number, range: { min: number; max: number; }) => {
    const inside = clamp(value, range);
    const past = value - inside;
    return inside + Math.sign(past) * 160 * (1 - 1 / (Math.abs(past) / 290 + 1));
  };
  stage.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    if (isClosing) {
      if (isInside(event)) reopen();
      return;
    }
    if (pointers.size === 0) moved = 0;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    free = current();
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener("pointermove", (event) => {
    const previous = pointers.get(event.pointerId);
    if (!previous || isClosing) return;
    const now = { x: event.clientX, y: event.clientY };
    moved += Math.hypot(now.x - previous.x, now.y - previous.y);
    if (pointers.size === 1) {
      free = { ...free, x: free.x + now.x - previous.x, y: free.y + now.y - previous.y };
      if (moved > 4) {
        const range = limitsAt(free.scale);
        follow({ scale: free.scale, x: resist(free.x, range.x), y: resist(free.y, range.y) });
      }
    } else {
      const other = [...pointers].find(([id]) => id !== event.pointerId)![1];
      const factor = Math.hypot(now.x - other.x, now.y - other.y)
        / Math.max(Math.hypot(previous.x - other.x, previous.y - other.y), 1);
      const next = zoomed(factor, (now.x + other.x) / 2, (now.y + other.y) / 2);
      free = {
        ...next,
        x: next.x + (now.x - previous.x) / 2,
        y: next.y + (now.y - previous.y) / 2,
      };
      follow(free);
    }
    pointers.set(event.pointerId, now);
  });
  const release = (event: PointerEvent) => {
    if (!pointers.delete(event.pointerId) || isClosing) return;
    free = current();
    if (pointers.size > 0) return;
    if (moved > 4) {
      const range = limitsAt(free.scale);
      coast(values.x, range.x.min, range.x.max);
      coast(values.y, range.y.min, range.y.max);
      goal = settle(free);
    } else if (event.type === "pointerup" && !isInside(event)) close();
  };
  stage.addEventListener("pointerup", release);
  stage.addEventListener("pointercancel", release);
  // A double click switches between the whole picture and a close-up of that spot.
  stage.addEventListener("dblclick", (event) => {
    if (isClosing || !isInside(event)) return;
    animateTo(
      goal.scale > homeScale() * 1.05 ? home() : settle(zoomed(2.5, event.clientX, event.clientY)),
    );
  });

  document.body.append(dialog);
  draw();
  dialog.showModal();
  source.style.opacity = "0";
  addEventListener("resize", refit);
  requestAnimationFrame(() => (dialog.dataset.state = "open"));
  animateTo(home());
}
