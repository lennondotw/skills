---
name: skip-sliver-margins
description: Choose how a centered, width-limited page or panel meets the window edge as the window narrows. Use when side borders, a different outer background, a grid or other decoration leaves a thin awkward strip beside the content just before the layout goes full width, or when a layout with plain empty margins jumps at a breakpoint for no reason.
---

# Skip Sliver Margins

## Principle

A narrow margin looks wrong only when something draws its edge. Decide by what is visible there:

| Beside the content                                         | As the window narrows                         |
| ---------------------------------------------------------- | --------------------------------------------- |
| Nothing: same background, no border, no shadow             | Let the margin shrink to zero. No breakpoint. |
| A visible edge: border, other background, grid, side rails | Go full width while the margin is still wide. |

## No visible edge: stay continuous

```css
.page {
  width: min(100%, 1140px);
  margin-inline: auto;
  padding-inline: 24px;
}
```

The margin reaches zero exactly when the page starts to shrink, so nothing jumps. The padding keeps
the text off the window edge. A breakpoint here would only add a jump.

## Visible edge: skip the sliver

```css
.page {
  width: min(100%, 1140px);
  margin-inline: auto;
  border-inline: 1px solid var(--line);
}

/* 1140px + 2 × 24px, one grid cell on each side. */
@media (width < 1188px) {
  .page {
    width: 100%;
    border-inline: 0;
  }
}
```

- Set the breakpoint to the content width plus twice the narrowest margin that still looks
  deliberate. One full unit of the decoration is a good minimum, such as one grid cell.
- Change everything that marks the edge at the same breakpoint: border, radius, shadow, grid and
  corner marks. One left behind draws the sliver again.
- Move marks that sat on the edge inside the window, or the window cuts them in half.

## Keep the text still

At the jump, only the frame should move. Center the text column in the frame, and give it a width that
is the same just above and just below the breakpoint. Text aligned to the frame's edge moves outward
by the skipped margin, which is acceptable for a toolbar but distracting for a paragraph.

## Checks

- Drag the window slowly through the breakpoint: the margin is either clearly wide or gone.
- The paragraph being read keeps its position and line breaks across the jump.
- With no visible edge, no width makes the layout jump.
- Test with scrollbars that take up space. Media queries include the scrollbar, so the real margins
  are narrower by half its width.
