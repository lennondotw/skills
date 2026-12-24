const en = {
  contents: "Contents",
  copy: "Copy code",
  footnotes: "Notes",
  expand: "View full screen",
  close: "Close",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  resetZoom: "Reset zoom",
};

/** Text of the template's own controls. Add a table here for another document language. */
export function labels(lang: string) {
  const table = { en }[lang.split("-")[0]!];
  if (!table) throw new Error(`src/doc/labels.ts has no labels for "${lang}"`);
  return table;
}
