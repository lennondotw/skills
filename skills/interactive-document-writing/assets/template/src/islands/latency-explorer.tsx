import { scaleLinear } from "d3-scale";
import { type MotionValue, motionValue } from "motion";
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  on,
  onCleanup,
  onMount,
  Show,
} from "solid-js";
import { springs, springTo } from "../motion";
import { createWidth } from "./use-width";

interface Props {
  lang: string;
  title: string;
  /** In milliseconds. The time axis is fixed, so a bar never slips from under the pointer. */
  max: number;
  target: number;
  /** `parallel` starts a stage together with the one above it. */
  stages: { name: string; p50: number; p95: number; parallel?: boolean; }[];
  caption?: string;
}

/** Add a table here for another document language. */
const text = {
  en: {
    within: "Within target",
    was: "was",
    target: "Target",
    slower: (share: string) => `slower than ${share}`,
    reset: "Reset",
    parallel: "runs in parallel with the stage above",
    help:
      "Drag the end of a bar to change its median, the thin line to change its slow case, or the bar itself to run it in parallel with the stage above. Point at the distribution to see where those requests spent their time.",
  },
};

const SAMPLES = 6000;
const ROW = 52;
const BAR = { top: 24, height: 18 };
const PLOT = { gap: 20, labels: 48, height: 120, axis: 28 };
const BIN = 6;
const STEP = 10;

/** The same draws on every render, so the server and the browser agree and a drag changes only what it touches. */
function normals(seed: number) {
  let state = seed;
  const random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  return Float64Array.from(
    { length: SAMPLES },
    () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random()),
  );
}

