---
name: dashboard-development
description: Engineering stack, design system, layout discipline, and interaction standards for building lightweight, high-craft web dashboards and inspection workbenches with Vite, SolidJS, Tailwind CSS v4, Kobalte, Phosphor Icons, and Motion. Use when creating or refactoring internal dashboards, evaluation replay consoles, observability UIs, or data inspection tools.
---

# Dashboard Development

Use this skill whenever building a new web dashboard, replay console, evaluation inspector, or observability workbench.

> **Prompting with this skill:** Provide only **functional requirements, data sources, and user workflows** — omit ad-hoc UI, styling, layout, or stack instructions unless intentionally overriding a rule here. This skill already owns the design system, density, and interaction contracts; adding redundant or competing UI prescriptions dilutes cohesion and introduces rule conflicts.

## 1. Standard Lightweight Stack

- **Framework & Build**: `Vite` + `SolidJS` + `TypeScript` (`strict: true`) + `pnpm`.
- **Styling & Reset**: `Tailwind CSS v4` via `@tailwindcss/vite`, relying on Tailwind v4's native Preflight reset and `@theme inline` for font stacks and semantic tokens.
- **Headless UI Primitives**: `@kobalte/core` for accessible `Select`, `Tabs`, `ToggleGroup`, `ToggleButton`, `Tooltip`, `Popover`, `Dialog`, and `Separator`. Never ship raw native `<select>`, native checkboxes, or browser default `title` tooltips as primary UI controls.
- **Icons**: **Phosphor Icons** across the entire application for consistent stroke weight and geometry (e.g. `phosphor-solid` or official `@phosphor-icons` SVG/Solid wrappers). Do not mix icon families.
- **Motion**: Use CSS transitions for simple property changes, and **Motion** (`motion`) with **spring-based animations** for richer transitions, floating popovers, panel reveals, and sliding active indicators.
- **Lightweight Data Layer**: Serve local files, datasets, and `/api/*` endpoints through a Vite server middleware plugin in development and a lightweight Hono server in production. Support HTTP `Range` requests for audio/media and strictly validate paths against directory traversal.
- **High-Frequency Views**: Render dense static/redraw visuals (waveforms, spectrograms, timelines, heatmaps) on HiDPI `<canvas>` scaled by `devicePixelRatio`, and drive 60fps playheads, crosshairs, and interactive markers via Solid fine-grained signals on DOM overlays.

## 2. Design System & Visual Discipline

### OKLCH Semantic Palette

- Define all color tokens in **`oklch(...)`** inside a single token stylesheet so perceptual lightness and contrast stay uniform across hues in both Light and Dark themes:
  - Surfaces: `--surface-canvas`, `--surface-panel`, `--surface-subtle`, `--surface-hover`, `--surface-active`
  - Borders: `--border-subtle`, `--border-default`, `--border-strong`
  - Text: `--ink-primary`, `--ink-secondary`, `--ink-muted`, `--ink-inverse`
- Never hardcode arbitrary hex/rgb colors inside feature components.
- Keep the page canvas and chrome neutral. Use color purposefully for semantic states, data series, and visual focal points — never scatter color everywhere, because highlighting everything means nothing stands out. Avoid decorative gradients and heavy drop shadows.

### Restrained Geometry & Strict Type Scale

- **Restrained corners**: Keep the interface crisp and structured. Avoid excessive rounding or pill-heavy layouts. Lock to 2–3 small radius tokens across the design system (for example `6px` panels, `4px` controls, `2px` tags); reserve `9999px` strictly for pure geometric status dots.
- **Strict typography scale**: Use only the design system's predefined type scale (e.g. 4 sizes: `title`, `heading`, `body`, `caption`) and font weights (`400` regular, `500` medium, plus `600` only for primary KPI numbers). Never invent ad-hoc arbitrary pixel sizes (`text-[11px]`, `text-[13.5px]`) or inconsistent weight pairings.
- **Monospace discipline**: Apply `font-mono tabular-nums` exclusively to numbers, timestamps, IDs, code, and JSON. Inside any `font-mono` context, explicitly restore `font-sans` on character symbols, arrows, and SF Symbol glyphs (e.g. `←`, `→`, `⌘`, `⏎`) so they inherit proper system glyph metrics.
- **Default English UI**: Write all UI copy, labels, empty states, error messages, and tooltips in concise English (`<html lang="en">`) by default unless explicitly requested otherwise.

### Zero-FOUC Light & Dark Themes

