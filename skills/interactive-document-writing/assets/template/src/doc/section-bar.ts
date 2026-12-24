import { motionValue } from "motion";
import { springs, springTo } from "../motion";

/** Keeps the bar's label on the current section, and opens and closes its list with a spring. */
export function setUpSectionBar() {
  const bar = document.querySelector<HTMLDetailsElement>(".section-bar details");
  if (!bar) return;
  const summary = bar.querySelector<HTMLElement>("summary")!;
  const chevron = summary.querySelector<SVGElement>("svg")!;
  const list = bar.querySelector<HTMLElement>("ol")!;
  const label = bar.querySelector<HTMLElement>("[data-current]")!;
  const links = [...bar.querySelectorAll<HTMLAnchorElement>("a")];
  const headings = links.map((link) =>
    document.getElementById(decodeURIComponent(link.hash.slice(1)))!
  );

  const update = () => {
    const line = innerHeight * 0.3;
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    const passed = headings.filter((heading) => heading.getBoundingClientRect().top <= line).length;
    const current = atEnd ? headings.length - 1 : Math.max(passed - 1, 0);
    if (label.textContent !== links[current]!.textContent) {
      label.textContent = links[current]!.textContent;
    }
    links.forEach((link, index) => link.toggleAttribute("aria-current", index === current));
  };
  update();
  addEventListener("scroll", update, { passive: true });
  addEventListener("resize", update);
  setUpTitle(bar.parentElement!.querySelector<HTMLElement>(".bar-title")!);

  const progress = motionValue(0);
  progress.on("change", (value) => {
    list.style.opacity = String(value);
    list.style.transform = `translateY(${(value - 1) * 10}px) scale(${0.97 + value * 0.03})`;
    chevron.style.rotate = `${value * 180}deg`;
  });
  let isOpen = false;
  const toggle = (next: boolean) => {
    if (isOpen === next) return;
    isOpen = next;
    // <details> hides its content at once, so it stays open until the list has left.
    if (next) bar.open = true;
    list.style.pointerEvents = next ? "" : "none";
    springTo(progress, next ? 1 : 0, springs.surface).then(() => {
      if (!isOpen) bar.open = false;
    });
  };
  summary.addEventListener("click", (event) => {
    event.preventDefault();
    toggle(!isOpen);
  });
  document.addEventListener("click", (event) => {
    const target = event.target as Element;
    if (!bar.contains(target) || target.closest("a")) toggle(false);
  });
  bar.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !isOpen) return;
    toggle(false);
    summary.focus();
  });
}

/** Shows "title / section" while the document's heading is off screen. */
function setUpTitle(slot: HTMLElement) {
  const text = slot.firstElementChild as HTMLElement;
  const shown = motionValue(0);
  let width = text.offsetWidth;
  const draw = () => {
    slot.style.width = `${shown.get() * width}px`;
    slot.style.opacity = String(shown.get());
  };
  shown.on("change", draw);
  addEventListener("resize", () => {
    width = text.offsetWidth;
    draw();
  });
  let isFirst = true;
  // The bar covers the top 46 px, so the heading counts as gone once it is behind the bar.
  new IntersectionObserver(([entry]) => {
    const target = entry!.isIntersecting ? 0 : 1;
    if (isFirst) shown.jump(target);
    else springTo(shown, target, springs.surface);
    isFirst = false;
  }, { rootMargin: "-46px 0px 0px" }).observe(document.querySelector(".masthead h1")!);
}
