import { For, Show } from "solid-js";

export interface Bar {
  label: string;
  /** Length of the filled part. */
  value: number;
  /** Where the filled part starts. Set it on each row to draw a waterfall or a running total. */
  from?: number;
  /** Where an outlined part ends: a P95, the high end of an estimate, or something undecided. */
  upTo?: number;
  /** Replaces the printed value, for example "0.20 / 0.32 s". */
  text?: string;
  note?: string;
  isKey?: boolean;
}

/** Horizontal bars in HTML: labels wrap, stay selectable and never shrink. */
export function BarChart(props: { title: string; unit?: string; data: Bar[]; caption?: string; }) {
  const end = (row: Bar) => (row.from ?? 0) + row.value;
  const max = () => Math.max(...props.data.map((row) => Math.max(end(row), row.upTo ?? 0)));
  const percent = (value: number) => `${(value / max()) * 100}%`;
  return (
    <figure class="chart">
      <div class="figure-title">{props.title}</div>
      <div class="bars">
        <For each={props.data}>
          {(row) => (
            <div class="bar-row" data-key={row.isKey ? "" : undefined}>
              <span class="bar-label">{row.label}</span>
              <div class="bar-track">
                <Show when={row.upTo}>
                  <div
                    class="bar-open"
                    style={{ left: percent(end(row)), width: percent(row.upTo! - end(row)) }}
                  />
                </Show>
                <Show when={row.value > 0}>
                  <div
                    class="bar"
                    style={{ left: percent(row.from ?? 0), width: percent(row.value) }}
                  />
                </Show>
              </div>
              <span class="bar-value">
                {row.text ?? `${row.value.toLocaleString("en-US")}${props.unit ?? ""}`}
              </span>
              <Show when={row.note}>
                <span class="bar-note">{row.note}</span>
              </Show>
            </div>
          )}
        </For>
      </div>
      <Show when={props.caption}>
        <figcaption>{props.caption}</figcaption>
      </Show>
    </figure>
  );
}