- Inject a tiny synchronous inline `<script>` at the top of `index.html` `<head>` (before stylesheets/body) that resolves `localStorage` or `prefers-color-scheme`, sets `html.dark` / `html.light`, and sets `documentElement.style.colorScheme`.
- Pair it with `@media (prefers-color-scheme: dark) { :root:not(.light) { ... } }` in CSS so even pre-script paint matches the user's system theme with zero white flash on reload.

## 3. Information Architecture, Density & Responsive Layout

- **Clean UI & layered disclosure**: Keep primary surfaces clean and uncluttered. Structure complex metadata with clear navigation hierarchy and layered disclosure so secondary detail is accessible without crowding the primary workspace.
- **Restrained copy & essential top-level chrome**: Keep top-level UI strictly to necessary labels and real information. Omit filler copy, decorative subtitles, and verbose disambiguation qualifiers or explanatory clauses that restate the obvious. When definitions, caveats, or methodology genuinely need clarification, disclose them progressively inside tooltips, `About`/`Help` popovers, or a consolidated footer note rather than cluttering primary surfaces.
- **Compact density & proximity hierarchy**: Target workbench density (`p-2.5`/`p-3` panels, `h-7` controls, `28–36px` dense rows) rather than spacious marketing-card padding (`p-6`/`gap-6`). Keep spacing tight inside a group (`4–8px`) and clearly separated between groups (`12–16px` or hairline dividers, `>=2x` inner spacing) so clusters read naturally without walls of borders.
- **Never pad or stretch to fill space**: Do not invent decorative KPI cards, duplicate summaries, or stretched layouts just to hide empty space. Let whitespace collect cleanly between sections and at natural trailing edges — never stretch a key-value pair across a wide container with a void in the middle.
- **Width by content archetype**: Give data-dense spatial views (timelines, spectrograms, wide tables, matrices, graphs) full available width (`w-full`). Constrain reading-heavy views (reports, prose, rubrics, forms) to a comfortable measure (`max-w-3xl` / `65–75ch` single-column, `max-w-5xl` two-column): center (`mx-auto`) standalone/top-level reading tabs, and keep sub-tabs under a left-anchored tab bar aligned to the shared left axis unless the whole view is centered.
- **Modern CSS layout**: Prefer modern CSS layout primitives — `CSS Grid`, `subgrid`, `Container Queries (@container)`, `auto-fit / minmax()`, `sticky`, and `dvh` — over brittle magic pixel calculations or JS layout hacks.
- **Full-viewport responsive**: Design and verify for both wide desktop displays (`>=1440px`) and engineer split-screen widths (`768–1100px`):
  - Never cram fixed-width controls into a single rigid header row where they collide at narrow widths; define explicit responsive row reflow/wrapping.
  - Put `min-w-0` and `truncate` on shrinkable flex/grid children so text never overflows borders or overlaps neighbors.
  - Collapse multi-column grids gracefully (`4 -> 2 -> 1`, `2 -> 1`) and contain wide canvases/tables inside local horizontal scroll containers without overflowing the page (`scrollWidth <= innerWidth`).
- **Content never widens the page shell**: Build the page and every pane column on tracks that can shrink below their content (`grid-cols-[minmax(0,1fr)]`, `min-w-0` on flex children), so a wide table, canvas, code block, or long ID scrolls inside its own container instead of stretching the shell, shifting centered columns, or pushing sidebars off screen.
- **Physical separation of scales**: Separate distinct ruler/annotation bands into dedicated horizontal tracks divided by hairlines rather than packing overlapping labels into one band.
- **Subpixel precision (`0.5px` matters)**: Treat even `0.5px` misalignment as a defect. Eliminate doubled `1px + 1px` adjacent borders, unaligned Canvas hairlines (snap strokes to `Math.round(x) + 0.5`), baseline offsets, and subpixel shifts during state changes.
- **Optical & baseline alignment**: Align mixed-size inline text, numeric readouts with units, and title + inline badge lockups on their **typographic baseline** (`items-baseline`), never `items-center` (which floats uppercase small badges above larger titles). Keep **icons** optically centered (`self-center` / `items-center`), not baseline-aligned, and avoid `inline-block` + `overflow: hidden` on baseline-aligned badges (use `inline-flex` or `overflow: clip` so the browser does not synthesize the baseline at the bottom border).
- **One baseline and one size per line**: Keep each line of text to a single font size sharing one baseline. When parts of a line need different emphasis (a name beside its metadata, a value beside its unit or source), separate them with color, weight, or a line break, never by mixing font sizes within the line.

## 4. Professional-Grade, Direct-Manipulation Visualizations

When data is faster to diagnose visually than in raw tables or JSON, build interactive visualizations matched to the data shape:

