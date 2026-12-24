---
name: animate-in-destination-space
description: Animate a floating element back to a place in scrolling content by first moving it into the coordinate space that the destination scrolls in. Use when a lightbox image, expanded card, dropped item or popover returns to its origin and gets thrown around, lags, chases its target or lands in the wrong place because the user scrolls during the animation.
---

# Animate in the Destination's Space

## Principle

Before an element travels to a destination, put it in the coordinate space that the destination
scrolls in. Scrolling then moves both together, and the spring only covers the distance between them.

An overlay fixed to the window has a moving target as soon as the user scrolls. Restarting the spring
on every scroll event does not fix this: the element is always behind, and each restart feeds the
scroll speed into it.

## Bad Pattern

```ts
// The element is position: fixed, so its target changes on every scroll.
addEventListener("scroll", () => {
  const rect = destination.getBoundingClientRect();
  springTo(y, rect.top);
});
```

## Page scroll

Switch from `fixed` to `absolute` when the return starts. Convert the position in the same frame, so
that nothing moves on screen.

```ts
function startReturn() {
  const speed = y.getVelocity();
  y.stop();
  element.style.position = "absolute";
  y.jump(y.get() + scrollY); // Window to page coordinates.
  springTo(y, destination.getBoundingClientRect().top + scrollY, { velocity: speed });
}

function reopen() {
  const speed = y.getVelocity();
  y.stop();
  element.style.position = "fixed";
  y.jump(y.get() - scrollY); // Page to window coordinates.
  springTo(y, openTop, { velocity: speed });
}
```

- Convert `x` with `scrollX` if the page scrolls sideways.
- Read the speed before stopping the animation. A jump usually resets it to zero.
- `absolute` is relative to the nearest positioned ancestor. Make the element a child of `body`, or
  subtract that ancestor's page position. A modal `<dialog>` is in the top layer, where `absolute` is
  already relative to the page.
- Leave scrolling unlocked during the return. Do not handle wheel or touch events on the overlay.

## Nested scroll container

When the destination is inside its own scroll container, placing the element in that container would
make it scroll along, but the container also clips it. Keep the element outside and animate the
remaining offset instead:

```ts
// offset springs from the current distance to 0. The anchor is never animated.
function draw() {
  const anchor = destination.getBoundingClientRect();
  element.style.transform = `translate(${anchor.left + offsetX.get()}px, ${
    anchor.top + offsetY.get()
  }px)`;
}
```

Call `draw` on every animation frame until the return ends. This works with any number of nested
containers. The browser may scroll before the script runs, so the element can trail by one frame
during a fast scroll. Prefer the page version when only the page scrolls.

## Checks

- Freeze the animation at the switch: the element stays on the same pixel.
- Scroll quickly during the return: the distance between the element and its destination keeps
  shrinking, apart from the spring's own overshoot.
- Reopen halfway, and again while scrolling: no jump and no pause.
- Resize during the return: the destination itself moved, so measure it again and retarget once.
- The element is not cut off by an ancestor with `overflow` set, and the original reappears exactly
  where the element lands.
