---
name: detached-text-highlight
description: Highlight words, phrases, or spans inside flowing text without affecting text layout, word spacing, wrapping, or copy-paste. Use when building playback-synced ASR/TTS transcripts, search-in-page matches, log or code highlights, AI citation/entity annotations, diff spans, or hover-linked prose highlights where in-flow chips, padding, borders, or font-weight changes would distort spacing or cause layout jitter.
---

# Detached Text Highlight

Paint word-level and span-level highlights over natural inline prose with **0 px layout footprint**. Text stays in the browser's native inline flow; visual highlights live on a detached geometry layer measured from the rendered line boxes.

## Problem

Styling highlighted tokens in flow breaks typography and causes jitter:

| In-flow approach                                                 | Failure mode                                                                         |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `inline-block` + `px-*` / `flex gap` chips                       | Stretches word spacing unnaturally; breaks kerning, wrapping, copy-paste             |
| Toggling `font-weight` / `padding` / `border` on active or hover | Reflows the entire line (and following lines) on every pointer move or playback tick |
| `getBoundingClientRect()` on a wrapped span                      | Draws one giant rectangle across multiple lines instead of hugging each line         |

## Core Invariants

### 1. Keep Text in Pure Native Inline Flow

Render prose as ordinary inline text: either a single text node (for `Range`-based highlighting) or zero-box `inline` `<span>` elements separated by real space characters (`" "`).

- Never apply `inline-block`, `flex`, `gap`, horizontal `padding`, `margin`, `border`, or state-dependent `font-weight` to inline tokens.
- Native kerning, ligatures, soft line breaks, text selection, and clipboard copy remain completely intact.

### 2. Paint Highlights on a Detached `getClientRects()` Layer

Render highlight visuals on a `pointer-events: none; position: absolute` layer **behind** the `relative` text element inside a shared positioned container.

- **Always use `getClientRects()` (plural), never `getBoundingClientRect()`.** A phrase or hyphenated word that wraps across two lines returns two line-box `DOMRect`s; rendering one rect per entry hugs each line cleanly.
- Filter degenerate empty rects (`r.width === 0 || r.height === 0`).
- Apply visual breathing room purely on the overlay (for example `x = r.left - bleedX`, `width = r.width + bleedX * 2`, `border-radius`) so pills look generous while occupying **0 px** in flow.
- Mark the overlay `aria-hidden="true"` so screen readers read only the underlying prose.

### 3. Share the Geometry Layer for Hover + Active & Delegate Events

- Attach a single delegated `click` / `pointermove` listener to the text container (reading `data-token-index` from `event.target`, or resolving offsets with `caretPositionFromPoint` / `caretRangeFromPoint` on plain text nodes) instead of binding thousands of per-word listeners.
- Drive both **active** (e.g. playback playhead, selected match) and **hover** highlights through the same detached overlay layer so hover gets identical horizontal bleed and smooth transitions without crowding adjacent characters.

### 4. Know When to Use the CSS Custom Highlight API Instead

When highlighting thousands of matches across large read-only logs or documents and you only need flat background/underline tints, skip DOM overlays and `<span>` wrappers altogether: use `Range` + `CSS.highlights` + `::highlight(...)`.

| Capability                              | Detached DOM Overlay (`getClientRects()`) | CSS Custom Highlight API (`CSS.highlights`) |
| --------------------------------------- | ----------------------------------------- | ------------------------------------------- |
| Layout footprint                        | 0 px                                      | 0 px                                        |
| Multi-line wrapping                     | Exact per-line rects                      | Native per-line paint                       |
| Rounded corners & outward `±2 px` bleed | Yes                                       | No                                          |
| Spring / glide transitions              | Yes                                       | No                                          |
| Overlapping translucent layers          | Yes                                       | Limited (priority stack)                    |
| Massive read-only text (10k+ matches)   | Heavy if rendering all rects at once      | Ideal — zero extra DOM nodes                |

## Edge Cases That Break Naive Implementations

- **Scrollable containers**: Convert viewport coordinates from `getClientRects()` into the container's **content coordinate space**:
  - `x = rect.left - base.left + container.scrollLeft`
  - `y = rect.top - base.top + container.scrollTop`
  - Without `+ scrollLeft / scrollTop`, highlights drift vertically or horizontally as soon as the user scrolls.