- **Time & execution**: zoomable/scrubbable timelines, waterfalls, flamegraphs.
- **Signals & telemetry**: waveforms, color spectrograms, synchronized multi-series charts.
- **Distributions & comparisons**: brushable histograms, scatter plots, heatmaps, run-by-case matrices.
- **Structure & flow**: clickable call trees, state graphs, dependency DAGs.
- **Synced streams & prose**: playhead- or cursor-synced transcripts, step replays, live log/token indicators with click-to-seek.

- **Professional-grade domain fidelity**: Match the rendering quality and ergonomics of specialist native tools (DAWs, profilers, oscilloscopes, IDE debuggers) instead of shipping toy approximations — e.g. for audio, HiDPI multi-track waveforms, high-resolution color-mapped mel/STFT spectrograms (windowed FFT in dB scale computed off-thread in a Web Worker), sample-accurate scrubbing, channel solo/mix monitoring, and cursor-anchored zoom; for traces/logs, sub-millisecond zoom, minimap viewport bars, and non-blocking `60fps` interaction.
- **Directly manipulable & cross-linked**: Sync visualizations with surrounding tables and detail panels via pointer crosshairs with exact readouts, hover-linked highlighting, click-to-select/seek, pointer-captured drag-to-scrub or brush-filter, and wheel zoom/pan.
- **No decorative charts**: Never add gauges, pie charts, or redundant sparklines for simple scalar metadata where a compact table or badge is clearer.

## 5. Zero Layout Shift & Tactile Interaction

- **Stable anchor coordinates across navigation & state changes** (distilled from `stable-control-position`, `zero-height-side-element`, `reserve-line-height`): Persistent chrome, headers, breadcrumbs, and repeated controls (such as a Play button across steps or cases) must stay at the exact same `(x, y)` coordinates across navigation, tab/case switching, and conditional state updates.
  - **Lock row height against conditional taller controls**: Give header/toolbar rows a consistent `min-h` matching their tallest control (e.g. `min-h-7`), or wrap conditional taller trailing actions (`Restart`, toggles, badges) in a zero-height side wrapper (`flex h-0 shrink-0 items-center`) so appearing/disappearing controls reserve horizontal space without changing row height.
  - **Anchor controls to the stable edge & keep slots**: Place primary toggles/actions on the leading stable edge (never left of a conditionally mounted sibling in a right-aligned group), prefer `disabled`/`invisible` slot retention over conditional unmounting when siblings share a line, and reserve `min-h-[1lh]` for optional single-line hints/statuses.
- **Stable width for dynamic controls**:
  - For buttons, tabs, and badges switching among a finite set of labels (e.g. `Save` / `Saving...` / `Saved`, `PASS` / `FAIL`), reserve the widest variant using a block-level zero-height invisible sibling (`invisible flex h-0 flex-col overflow-clip leading-0`) instead of fragile fixed widths.
  - For dynamic numeric readouts (timers, counters, percentages, slider values), reserve per-digit slots (`0–9` zero-height columns, `\u00a0` for trailing spaces) with `tabular-nums` so neighboring controls never shift.
- **No flow-pushing notices**: Never inject sudden alerts, validation errors, or loading banners into normal document flow in a way that pushes content downward. Either reserve a fixed slot in flow or render them as out-of-flow overlays/toasts.
- **Out-of-flow highlights** (distilled from `detached-text-highlight`): Hover, active, search-hit, and playback-synced highlights must never alter `font-weight`, `padding`, `margin`, or `border` in flow.
  - Render prose as normal single-space inline text (never `inline-block` or `flex gap` chips) and paint highlights on a detached `pointer-events-none` background overlay measured with **`getClientRects()`** (plural, so wrapped spans draw one crisp rect per line), accounting for container scroll offsets and re-measuring on `ResizeObserver` and `document.fonts.ready`.
  - For massive read-only text (logs, long docs) that only needs plain background or underline tints without pill bleed or motion, prefer the native **CSS Custom Highlight API** (`Range` + `CSS.highlights` + `::highlight()`) for zero DOM overhead.
