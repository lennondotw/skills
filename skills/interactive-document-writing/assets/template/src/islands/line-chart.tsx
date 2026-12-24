import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";
import { motionValue } from "motion";
import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount } from "solid-js";
import { springs, springTo } from "../motion";
import { createWidth } from "./use-width";

interface Props {
  title: string;
  xLabel: string;
  yLabel: string;
  unit?: string;
  series: { name: string; points: [number, number][]; }[];
  caption?: string;
}

const HEIGHT = 320;
const PAD = { top: 16, right: 0, bottom: 44 };
const DASH = [undefined, "6 4", "2 3", "10 4 2 4"];

/** Series differ in both colour and dash, so the chart reads without colour. */
export function LineChart(props: Props) {
  const [width, setElement] = createWidth();
  const [hover, setHover] = createSignal<number>();
  const xs = createMemo(() =>
    [...new Set(props.series.flatMap((s) => s.points.map((p) => p[0])))].sort((a, b) => a - b)
  );
  const y = createMemo(() =>
    scaleLinear([0, Math.max(...props.series.flatMap((s) => s.points.map((p) => p[1])))], [
      HEIGHT - PAD.bottom,
      PAD.top,
    ]).nice(5)
  );
  // The widest tick label starts at the text edge, and the plot ends at the other one.
  const left = createMemo(() =>
    Math.max(...y().ticks(5).map((tick) => tick.toLocaleString("en-US").length)) * 7.3 + 14
  );
  const x = createMemo(() => scaleLinear([xs()[0]!, xs().at(-1)!], [left(), width() - PAD.right]));
  const path = createMemo(() => line<[number, number]>((p) => x()(p[0]), (p) => y()(p[1])));
  // The cursor appears where the pointer is, then slides from point to point.
  let cursor!: SVGLineElement;
  const cursorX = motionValue(0);
  onMount(() =>
    onCleanup(
      cursorX.on("change", (value) => cursor.setAttribute("transform", `translate(${value} 0)`)),
    )
  );
  createEffect(on(hover, (value, previous) => {
    if (value === undefined) return;
    if (previous === undefined) cursorX.jump(x()(value));
    else springTo(cursorX, x()(value), springs.pointer);
  }, { defer: true }));
  const at = () => hover() ?? xs().at(-1)!;
  const valueAt = (points: [number, number][]) => points.find((p) => p[0] === at())?.[1];
  const move = (event: PointerEvent & { currentTarget: SVGSVGElement; }) => {
    const target = x().invert(event.clientX - event.currentTarget.getBoundingClientRect().left);
    setHover(
      xs().reduce((
        best,
        value,
      ) => (Math.abs(value - target) < Math.abs(best - target) ? value : best)),
    );
  };
  const step = (event: KeyboardEvent) => {
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!direction) return;
    event.preventDefault();
    setHover(xs()[Math.min(Math.max(xs().indexOf(at()) + direction, 0), xs().length - 1)]);
  };
  return (
    <figure class="chart" ref={setElement}>
      <div class="figure-title">{props.title}</div>
      {/* The legend doubles as the readout, so nothing covers the data. */}
      <div class="legend" aria-live="polite">
        <span class="legend-x">{props.xLabel} {at()}</span>
        <For each={props.series}>
          {(series, i) => (
            <span style={{ "--series": `var(--data-${i() + 1})` }}>
              <svg width="18" height="8" aria-hidden="true">
                <line
                  x2="18"
                  y1="4"
                  y2="4"
                  stroke="var(--series)"
                  stroke-width="2"
                  stroke-dasharray={DASH[i()]}
                />
              </svg>
              {series.name}{" "}
              <b>
                {valueAt(series.points)?.toLocaleString("en-US") ?? "–"}
                {valueAt(series.points) === undefined ? "" : props.unit}
              </b>
            </span>
          )}
        </For>
      </div>
      <svg
        width="100%"
        height={HEIGHT}
        viewBox={`0 0 ${width()} ${HEIGHT}`}
        role="img"
        tabindex="0"
        aria-label={`${props.title}. ${props.yLabel} / ${props.xLabel}`}
        onPointerMove={move}
        onPointerLeave={() => setHover(undefined)}
        onKeyDown={step}
      >
        <For each={y().ticks(5)}>
          {(tick) => (
            <g>
              <line
                x1={left()}
                x2={width() - PAD.right}
                y1={y()(tick)}
                y2={y()(tick)}
                class={tick === 0 ? "axis" : "grid"}
              />
              <text x={left() - 10} y={y()(tick) + 4} text-anchor="end" class="tick">
                {tick.toLocaleString("en-US")}
              </text>
            </g>
          )}
        </For>
        <line x1={left()} x2={left()} y1={PAD.top} y2={HEIGHT - PAD.bottom} class="axis" />
        <line
          x1={width() - PAD.right}
          x2={width() - PAD.right}
          y1={PAD.top}
          y2={HEIGHT - PAD.bottom}
          class="grid"
        />
        <For each={x().ticks(Math.max(2, Math.floor(width() / 110)))}>
          {(tick) => (
            <text
              x={x()(tick)}
              y={HEIGHT - PAD.bottom + 20}
              text-anchor={x()(tick) > width() - 16 ? "end" : "middle"}
              class="tick"
            >
              {tick.toLocaleString("en-US")}
            </text>
          )}
        </For>
        <text
          x={(left() + width() - PAD.right) / 2}
          y={HEIGHT - 4}
          text-anchor="middle"
          class="axis-label"
        >
          {props.xLabel}
        </text>
        <line
          ref={cursor}
          y1={PAD.top}
          y2={HEIGHT - PAD.bottom}
          class="cursor"
          opacity={hover() === undefined ? 0 : 1}
        />
        <For each={props.series}>
          {(series, i) => (
            <g style={{ "--series": `var(--data-${i() + 1})` }}>
              <path
                d={path()(series.points) ?? ""}
                fill="none"
                stroke="var(--series)"
                stroke-width="2"
                stroke-dasharray={DASH[i()]}
                stroke-linejoin="round"
              />
              <For each={series.points}>
                {(point) => (
                  <circle
                    cx={x()(point[0])}
                    cy={y()(point[1])}
                    r="3"
                    class="point"
                    data-active={hover() === point[0] ? "" : undefined}
                    fill="var(--series)"
                  />
                )}
              </For>
            </g>
          )}
        </For>
      </svg>
      <figcaption>{props.yLabel}{props.caption ? ` · ${props.caption}` : ""}</figcaption>
    </figure>
  );
}
