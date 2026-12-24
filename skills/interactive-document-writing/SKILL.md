---
name: interactive-document-writing
description: Write a single-page interactive document (design doc, architecture proposal, technical report, explainer, research write-up) as one self-contained HTML file, prerendered from MDX with SolidJS islands that hydrate on open. True-black neutral editorial style, with ready handling for Markdown, tables, charts, code blocks and flowcharts. Use when the user wants a document as a web page, a Markdown document turned into a polished HTML page, or a shareable report with a few interactive figures. For multi-view tools, consoles and live data, use dashboard-development instead.
---

# Interactive Document Writing

Produce one HTML file that reads like a well-set article and contains a few figures the reader can
operate. Everything is inlined. The full text is in the HTML, so it can be read before, or without,
JavaScript.

This is a document, not an app. The reader scrolls one page from top to bottom.

## Start from the template

Copy `assets/template/` to the working folder, then install and run it. If the folder is inside
another pnpm workspace, add `--ignore-workspace` to every pnpm command.

```sh
pnpm install
pnpm dev                                         # prerendered page with live reload
pnpm typecheck && pnpm build && pnpm check       # writes and checks dist/index.html
```

| Path              | Purpose                                                                |
| ----------------- | ---------------------------------------------------------------------- |
| `src/content.mdx` | The document: `meta`, prose, tables, code, Mermaid fences, island tags |
| `src/islands/`    | Components that hydrate; register each one in `index.ts`               |
| `src/doc/`        | Static components, section bar, full-screen view and control labels    |
| `src/motion.ts`   | The shared springs; see Motion below                                   |
| `src/styles.css`  | Tokens and all element styles                                          |
| `scripts/`        | MDX pipeline, single-file build, output check                          |

Replace the sample content and delete sample islands you do not use. Remove the packages that only a
deleted sample used, such as `d3-scale` and `d3-shape` for `LineChart`. Keep the build scripts unless
the document needs something they cannot do. Read [references/elements.md](references/elements.md)
before writing tables, charts, code blocks or diagrams.

The template pins **Solid 1.9 with Kobalte 0.13**. `vite-plugin-solid` 2 does not compile Solid 2;
upgrade all three together or not at all.

## Plan the document before the components

1. **Name the kind of document and its level of detail.** Everything below that level is left out or
   linked, however true or interesting it is.

   | Kind                  | It answers                                                                                   | It leaves out                                                                       |
   | --------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
   | Architecture          | Parts and responsibilities, how they connect, why, and how it behaves under load and failure | Field names, migration steps, acceptance thresholds, task lists, every tuning value |
   | Implementation design | How each part is built and changed                                                           | Background the architecture already covers                                          |
   | Report or research    | What was found, and how sure it is                                                           | Raw data and method details that do not affect the finding                          |

   An architecture document is not an overview. Keep each mechanism a reviewer would question: protocol
   or queue, synchronous or not, where data lives and who owns it, ordering and idempotency, the few
   numbers that drive the design, what happens on failure, and the options rejected. A detail belongs
   if changing it would change the design; it does not if only the implementer would notice.

   When the source mixes levels, split it: write the document at one level and move the rest to a
   separate file, then link that file once at the end. Tell the user what moved.
2. **Write `meta.summary` for someone who knows nothing about the subject**: one or two short sentences
   on what this is and how it works in principle. No internal service names, no list of changes, no
   numbers unless the number is the point.
3. **Name the sections.**
   - Architecture, design and reference documents use formal noun phrases that name the topic:
     "Overall architecture and responsibilities", "Request path and latency", "Session state and failure
     handling". Cut words that add nothing: "Failure and disconnection handling", not "How failures and
     disconnections are handled". No spoken phrasing, questions or slogans.
   - Reports use claims, such as "The split removed most of the wait", where a section has a finding.
   - **Group before you split.** Each `##` opens a new band across the page, so it needs enough content
     to fill about a screen: usually four to six in a document. A topic with one table or a few lines is
     a `###` inside a related section.
4. **Choose the form of each piece of content:**

| Content                                             | Form                        |
| --------------------------------------------------- | --------------------------- |
| Argument, cause, trade-off                          | Prose                       |
| Parallel items without shared attributes            | List                        |
| Items compared on the same attributes               | Table                       |
| Magnitude, trend, distribution                      | Chart                       |
| Order, branching, who calls whom                    | Diagram                     |
| Something the reader must vary or inspect to follow | Interactive figure (island) |

