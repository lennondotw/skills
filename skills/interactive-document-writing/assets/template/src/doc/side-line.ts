/**
 * Marks the side where the browser keeps a narrow column of its own beside the page, as Safari does
 * on a folded iPhone. The page is laid out narrower there, but the safe area still reads 0, so CSS
 * alone cannot tell.
 */
export function setUpSideLine() {
  // In an embedded page the difference is the host's layout, and a mouse means a desktop side panel.
  if (window !== parent || !matchMedia("(pointer: coarse)").matches) return;
  const root = document.documentElement;
  const update = () => {
    // The column is 84px. Scrollbars are narrower, and sidebars such as the iPad's are wider.
    // With viewport-fit=cover, safe areas are already part of clientWidth.
    const column = outerWidth - root.clientWidth;
    if (column < 40 || column > 160) delete root.dataset.browserColumn;
    // The column stays with the camera, which is on the left only after a counter-clockwise turn.
    else root.dataset.browserColumn = screen.orientation.angle === 90 ? "left" : "right";
  };
  // When the phone turns, Safari updates outerWidth about a frame after the last event and announces
  // nothing, so reading it inside the event gives the old width.
  let timer = 0;
  const updateSoon = () => {
    clearTimeout(timer);
    timer = window.setTimeout(update, 100);
  };
  update();
  addEventListener("resize", updateSoon);
  // Turning the phone half way round swaps the sides without a resize.
  screen.orientation.addEventListener("change", updateSoon);
}
