# Elements

Libraries and rules for each kind of content. Work done at build time adds nothing to the page's
JavaScript, so prefer it.

| Content                    | Library                                                              | Runs at              |
| -------------------------- | -------------------------------------------------------------------- | -------------------- |
| Markdown                   | `@mdx-js/rollup`, `remark-gfm`, `remark-cjk-friendly`, `rehype-slug` | Build                |
| Code                       | `shiki` through `@shikijs/rehype`, `@shikijs/transformers`           | Build                |
| Flow and sequence diagrams | `beautiful-mermaid`                                                  | Build                |
| Charts                     | `d3-scale` and `d3-shape` with Solid SVG                             | Build, then hydrates |
| Bars, budgets, timelines   | HTML and CSS percentages                                             | Build                |
| Tabs, toggles, tooltips    | `@kobalte/core`                                                      | Hydrates             |
| Math (add when needed)     | `remark-math`, `rehype-katex` with `output: "mathml"`                | Build                |

Do not ship Mermaid, Shiki, ECharts or a charting framework to the browser. Mermaid needs a DOM and
megabytes of script to draw what the build already drew.

## Markdown in MDX

- `{` and `<` start expressions and tags. Write `\{`, `\<`, or put them in code.
- Bold that ends in Chinese, Japanese or Korean punctuation closes correctly only because of
  `remark-cjk-friendly`. Keep the plugin.
- Use `##` for sections and `###` inside them. The masthead owns the only `h1`.
- MDX can import local components and use JSX, so a one-off static figure can live in
  `src/doc/` and be imported in `content.mdx`. Register it as an island only if it responds to input.
- The build keeps hyphenated names (`queue-worker`) and numeric ranges (2.2–2.4 s) on one line. Do not
  add invisible joiner characters to the text.
- Pictures: `![alt text](./file.png "Caption")` in a paragraph of its own. The file is inlined, and
  its size reserved. Add `| wide` or `| wide=right` to the end of the caption for a wider one. Alt text
  is required, and remote images fail the build. Compress photos to WebP or AVIF first, because every
  byte ends up in the page.
- Footnotes: `text[^name]` and `[^name]: note`. They form the Notes list at the end. Use them for
  sources, not for caveats that change the point.
  - Cite what a reader may want to open: official documentation, related documents, the code that a
    statement describes, and the script or data behind a number. Say in a few words what each one shows.
  - Link repository files at a fixed commit, so the link keeps showing what the document describes.
    Check that every link opens and supports its sentence. If a source is not available yet, say so.
- MDX compiles a tag name to a string, which Solid cannot call. An element the template does not know
  must be added to `tags` in `src/doc/components.tsx`.

## Tables

- Use a table when rows share attributes. Two columns of long prose are usually a list with bold
  leads instead.
- Hairlines between rows only: no outer box, vertical rules, zebra stripes or header fill.
- Right-align numeric columns with `---:`; the template then uses tabular figures. Put the unit in the
  header when every row shares it, and keep the same precision down a column.
- The first column names the row and is brighter. Order rows by what the reader looks for, not by the
  order in the source.
- Keep to four or five columns. A wider table goes in `<Figure wide>`. On a phone a table scrolls
  inside its own container.
- Do not name a class after a Tailwind utility (`table`, `grid`, `container`). Tailwind finds the word in
  the source and applies its own rule on top.
- Sorting and filtering earn an island only above about 15 rows.

## Charts

Pick the form by the question:

| Question                    | Form                                                                      |
| --------------------------- | ------------------------------------------------------------------------- |
| Which is larger?            | Horizontal bars, sorted, zero baseline (`BarChart`)                       |
| How does it change?         | Lines (`LineChart`), up to four series                                    |
| Where does the time go?     | Waterfall on one shared time axis (`BarChart` with `from`)                |
| How is a budget divided?    | Rows of bars, each starting where the last ended (`BarChart` with `from`) |
| How do two measures relate? | Scatter                                                                   |
| One number                  | A sentence. Not a chart                                                   |