5. **Show each fact once.** When a table becomes a chart, the table goes. A figure and the prose
   beside it should not repeat the same numbers.
6. **When converting an existing document, lose nothing silently.** A fact stays, moves to the linked
   file, or is reported to the user as dropped. Keep caveats, units, and whether a value was measured or
   estimated. Do not invent data to fill a figure.

## When a figure earns interaction

Add an island only if operating it answers a question the static version cannot: compare two
scenarios, follow one path through a crowded diagram, read an exact value, step through a sequence.
Two to four in a document is typical, and none is acceptable.

Tabs only switch between pictures the author drew. When the argument is about cause and effect, such
as a budget, a trade-off or a limit, consider an **explorable figure**: the reader changes an input
and sees the result. `src/islands/latency-explorer.tsx` is a complete example. Write a new one for
the subject instead of forcing the subject into it, and follow these rules:

- **Name the question first**, in the sentence before the figure, and suggest one thing to try. Try it
  yourself, and check that the result is what the text says.
- **Put the control on the drawing.** Drag the end of a bar or a threshold line. Use a separate slider
  only for an input that has no place in the picture.
- **Update everything at once**, on every pointer move, and keep the scale fixed while dragging.
- **Show the starting state as a reference** next to the current one, with a single reset.
- **Link the views.** Pointing at a result shows the inputs that produced it.
- **Compute, do not fake.** Use a real model with a fixed random seed, and state its assumptions in the
  caption. Say whether inputs are measured, estimated or sample data.
- **Every drag has a keyboard equivalent**, small targets stay reachable at 390 px, and vertical
  swipes still scroll the page (`touch-action: pan-y`).

- The initial state must already make the point. Interaction adds detail; it never hides a conclusion
  or a required fact behind a click.
- The document has **one navigation element, the section bar** that the template builds from the `##`
  headings: a slim sticky strip with the current section, a list to jump, and a reading-progress line.
  Once the heading is off screen, the strip reads "title / section".
  It appears when there are three sections or more. Do not add another header, sidebar,
  table-of-contents rail, command palette or theme switch.
- All other navigation stays inside a module: tabs, a segmented switch, a stepper.
- Diagrams and pictures open full screen on their own, with trackpad pan and pinch, drag, touch and
  keyboard. They open at 100%, or smaller when the window is too small. Do not build a second zoom, and do not count this as an interactive figure.
- Do not use scroll-triggered reveals, parallax, count-up numbers or autoplay.

## Islands and hydration

`content.mdx` renders to static HTML with no client code. Each name in `src/islands/index.ts` can be
used as a tag in MDX. It is prerendered on its own and hydrates on its own.

- **Props are JSON** and islands take **no children**, because props travel in an HTML attribute.
- **The first client render must equal the server render.** Do not read `window`, the viewport,
  storage, the time, random values or the locale during render. Read them in `onMount`, then set a
  signal.
- **Hydration must not move the page.** Reserve the figure's height. When switching changes the
  content, stack the states in one grid cell (`.panels`) so that the module keeps its tallest height.
- An island may import `Figure` from `src/doc/figure.tsx` and pass `lang`. Do not import
  `src/doc/components.tsx` from an island or from a component that MDX imports: it imports them.
- Reuse the template's `createWidth` for SVG that depends on width. It prerenders at 676 px, then
  follows the container.
- Use Kobalte for tabs, toggle groups, popovers and tooltips. Everything must work by keyboard and
  touch; hover is only ever a shortcut.
- Prose behaviour such as the copy button is one delegated listener in `entry-client.tsx`, not an
  island per element.

## Motion

- **Anything that moves, resizes, opens or closes uses a spring** from `src/motion.ts`: `pointer`
  for marks that track the pointer, `control` for small things that answer a click, `surface` for
  things that open or travel. Do not write a CSS duration for them, and do not add a spring for one
  figure.
- **Every movement can be interrupted.** Keep the position in a `motionValue` and call `springTo`
  again; it continues from the current position and speed. Never ignore input until an animation ends,
  including while something closes.
