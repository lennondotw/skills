import { generateHydrationScript, NoHydration, renderToString } from "solid-js/web";
import Content, { meta } from "./content.mdx";
import { components, takeIslands } from "./doc/components";
import { Document, SectionBar } from "./doc/document";
import { islands } from "./islands";

const decode = (html: string) =>
  html.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll(
    "&amp;",
    "&",
  );

export function renderDocument() {
  takeIslands();
  // Prose is static HTML: no hydration markers, and no client code for it.
  const page = renderToString(() => (
    <NoHydration>
      <Document meta={meta}>
        <Content components={components} />
      </Document>
    </NoHydration>
  ));
  const sections = [
    ...page.matchAll(/<section\s*><h2 id="([^"]+)"[^>]*>([\s\S]*?)<a class="anchor"/g),
  ].map(
    ([, id, title]) => ({ id: id!, title: decode(title!.replace(/<[^>]+>/g, "")) }),
  );
  if (sections.length !== page.match(/<section\s*>/g)?.length) {
    throw new Error("The section bar could not read every section heading");
  }
  // Two sections or fewer need no way to jump between them.
  const bar = sections.length > 2
    ? renderToString(() => (
      <NoHydration>
        <SectionBar lang={meta.lang} title={meta.title} sections={sections} />
      </NoHydration>
    ))
    : "";
  const used = takeIslands();
  const html = page.replace("@@SECTIONS@@", () => bar).replace(
    /@@ISLAND:(\d+)@@/g,
    (_, index: string) => {
      const island = used[Number(index)]!;
      const Component = islands[island.name]!;
      return renderToString(() => <Component {...island.props} />, { renderId: island.id });
    },
  );
  return {
    html,
    bootstrap: generateHydrationScript(),
    meta: { lang: meta.lang, title: meta.title, description: meta.summary },
  };
}