- **Native desktop selection & cursor semantics**:
  - **Non-selectable by default, explicit allowlist**: Set `user-select: none` globally in `@layer base` (restoring `user-select: text` on `input`, `textarea`, and `[contenteditable]`) so chrome, headers, controls, list rows, and drag surfaces never accidentally highlight during clicks or drags. Opt in explicitly with `select-text` only on copyable/readable content (transcripts, prose, logs, JSON/code blocks, IDs, paths, error messages, and values users copy).
  - **Native cursors (no default `cursor-pointer`)**: Keep the default arrow cursor (`cursor-default`) on buttons, tabs, toggles, checkboxes, select triggers, menu items, and list rows like a native desktop app. Reserve `cursor-pointer` strictly for true navigation links (`<a href>`), and use semantic action cursors only where pointers directly edit or manipulate space (`cursor-text` on editable inputs, `cursor-grab`/`cursor-grabbing` on draggable surfaces, `cursor-col-resize`/`cursor-row-resize` on splitters, `cursor-crosshair` on precision canvas scrubbers).
  - **Selectable is not editable**: Allowlisted read-only text (transcripts, logs, IDs) keeps `cursor-default` while staying selectable, especially when it is also clickable (click-to-seek); the I-beam belongs to editable fields only.
  - **Hover carries affordance**: Without pointer cursors, the hover state is the only signal that something responds to a click, so every interactive element (buttons, tabs, rows, chips, markers, clickable text) must show a visible hover change.
- **Responsive hover feel (instant/fast-in, slower-out)**: Add generous hover states across interactive controls, rows, cards, and anchors, using **instant/fast entry (`0–50ms`) and slower smooth exit (`160–220ms ease-out`)** so pointer movement feels immediately responsive yet calm on leave.
- **Hover tooltip timing & per-group warm windows** (distilled from `hover-tooltip-timing`):
  - First tooltip in a cold group waits for a **hover-intent delay** (`200ms`, or `100ms` for explicit info icons) to ignore passing pointers; leaving dismisses **immediately (`0ms` close delay, no lingering exit animation)**.
  - Keep a **`500ms` warm window scoped per related trigger group** (e.g. one toolbar, one table column, one marker lane — never one global group across unrelated UI): moving to or returning to another trigger in the same warm group opens **immediately (`0ms`) without entrance motion**, while cold opens use a subtle `<=100ms` entrance (`opacity` + `scale 0.97 -> 1`, opacity-only/none under reduced motion).
  - Keep tooltip popups strictly non-interactive (`pointer-events: none`, ignore safe-area hover bridge) and offset `4–8px` off the pointer travel path; tile or extend adjacent hit targets so scanning a row/column never drops through dead gaps; preserve focus, `Escape`, and `aria-describedby` parity.
- **Keyboard-first, capture-phase shortcuts & hit targets**: Provide non-conflicting keyboard shortcuts for high-frequency inspection flows with a compact single-line `<kbd>` legend. Register global transport/navigation shortcuts (especially `Space` and arrow keys) in the **capture phase** (`window.addEventListener("keydown", handler, { capture: true })`) with `preventDefault()` + `stopPropagation()`:
  - Yield global shortcuts **only** when focus is inside a text-entry control (`input` excluding button/checkbox/radio/range, `textarea`, `[contenteditable]`) or when a popup/menu/dialog is **actively open** (`[aria-expanded="true"][aria-haspopup]`, `[role="menu"][data-expanded]`, `[role="dialog"][data-expanded]`, `dialog[open]`). Never match a broad `[role="listbox"]` selector globally, because persistent inline sidebar lists often carry `role="listbox"` and would permanently block shortcuts.
  - Never treat a closed combobox trigger (`role="combobox"` with `aria-expanded="false"`) or a previously clicked button/toggle as a typing target; otherwise clicking any toolbar button or closing a dropdown traps `Space` (either swallowing it or double-triggering the focused button on `keyup`). Reserve `Enter` for activating focused buttons and keep `Space` reliably bound to primary transport play/pause outside text inputs and open popups.
  - Ensure small interactive anchors have at least a `20x20px` hit target.
- **Side effects follow the view lifecycle**: Anything a view starts (media playback, open popovers and pinned tooltips, in-flight requests, timers, observers) stops when the view unmounts or the route, tab, or selection changes. Switching away must never leave audio playing or a popover floating over the next view.
- **View state in the URL, data refetchable at any time**: Keep selection and view state (active tab, selected item, filters, panel layout) in the URL rather than in the data layer, so a global refresh, reload, or shared link refetches data and lands on exactly the same place.

## 6. Verification Gate

Before declaring a dashboard done:

1. Run `pnpm typecheck` and `pnpm build` with zero errors.
2. Verify in a real browser across **both narrow split-screen (`800–960px`) and wide (`1440px`) viewports** in **Light and Dark** modes.
3. Confirm `0` console errors, `0` failed requests, `scrollWidth <= innerWidth`, zero white flash on reload, subpixel alignment (`0.5px` clean), and `0px` layout shift when toggling states or hovering/clicking interactive elements.