- **Animate relative to what the destination belongs to.** Something returning to a place on the page
  is positioned in the page, not in the window, so scrolling carries both. Never chase a moving target
  by restarting the spring on each scroll event.
- **One selection, one moving shape.** `src/islands/tab-list.tsx` slides a single pill between tabs.
  Reuse it instead of fading a background on each tab.
- **Dragging follows the pointer directly.** On release, `coast` keeps the speed and springs back from
  an edge.
- Hover colour, opacity and small point sizes stay in CSS: about 30 ms in and 180 ms out.
- A layout change, such as a window resize, places things at once. Only the reader's action animates.
- With reduced motion, `springTo` and `coast` jump to the end.
- Focus rings are for the keyboard. Check each focusable element, SVG charts included, with a mouse
  click: no ring may appear.

## Visual style

The page is **true black with neutral greys**, in one theme. Hierarchy comes from size, brightness
and hairlines.

- **Colour appears only as information**: a data series, a code token, a status, a diff. Headings,
  links, borders, buttons and decoration stay neutral. In a chart with one key series, make it white
  and the rest grey before reaching for a hue.
- **Measure**: text in a 676 px column, centred in a 1140 px frame. Figures come in three widths:
  - Normal: both edges line up with the text. This includes axis labels on the left and the end of the
    plot on the right. Do not leave stray padding inside a figure.
  - `wide`: fills the frame on both sides, for pictures and symmetrical content.
  - `wide="right"`: starts at the text edge and runs out to the right, for long flows, timelines and
    small multiples.
- **Type**: 64 / 32 / 22 / 16 / 14 px, weights 400, 500 and 600. Use the system font; an embedded CJK
  font costs megabytes. Monospace is for code, identifiers and axis ticks.
- **Structure**: a hairline across the window opens each section, with small square nodes where it
  meets the frame. Do not add more rules, boxes or background bands around ordinary content.
- **Edges**: square figures and code blocks, 4 px controls, pill tabs. No cards, shadows, gradients,
  glass, coloured side stripes, uppercase eyebrows, section numbers or emoji.
- **Scrollbars**: containers inside the page use the thin styled bar from `styles.css`. Add a new
  scroll container to that rule. Leave the window's own scrollbar alone.
- **Floating layers** (a menu, a popover) keep 8 px clear of the bar, the frame and the window. They
  have a 12 px radius, 6 px padding and 6 px rows, and are as wide as their content.
- **Brightness has three steps**: `--ink` for headings and key values, `--ink-2` for text, `--ink-3`
  for captions and labels. `--ink-3` is the darkest text allowed on black.
- Change tokens in `styles.css`, not colours in components. Print styles already invert to white.

## Writing

- If the `technical-writing` skill is installed, follow it for scope, tone, evidence and format. The
  rules here are the minimum without it.
- Put the main point first in each section and paragraph. Use full sentences and concrete nouns.
- Introduce each figure in the prose, and use its caption for source, sample size and caveats.
- Label estimates and unmeasured values where they appear, not in a note at the end.
- Set `meta.lang`. The template's own controls are in English. For a document in another language, add
  that language in the document's copy of the template: in `src/doc/labels.ts`, in the text of the
  islands you use, and for the copy button in `styles.css`. All visible text follows the document's
  language, including control labels, captions, legends and `aria-label`s.

## Before you finish

1. `pnpm typecheck`, `pnpm build` and `pnpm check` pass. The check covers external requests, unfilled
   slots, repeated ids, broken anchors, heading order and text available without JavaScript.
2. Open `dist/index.html` itself, not the dev server, in a real browser at about 1440, 900 and 390 px.
   At each width, look at every section, and confirm `scrollWidth` equals the window width.
3. With JavaScript disabled, all text and the initial state of every figure are present.
4. With it enabled, there are no console errors or hydration warnings, and layout shift is 0.
5. Operate every control by pointer and by keyboard. The page height stays the same.
6. Check that no diagram, axis label or end point is cut off, and open each diagram full screen once.
7. Read only the title, summary and section names. They must say what the document is about without any
   detail from the body.
8. Compare with the source once more: nothing lost without a mention, nothing invented, nothing said
   twice.

Report the output path, its size, and anything you could not verify. `dist/` is in the template's
`.gitignore`; say so if the user wants to commit the built page.
