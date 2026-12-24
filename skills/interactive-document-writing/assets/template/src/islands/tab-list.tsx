import { Tabs } from "@kobalte/core/tabs";
import { motionValue } from "motion";
import { createEffect, createSignal, For, on, onCleanup, onMount } from "solid-js";
import { springs, springTo } from "../motion";

/** The switch of a module. Use it inside Kobalte's <Tabs>; the selected pill slides between tabs. */
export function TabList(props: { label: string; names: string[]; selected: string; }) {
  let list!: HTMLDivElement;
  let pill!: HTMLSpanElement;
  const [isReady, setReady] = createSignal(false);
  const x = motionValue(0);
  const width = motionValue(0);
  const measure = () => {
    const tab = list.querySelector<HTMLElement>("[role=tab][aria-selected=true]")!;
    const box = tab.getBoundingClientRect();
    const origin = list.getBoundingClientRect();
    return { x: box.left - origin.left, y: box.top - origin.top, width: box.width };
  };
  onMount(() => {
    const draw = () => {
      pill.style.transform = `translateX(${x.get()}px)`;
      pill.style.width = `${width.get()}px`;
    };
    const place = () => {
      const to = measure();
      pill.style.top = `${to.y}px`;
      x.jump(to.x);
      width.jump(to.width);
      draw();
    };
    onCleanup(x.on("change", draw));
    onCleanup(width.on("change", draw));
    // The tabs moved because of layout, not because of a choice, so the pill does not travel.
    const observer = new ResizeObserver(place);
    observer.observe(list);
    onCleanup(() => observer.disconnect());
    place();
    setReady(true);
  });
  createEffect(on(() => props.selected, () => {
    // aria-selected updates in the same turn as the signal, so measure once that has settled.
    queueMicrotask(() => {
      const to = measure();
      const top = `${to.y}px`;
      // On a phone the tabs may wrap; the pill changes rows at once and slides within one.
      if (pill.style.top !== top) {
        pill.style.top = top;
        x.jump(to.x);
        width.jump(to.width);
        return;
      }
      springTo(x, to.x, springs.control);
      springTo(width, to.width, springs.control);
    });
  }, { defer: true }));
  return (
    <Tabs.List
      ref={list}
      class="tabs"
      aria-label={props.label}
      data-ready={isReady() ? "" : undefined}
    >
      <span ref={pill} class="tab-pill" aria-hidden="true" />
      <For each={props.names}>
        {(name) => <Tabs.Trigger class="tab" value={name}>{name}</Tabs.Trigger>}
      </For>
    </Tabs.List>
  );
}
