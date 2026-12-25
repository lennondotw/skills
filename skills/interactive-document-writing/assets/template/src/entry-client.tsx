import { hydrate } from "solid-js/web";
import { setUpSectionBar } from "./doc/section-bar";
import { setUpSideLine } from "./doc/side-line";
import { setUpZoom } from "./doc/zoom";
import { islands } from "./islands";
import "./styles.css";

for (const element of document.querySelectorAll<HTMLElement>("[data-island]")) {
  const { island, islandId, props } = element.dataset;
  const Component = islands[island!];
  if (!Component) throw new Error(`Unknown island ${island}`);
  hydrate(() => <Component {...JSON.parse(props!)} />, element, { renderId: islandId });
}

setUpSectionBar();
setUpSideLine();
setUpZoom();

// Static HTML needs no islands for its small behaviours; copy buttons share one listener.
document.addEventListener("click", async (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>("[data-copy]");
  if (!button) return;
  const code = button.closest("figure")!.querySelector("code")!;
  try {
    await navigator.clipboard.writeText(code.innerText);
    button.dataset.copy = "done";
  } catch {
    // Some hosts deny clipboard access; select the code so the reader can copy it.
    getSelection()?.selectAllChildren(code);
    button.dataset.copy = "selected";
  }
  setTimeout(() => (button.dataset.copy = ""), 1600);
});

// Browsers keep the keyboard focus ring when the pointer presses the element that already has focus.
// Dropping focus first lets the press focus it again, this time without a ring.
document.addEventListener("pointerdown", (event) => {
  const focused = document.activeElement;
  if (focused?.matches(":focus-visible") && focused.contains(event.target as Node)) {
    (focused as HTMLElement | SVGElement).blur();
  }
}, { capture: true });
