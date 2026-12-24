import { createSignal, onCleanup, onMount } from "solid-js";

/** The prerendered SVG uses the text column's width, then follows the real one. */
export function createWidth(initial = 676) {
  const [width, setWidth] = createSignal(initial);
  const [element, setElement] = createSignal<HTMLElement>();
  onMount(() => {
    const target = element();
    if (!target) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.round(entry!.contentRect.width))
    );
    observer.observe(target);
    onCleanup(() => observer.disconnect());
  });
  return [width, setElement] as const;
}