- The title says what is plotted, and the caption gives the source, sample size and caveats.
- Label values and series directly, or let the legend act as the readout, as `LineChart` does. Do not
  cover the data with a floating tooltip when a fixed readout works.
- Bars start at zero. Do not use a second y axis, pie, gauge or 3D form.
- Distinguish series by dash, shape or position as well as colour.
- `BarChart` is static. Each row takes a `value`, and optionally `from` (where the bar starts), `upTo`
  (where an outlined part ends, for a P95 or the high end of an estimate), `text` (what is printed) and
  `note`. Make an island of it only when a control changes the bars.
- Draw a range or an estimate differently from a measured value, for example lighter or outlined, and
  say which is which beside the chart.
- Prefer HTML bars to SVG where possible: labels wrap, stay selectable and never shrink on a phone.
  SVG text must stay at 12 px or more at every width, so redraw at the measured width and never scale
  a whole chart down.
- Pointer, touch and arrow keys all move the reading position.
- For tens of thousands of points, draw on a canvas in `onMount` over a prerendered frame, scaled by
  `devicePixelRatio`.

## Code blocks

- Give the fence a language and, for a file, a title: `` ```ts title="router.ts" {3,5-7} ``. The braces
  highlight lines.
- Use a `diff` fence for a change. `// [!code focus]` dims every other line.
- Show the lines the text discusses, not the whole file. More than about 30 lines needs a reason.
- Token colours are the `--code-*` variables. Keep them low in chroma, so that code does not outshine
  the text around it.
- Long lines scroll inside the block. The page never scrolls sideways.

## Diagrams

Use a Mermaid fence when the reader only has to look:

````md
```mermaid label="What the diagram shows, for screen readers" caption="Optional" wide="right"
flowchart LR
  A[Client] -- request --> B[Router]
```
````

- `label` is required and the build fails without it.
- One diagram, one idea, up to about nine nodes. Split a larger one, or make it an island with a path
  switch.
- `flowchart LR` suits up to about four steps in the text column. Beyond that use `TD`, `wide` or
  `wide="right"`. A diagram that nearly fits grows to both text edges. A larger one keeps its size and
  scrolls, and always opens full screen.
- An edge that goes back to an earlier node can move the last step to the front. Draw the return as a
  node of its own ("Queued again"), or place the nodes by hand.
- Use `<br/>` for a second line in a node. Quote labels that contain brackets or punctuation.
- In sequence diagrams the library underestimates long CJK messages, which can touch the lifelines.
  Keep messages under about 12 CJK characters, then look at the result.
- `beautiful-mermaid` covers flowchart, sequence, state, class, ER and XY charts. The template removes its web-font import, scopes its styles and
  ids, and measures the drawing itself, because the canvas size the library reports can cut off the last
  node; keep that step when changing `markdown.mts`.

Draw an island instead when the reader follows paths, inspects nodes, or needs a layout that carries
meaning, such as layers or lanes:

- Place nodes by hand on a grid in a fixed `viewBox`. For about a dozen nodes this reads better than
  automatic layout. For a larger or generated graph, run `elkjs` at build time and pass coordinates as
  props.
- Give the SVG a `min-width` inside a `.scroll` container, so that text stays readable on a phone.
- Route edges around nodes and let a label sit on a small background patch, clear of other lines.
- Dim what is outside the chosen path instead of removing it, so that the layout holds still.
- Encode kinds of edge by dash or weight first. New versus existing can be white versus grey.
- Nodes that respond are focusable, have a name and a pressed state, and respond to Enter and Space.
  Give thin edges a wide transparent hit path.
- Show the selected item's details in a fixed area below the diagram, with room for the longest text.
- Wrap the drawing for full screen: `<Figure expand>` around
  `<div class="scroll diagram" role="img" aria-label="…" tabindex="0" data-zoom="">`, whose direct child
  is the `<svg>` with `width`, `height` and `viewBox`.
- Full screen shows a copy of the `<svg>` outside its figure. Give the svg a class of its own and scope
  its styles to that class (`.route .node`), not to a parent (`.diagram .node`), or the copy loses them.
- Prefix marker, gradient and clip ids per figure. SVG ids are global to the page.