/** A number that springs, readable as a signal. */
function createSpring(initial: number): [() => number, MotionValue<number>] {
  const value = motionValue(initial);
  const [get, set] = createSignal(initial);
  onMount(() => onCleanup(value.on("change", set)));
  return [get, value];
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
const ms = (value: number) => `${Math.round(value).toLocaleString("en-US")} ms`;
const seconds = (value: number) => `${(value / 1000).toFixed(2)} s`;
const percent = (share: number) => `${(share * 100).toFixed(share > 0.995 && share < 1 ? 1 : 0)}%`;

/** Lays stages out one after another. An overlap of 1 starts a stage together with the one above. */
function layOut(durations: number[], overlaps: number[]) {
  let start = 0;
  let end = 0;
  const starts = durations.map((duration, i) => {
    start = end - overlaps[i]! * (end - start);
    end = Math.max(end, start + duration);
    return start;
  });
  return { starts, end };
}

/** Median and slow case of each stage, and the spread of the total that follows from them. */
export function LatencyExplorer(props: Props) {
  const t = text[props.lang.split("-")[0] as keyof typeof text];
  if (!t) throw new Error(`LatencyExplorer has no text for "${props.lang}"`);
  const [width, setElement] = createWidth();
  const x = createMemo(() => scaleLinear([0, props.max], [0, width()]));

  const draws = props.stages.map((_, i) => normals(i + 1));
  const stages = props.stages.map((stage) => {
    const [p50, p50Value] = createSpring(stage.p50);
    const [p95, p95Value] = createSpring(stage.p95);
    const [overlap, overlapValue] = createSpring(stage.parallel ? 1 : 0);
    const [parallel, setParallel] = createSignal(!!stage.parallel);
    return { p50, p50Value, p95, p95Value, overlap, overlapValue, parallel, setParallel };
  });
  const [target, targetValue] = createSpring(props.target);

  const simulate = (
    shape: { p50: number; p95: number; overlap: number; }[],
    visit: (total: number, starts: number[], durations: number[]) => void,
  ) => {
    // A log-normal with the given median and 95th percentile.
    const sigma = shape.map((s) => Math.log(s.p95 / s.p50) / 1.645);
    const overlaps = shape.map((s) => s.overlap);
    for (let n = 0; n < SAMPLES; n++) {
      const durations = shape.map((s, i) => s.p50 * Math.exp(sigma[i]! * draws[i]![n]!));
      const { starts, end } = layOut(durations, overlaps);
      visit(end, starts, durations);
    }
  };
  const summarize = (shape: { p50: number; p95: number; overlap: number; }[]) => {
    const totals = new Float64Array(SAMPLES);
    let n = 0;
    simulate(shape, (total) => (totals[n++] = total));
    totals.sort();
    return totals;
  };
  const shareBelow = (totals: Float64Array, limit: number) => {
    const index = totals.findIndex((total) => total > limit);
    return (index < 0 ? SAMPLES : index) / SAMPLES;
  };
  const at = (totals: Float64Array, share: number) => totals[Math.floor(share * SAMPLES)]!;

  const shape = () => stages.map((s) => ({ p50: s.p50(), p95: s.p95(), overlap: s.overlap() }));
  const totals = createMemo(() => summarize(shape()));
  const original = summarize(
    props.stages.map((s) => ({ p50: s.p50, p95: s.p95, overlap: s.parallel ? 1 : 0 })),
  );
  const isChanged = createMemo(() =>
    target() !== props.target
    || stages.some((s, i) => {
      const from = props.stages[i]!;
      return s.p50() !== from.p50 || s.p95() !== from.p95
        || s.overlap() !== (from.parallel ? 1 : 0);
    })
  );

  // While the reader points at the distribution, the bars become those requests.
  const [probe, setProbe] = createSignal<number>();
  const [isProbing, setIsProbing] = createSignal(false);
  const [blend, blendValue] = createSpring(0);
  const slice = createMemo(() => {
    const time = probe();
    if (time === undefined || !isProbing()) return undefined;
    const starts = stages.map(() => 0);
    const durations = stages.map(() => 0);
    const near = props.max * 0.012;
    let count = 0;
    simulate(shape(), (total, sampleStarts, sampleDurations) => {
      if (Math.abs(total - time) > near) return;
      count++;
      for (let i = 0; i < starts.length; i++) {
        starts[i]! += sampleStarts[i]!;
        durations[i]! += sampleDurations[i]!;
      }
    });
    if (count === 0) return undefined;
    return { starts: starts.map((s) => s / count), durations: durations.map((d) => d / count) };
  });
  // Few requests are very slow, so their average jumps from one point to the next. The bars spring.
  const probed = props.stages.map(() => {
    const [start, startValue] = createSpring(0);
    const [duration, durationValue] = createSpring(0);
    return { start, startValue, duration, durationValue };
  });
  createEffect(on(slice, (next) => {
    if (!next) return;
    probed.forEach((bar, i) => {
      // Nothing of the previous position is visible before the bars start to change.
      if (blendValue.get() === 0) {
        bar.startValue.jump(next.starts[i]!);
        bar.durationValue.jump(next.durations[i]!);
      } else {
        springTo(bar.startValue, next.starts[i]!, springs.control);
        springTo(bar.durationValue, next.durations[i]!, springs.control);
      }
    });
  }, { defer: true }));
  const bars = createMemo(() => {
    const now = shape();
    const { starts } = layOut(now.map((s) => s.p50), now.map((s) => s.overlap));
    const amount = blend();
    return now.map((s, i) => {
      const start = mix(starts[i]!, probed[i]!.start(), amount);
      const end = mix(starts[i]! + s.p50, probed[i]!.start() + probed[i]!.duration(), amount);
      return { start, end, tail: mix(starts[i]! + s.p95, end, amount) };
    });
  });
  const point = (event: PointerEvent & { currentTarget: Element; }) => {
    const left = event.currentTarget.getBoundingClientRect().left;
    const time = clamp(
      x().invert(event.clientX - left),
      totals()[0]!,
      Math.min(totals()[SAMPLES - 1]!, props.max),
    );
    setProbe(time);
    if (!isProbing()) {
      setIsProbing(true);
      springTo(blendValue, 1, springs.surface);
    }
  };
  const stopPointing = () => {
    if (!isProbing()) return;
    setIsProbing(false);
    springTo(blendValue, 0, springs.surface);
  };

  // Dragging. The value follows the pointer directly; only the release of a whole bar springs.
  const [held, setHeld] = createSignal<string>();
  const drag = (
    id: string,
    read: () => number,
    write: (value: number, distance: number) => void,
    release?: (distance: number) => void,
  ) => ({
    onPointerDown: (event: PointerEvent & { currentTarget: SVGElement; }) => {
      if (event.button !== 0 || held()) return;
      const element = event.currentTarget;
      const from = read();
      const startX = event.clientX;
      let distance = 0;
      element.setPointerCapture(event.pointerId);
      stopPointing();
      setHeld(id);
      const move = (e: PointerEvent) => {
        if (e.pointerId !== event.pointerId) return;
        distance = Math.max(distance, Math.abs(e.clientX - startX));
        write(from + x().invert(e.clientX - startX), distance);
      };
      const end = (e: PointerEvent) => {
        if (e.pointerId !== event.pointerId) return;
        element.removeEventListener("pointermove", move);
        element.removeEventListener("lostpointercapture", end);
        setHeld(undefined);
        release?.(distance);
      };
      element.addEventListener("pointermove", move);
      element.addEventListener("lostpointercapture", end);
    },
  });
  const byKey = (read: () => number, write: (value: number) => void) => (event: KeyboardEvent) => {
    const steps = {
      ArrowLeft: -STEP,
      ArrowDown: -STEP,
      ArrowRight: STEP,
      ArrowUp: STEP,
      PageDown: -10 * STEP,
      PageUp: 10 * STEP,
    }[event.key];
    if (steps === undefined) return;
    event.preventDefault();
    write(read() + steps);
  };
  const round = (value: number) => Math.round(value / STEP) * STEP;
  const setP50 = (i: number, spread: number) => (value: number) => {
    const p50 = clamp(round(value), STEP, props.max);
    stages[i]!.p50Value.jump(p50);
    stages[i]!.p95Value.jump(Math.max(round(p50 * spread), p50 + STEP));
  };
  const setP95 = (i: number) => (value: number) =>
    stages[i]!.p95Value.jump(clamp(round(value), stages[i]!.p50() + STEP, 2 * props.max));
  const setTarget = (value: number) => targetValue.jump(clamp(round(value), 10 * STEP, props.max));
  const setParallel = (i: number, isParallel: boolean) => {
    stages[i]!.setParallel(isParallel);
    springTo(stages[i]!.overlapValue, isParallel ? 1 : 0, springs.control);
  };
  /** How far a whole bar can travel: from the end of the work above it to the start of the last stage. */
  const travel = (i: number) => {
    const above = shape().slice(0, i);
    const { starts, end } = layOut(above.map((s) => s.p50), above.map((s) => s.overlap));
    return { start: starts.at(-1)!, end };
  };
  const reset = () => {
    props.stages.forEach((stage, i) => {
      springTo(stages[i]!.p50Value, stage.p50, springs.control);
      springTo(stages[i]!.p95Value, stage.p95, springs.control);
      setParallel(i, !!stage.parallel);
    });
    springTo(targetValue, props.target, springs.control);
  };

  const plotTop = props.stages.length * ROW + PLOT.gap;
  const base = plotTop + PLOT.labels + PLOT.height;
  const height = base + PLOT.axis;
  const count = (values: Float64Array) => {
    const bins = new Array<number>(Math.floor(width() / BIN)).fill(0);
    for (const value of values) {
      const bin = Math.floor(x()(value) / BIN);
      if (bin < bins.length) bins[bin]!++;
    }
    return bins;
  };
  const originalBins = createMemo(() => count(original));
  const bins = createMemo(() => count(totals()));
  const y = createMemo(() =>
    scaleLinear([0, Math.max(...originalBins(), ...bins())], [0, PLOT.height])
  );
  const columns = (isWithin: boolean) =>
    bins().map((value, i) => {
      if (value === 0 || (x().invert((i + 0.5) * BIN) <= target()) !== isWithin) return "";
      const top = Math.max(y()(value), 1).toFixed(1);
      return `M${i * BIN} ${base}v-${top}h${BIN - 2}v${top}z`;
    }).join("");
  const outline = createMemo(() =>
    `M0 ${base}${
      originalBins().map((value) => `V${(base - y()(value)).toFixed(1)}h${BIN}`).join("")
    }`
  );
  const share = (time: number) => shareBelow(totals(), time);
  const label = (time: number, room: number) => {
    const left = x()(Math.min(time, props.max));
    return left + room > width() ? { x: left - 8, "text-anchor": "end" as const } : { x: left + 8 };
  };

  return (
    <figure class="chart explorer" ref={setElement}>
      <div class="figure-title">{props.title}</div>
      <div class="explorer-readout">
        <For
          each={[
            {
              name: "P50",
              value: () => seconds(at(totals(), 0.5)),
              was: seconds(at(original, 0.5)),
            },
            {
              name: "P95",
              value: () => seconds(at(totals(), 0.95)),
              was: seconds(at(original, 0.95)),
            },
            {
              name: t.within,
              value: () => percent(share(target())),
              was: percent(shareBelow(original, props.target)),
            },
          ]}
        >
          {(item) => (
            <div>
              <span>{item.name}</span>
              <b>{item.value()}</b>
              <small data-shown={isChanged() ? "" : undefined}>{t.was} {item.was}</small>
            </div>
          )}
        </For>
      </div>
      <svg
        width="100%"
        height={height}
        viewBox={`0 0 ${width()} ${height}`}
        role="group"
        aria-label={props.title}
      >
        <For each={x().ticks(Math.max(2, Math.floor(width() / 110)))}>
          {(tick) => (
            <g>
              <line x1={x()(tick)} x2={x()(tick)} y1="0" y2={base} class="grid" />
              <text
                x={x()(tick)}
                y={base + 20}
                text-anchor={tick === 0 ? "start" : x()(tick) > width() - 16 ? "end" : "middle"}
                class="tick"
              >
                {tick / 1000} s
              </text>
            </g>
          )}
        </For>
        <For each={props.stages}>
          {(stage, i) => {
            const own = stages[i()]!;
            const bar = () => bars()[i()]!;
            const top = i() * ROW;
            const left = () => x()(bar().start);
            const end = () => x()(bar().end);
            const tail = () => Math.min(x()(bar().tail), width());
            // The handle leaves most of a short bar free, so the bar itself can still be dragged.
            const inner = () => Math.min(13, Math.max((end() - left()) / 3, 3));
            const middle = top + BAR.top + BAR.height / 2;
            const isHeld = (part: string) => held() === `${part}${i()}`;
            return (
              <g>
                <text x="0" y={top + 14} class="stage-name">{stage.name}</text>
                <text x={width()} y={top + 14} text-anchor="end" class="stage-value">
                  <Show when={isProbing()} fallback={`${ms(own.p50())} · P95 ${ms(own.p95())}`}>
                    <tspan class="stage-probed">{ms(round(bar().end - bar().start))}</tspan>
                  </Show>
                </text>
                <line x1={end()} x2={tail()} y1={middle} y2={middle} class="tail" />
                <g
                  class="body"
                  data-held={isHeld("body") ? "" : undefined}
                  data-movable={i() > 0 ? "" : undefined}
                  {...(i() > 0
                    ? {
                      role: "switch",
                      tabindex: 0,
                      "aria-label": `${stage.name}: ${t.parallel}`,
                      onKeyDown: (event: KeyboardEvent) => {
                        if (event.key !== "Enter" && event.key !== " ") return;
                        event.preventDefault();
                        setParallel(i(), !own.parallel());
                      },
                      ...drag(
                        `body${i()}`,
                        () =>
                          layOut(shape().map((s) => s.p50), shape().map((s) => s.overlap))
                            .starts[i()]!,
                        (value, distance) => {
                          // A click stays a click; past this distance the bar follows the pointer.
                          if (distance < 4) return;
                          const room = travel(i());
                          own.overlapValue.jump(
                            clamp((room.end - value) / (room.end - room.start), 0, 1),
                          );
                        },
                        (distance) =>
                          setParallel(i(), distance < 4 ? !own.parallel() : own.overlap() > 0.5),
                      ),
                    }
                    : {})}
                  aria-checked={i() > 0 ? own.parallel() : undefined}
                >
                  <rect
                    x={left()}
                    y={top + BAR.top}
                    width={Math.max(end() - left(), 1)}
                    height={BAR.height}
                  />
                </g>
                <g
                  class="handle"
                  data-held={isHeld("tail") ? "" : undefined}
                  role="slider"
                  tabindex="0"
                  aria-label={`${stage.name}, P95`}
                  aria-valuemin={own.p50() + STEP}
                  aria-valuemax={2 * props.max}
                  aria-valuenow={own.p95()}
                  aria-valuetext={ms(own.p95())}
                  onKeyDown={byKey(own.p95, setP95(i()))}
                  {...drag(`tail${i()}`, own.p95, setP95(i()))}
                >
                  <rect
                    class="hit"
                    x={tail() - 7}
                    y={top + BAR.top - 6}
                    width="20"
                    height={BAR.height + 12}
                  />
                  <rect class="cap" x={tail() - 1} y={middle - 5} width="2" height="10" />
                </g>
                <g
                  class="handle"
                  data-held={isHeld("end") ? "" : undefined}
                  role="slider"
                  tabindex="0"
                  aria-label={`${stage.name}, P50`}
                  aria-valuemin={STEP}
                  aria-valuemax={props.max}
                  aria-valuenow={own.p50()}
                  aria-valuetext={ms(own.p50())}
                  onKeyDown={(event) => byKey(own.p50, setP50(i(), own.p95() / own.p50()))(event)}
                  onPointerDown={(event) =>
                    drag(`end${i()}`, own.p50, setP50(i(), own.p95() / own.p50()))
                      .onPointerDown(event)}
                >
                  <rect
                    class="hit"
                    x={end() - inner()}
                    y={top + BAR.top - 6}
                    width={inner() + 7}
                    height={BAR.height + 12}
                  />
                  <rect
                    class="grip"
                    x={end() - 2}
                    y={top + BAR.top - 3}
                    width="4"
                    height={BAR.height + 6}
                    rx="2"
                  />
                </g>
              </g>
            );
          }}
        </For>

        <path d={columns(true)} class="within" />
        <path d={columns(false)} class="beyond" />
        <path d={outline()} class="original" data-shown={isChanged() ? "" : undefined} />
        <line x1="0" x2={width()} y1={base} y2={base} class="axis" />
        <rect
          class="hit probe"
          x="0"
          y={plotTop + 26}
          width={width()}
          height={base - plotTop - 26}
          onPointerMove={(event) => !held() && point(event)}
          onPointerDown={point}
          onPointerLeave={stopPointing}
          onPointerCancel={stopPointing}
        />
        <g
          class="handle"
          data-held={held() === "target" ? "" : undefined}
          role="slider"
          tabindex="0"
          aria-label={t.target}
          aria-valuemin={10 * STEP}
          aria-valuemax={props.max}
          aria-valuenow={target()}
          aria-valuetext={seconds(target())}
          onKeyDown={byKey(target, setTarget)}
          {...drag("target", target, setTarget)}
        >
          <line x1={x()(target())} x2={x()(target())} y1={plotTop + 8} y2={base} class="target" />
          <rect class="hit" x={x()(target()) - 14} y={plotTop - 8} width="28" height="32" />
          <circle class="grip" cx={x()(target())} cy={plotTop + 8} r="5" />
          <text y={plotTop + 13} {...label(target(), 110)} class="stage-value">
            {t.target} <tspan class="stage-probed">{seconds(target())}</tspan>
          </text>
        </g>
        <g class="percentiles" data-hidden={isProbing() ? "" : undefined}>
          <For each={[0.5, 0.95]}>
            {(quantile) => {
              const time = () => at(totals(), quantile);
              return (
                <Show when={time() <= props.max}>
                  <line
                    x1={x()(time())}
                    x2={x()(time())}
                    y1={plotTop + 32}
                    y2={base}
                    class="cursor"
                  />
                  <text
                    y={plotTop + 42}
                    {...(quantile === 0.5
                      ? { x: x()(time()) - 8, "text-anchor": "end" as const }
                      : label(time(), 36))}
                    class="tick"
                  >
                    {`P${quantile * 100}`}
                  </text>
                </Show>
              );
            }}
          </For>
        </g>
        <Show when={isProbing() && probe() !== undefined}>
          <g class="probed">
            <line x1={x()(probe()!)} x2={x()(probe()!)} y1={plotTop + 32} y2={base} />
            <text y={plotTop + 42} {...label(probe()!, 210)}>
              <tspan class="stage-probed">{seconds(probe()!)}</tspan>{" "}
              {t.slower(percent(share(probe()!)))}
            </text>
          </g>
        </Show>
      </svg>
      <div class="explorer-foot">
        <figcaption>{t.help}{props.caption ? ` ${props.caption}` : ""}</figcaption>
        <button type="button" disabled={!isChanged()} onClick={reset}>{t.reset}</button>
      </div>
    </figure>
  );
}
