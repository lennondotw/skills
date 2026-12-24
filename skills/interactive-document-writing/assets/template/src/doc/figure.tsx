import { type JSX, Show } from "solid-js";
import { labels } from "./labels";

export type Wide = boolean | string | undefined;
/** `wide` fills the frame; `wide="right"` starts at the text and runs out to the right. */
export const wideAttribute = (wide: Wide) => (wide === "right" ? "right" : wide ? "" : undefined);

/**
 * Title above, content, caption below. Every chart, diagram and picture sits in one.
 * MDX fills in `lang` itself; an island passes it.
 */
export function Figure(
  props: {
    lang: string;
    title?: string;
    caption?: JSX.Element;
    wide?: Wide;
    /**
     * Adds the full-screen button. The content must hold one element with `data-zoom`, whose direct
     * child is an svg or img with `width` and `height` attributes.
     */
    expand?: boolean;
    children: JSX.Element;
  },
) {
  return (
    <figure data-wide={wideAttribute(props.wide)}>
      <Show when={props.title}>
        <div class="figure-title">{props.title}</div>
      </Show>
      {props.children}
      <Show when={props.caption || props.expand}>
        <div class="figure-foot">
          <Show when={props.caption}>
            <figcaption>{props.caption}</figcaption>
          </Show>
          <Show when={props.expand}>
            <button
              type="button"
              class="expand"
              data-expand=""
              aria-label={labels(props.lang).expand}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 14 14"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                aria-hidden="true"
              >
                <path d="M8.5 2H12v3.5M12 2L8 6M5.5 12H2V8.5M2 12l4-4" />
              </svg>
            </button>
          </Show>
        </div>
      </Show>
    </figure>
  );
}
