import { For, type JSX, Show } from "solid-js";
import { labels } from "./labels";
import type { DocumentMeta } from "./meta";
import { splitUnbroken } from "./unbroken";

const Text = (props: { value: string; }) => (
  <For each={splitUnbroken(props.value)}>
    {(part, index) => (index() % 2 ? <span class="unbroken">{part}</span> : part)}
  </For>
);

export function Document(props: { meta: DocumentMeta; children: JSX.Element; }) {
  return (
    <main class="frame">
      <header class="masthead">
        <h1>
          <Text value={props.meta.title} />
        </h1>
        <div>
          <p class="summary">
            <Text value={props.meta.summary} />
          </p>
          <Show when={props.meta.facts?.length}>
            <ul class="facts">
              <For each={props.meta.facts}>
                {(fact) => (
                  <li>
                    <Text value={fact} />
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </div>
      </header>
      {/* entry-server replaces this with the section bar once the headings are known. */}
      {"@@SECTIONS@@"}
      <article class="prose">{props.children}</article>
    </main>
  );
}

/** One slim bar: the current section, and a list to jump to another. */
export function SectionBar(
  props: { lang: string; title: string; sections: { id: string; title: string; }[]; },
) {
  return (
    <nav class="section-bar" aria-label={labels(props.lang).contents}>
      {/* Slides in once the heading has left the screen; the heading itself is what gets read out. */}
      <span class="bar-title" aria-hidden="true">
        <span>
          <span>{props.title}</span>
          <i>/</i>
        </span>
      </span>
      <details>
        <summary>
          <span data-current="">{props.sections[0]!.title}</span>
          <svg
            width="12"
            height="12"
            viewBox="0 0 12 12"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            aria-hidden="true"
          >
            <path d="M2.5 4.5L6 8l3.5-3.5" />
          </svg>
        </summary>
        <ol>
          <For each={props.sections}>
            {(section) => (
              <li>
                <a href={`#${section.id}`}>{section.title}</a>
              </li>
            )}
          </For>
        </ol>
      </details>
      <span class="reading" />
    </nav>
  );
}