- **Resize and webfont swaps**: Re-measure whenever layout geometry can change — observe the container with `ResizeObserver`, and trigger a re-measure after `document.fonts.ready` (webfont metrics often change line breaks after first paint).
- **Subpixel alignment**: Keep coordinates unrounded or snapped to device pixels (`Math.round(v * dpr) / dpr`) rather than integer `Math.floor`, and position with `transform: translate3d(x, y, 0)` (or `translate(x, y)`) to stay off the layout path.
- **Animated glide vs line wraps**: If animating a single moving cursor (like karaoke/TTS playback), glide smoothly only when consecutive rects share the same line (`Math.abs(next.y - prev.y) < prev.h * 0.5`); snap immediately across line wraps so the pill does not fly diagonally across the paragraph. Disable glide under `prefers-reduced-motion: reduce`.
- **RTL & bidirectional text**: `getClientRects()` natively returns visual rects in bidi order; never assume left-to-right monotonic `x` coordinates.

## Reference Pattern

```ts
export interface OverlayRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Measure line-accurate rects for an inline element or DOM Range relative to a positioned container. */
export function measureRelativeRects(
  target: Element | Range | null,
  container: HTMLElement | null,
  bleedX = 2,
): OverlayRect[] {
  if (!target || !container) return [];
  const base = container.getBoundingClientRect();
  const scrollX = container.scrollLeft;
  const scrollY = container.scrollTop;

  const rects: OverlayRect[] = [];
  for (const r of target.getClientRects()) {
    if (r.width <= 0 || r.height <= 0) continue;
    rects.push({
      x: r.left - base.left + scrollX - bleedX,
      y: r.top - base.top + scrollY,
      w: r.width + bleedX * 2,
      h: r.height,
    });
  }
  return rects;
}
```

Wiring the layer (framework-agnostic structure):

```tsx
// 1. Observe container resize + webfont load to trigger re-measurement:
//    const ro = new ResizeObserver(remeasure);
//    ro.observe(container);
//    document.fonts?.ready.then(remeasure);

// 2. Render detached overlay behind pure inline prose:
<div ref={container} class="relative" onClick={onDelegatedClick}>
  <div aria-hidden="true" class="pointer-events-none absolute inset-0">
    {rects.map((r) => (
      <div
        class="absolute rounded-[2px] bg-highlight"
        style={{
          transform: `translate(${r.x}px, ${r.y}px)`,
          width: `${r.w}px`,
          height: `${r.h}px`,
        }}
      />
    ))}
  </div>

  {/* Pure inline prose — zero padding/margin/border on token spans */}
  <p class="relative leading-6">
    {tokens.map((t, i) => (
      <>
        <span data-token-index={i} class="cursor-pointer">
          {t.text}
        </span>
        {" "}
      </>
    ))}
  </p>
</div>;
```

For large plain-tint text using the CSS Custom Highlight API:

```ts
const ranges = matches.map(({ node, start, end }) => {
  const r = new Range();
  r.setStart(node, start);
  r.setEnd(node, end);
  return r;
});
CSS.highlights.set("search-hit", new Highlight(...ranges));
```

```css
::highlight(search-hit) {
  background-color: var(--highlight-soft);
  color: inherit;
}
```

## When to Use

- Real-time playback-synced ASR / TTS transcripts and subtitles with click-to-seek
- Hover-linked cross-highlighting between timelines, tables, and prose/code
- Search-match, diff, entity, or AI citation spans inside flowing paragraphs
- Multi-line or overlapping annotations that must not alter document line breaks

## When NOT to Use

- Standalone tags, badges, or discrete filter pills that are intentionally spaced apart (render real chips in flow)
- Entire block rows or list items (highlight the row's background directly without `getClientRects()`)

## Review Checklist

- [ ] Prose renders as normal inline text with real spaces — no `inline-block`, `flex gap`, horizontal padding, or border on words.
- [ ] Toggling active or hover highlights causes **0 px** horizontal or vertical layout shift.
- [ ] Wrapped multi-line spans render separate per-line rects via `getClientRects()`, never one giant bounding box.
- [ ] Highlights stay aligned inside scrollable containers (`+ scrollLeft` / `+ scrollTop`).
- [ ] Overlay re-measures on container resize (`ResizeObserver`) and webfont load (`document.fonts.ready`).
- [ ] Overlay is `pointer-events: none` and `aria-hidden="true"`, preserving native text selection and copy-paste.
- [ ] Massive plain-tint documents consider `CSS.highlights` instead of thousands of overlay DOM nodes.
