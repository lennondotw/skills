export interface Rendered {
  html: string;
  /** Solid's hydration bootstrap; it queues events fired before hydration. */
  bootstrap: string;
  meta: { lang: string; title: string; description: string; };
}

const escapeHtml = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

export function fillTemplate(
  template: string,
  page: Rendered,
  assets: { head: string; script: string; },
): string {
  const values: Record<string, string> = {
    lang: escapeHtml(page.meta.lang),
    title: escapeHtml(page.meta.title),
    description: escapeHtml(page.meta.description),
    head: page.bootstrap + assets.head,
    app: page.html,
    script: assets.script,
  };
  return template.replace(/<!--(\w+)-->/g, (slot, name: string) => {
    const value = values[name];
    if (value === undefined) throw new Error(`Unknown template slot ${slot}`);
    return value;
  });
}
