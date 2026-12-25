import mdx from "@mdx-js/rollup";
import rehypeShiki from "@shikijs/rehype";
import {
  transformerMetaHighlight,
  transformerNotationDiff,
  transformerNotationFocus,
} from "@shikijs/transformers";
import { renderMermaidSVG } from "beautiful-mermaid";
import type { Element, Root } from "hast";
import { imageSize } from "image-size";
import type { Code, Image, Root as MdastRoot } from "mdast";
import { readFileSync } from "node:fs";
import { dirname, extname, resolve } from "node:path";
import rehypeSlug from "rehype-slug";
import remarkCjkFriendly from "remark-cjk-friendly";
import remarkGfm from "remark-gfm";
import { createCssVariablesTheme, type ShikiTransformer } from "shiki";
import { SKIP, visit } from "unist-util-visit";
import type { Plugin } from "vite";
import { splitUnbroken } from "../src/doc/unbroken";

const metaValue = (meta: string | null | undefined, key: string) =>
  meta?.match(new RegExp(`${key}="([^"]*)"`))?.[1];

/** "wide" fills the frame; wide="right" starts at the text and runs out to the right. */
const wideValue = (meta: string | null | undefined) =>
  /\bwide="right"/.test(meta ?? "") ? "right" : /\bwide\b/.test(meta ?? "") ? "true" : undefined;

const jsxElement = (name: string, attributes: Record<string, string | undefined>) =>
  ({
    type: "mdxJsxFlowElement",
    name,
    attributes: Object.entries(attributes)
      .filter((entry) => entry[1] !== undefined)
      .map(([key, value]) => ({ type: "mdxJsxAttribute", name: key, value })),
    children: [],
  }) as never;

/**
 * The library's own canvas can be narrower than its drawing, which cuts off the last node.
 * This measures the shapes and labels instead, so the SVG fits them exactly.
 */
function fitCanvas(svg: string): string {
  const body = svg.replace(/<(defs|style)>[\s\S]*?<\/\1>/g, "");
  const xs: number[] = [];
  const ys: number[] = [];
  const add = (x: number, y: number) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error("Unreadable diagram geometry");
    xs.push(x);
    ys.push(y);
  };
  for (
    const [, tag, source] of body.matchAll(
      /<(rect|circle|ellipse|line|polyline|polygon|text|path)\b([^>]*)>/g,
    )
  ) {
    const text = (name: string) => source!.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
    const number = (name: string) => Number(text(name) ?? 0);
    if (tag === "rect") {
      add(number("x"), number("y"));
      add(number("x") + number("width"), number("y") + number("height"));
    } else if (tag === "circle" || tag === "ellipse") {
      const rx = number(tag === "circle" ? "r" : "rx");
      const ry = number(tag === "circle" ? "r" : "ry");
      add(number("cx") - rx, number("cy") - ry);
      add(number("cx") + rx, number("cy") + ry);
    } else if (tag === "line") {
      add(number("x1"), number("y1"));
      add(number("x2"), number("y2"));
    } else if (tag === "text") {
      add(number("x"), number("y"));
    } else if (tag === "path") {
      const values = (text("d") ?? "").match(/-?[\d.]+/g)?.map(Number) ?? [];
      for (let i = 0; i + 1 < values.length; i += 2) add(values[i]!, values[i + 1]!);
    } else {
      for (const point of text("points")!.trim().split(/\s+/)) {
        const [x, y] = point.split(",").map(Number);
        add(x!, y!);
      }
    }
  }
  // Labels without a box, such as sequence messages, can be the widest thing in the drawing.
  for (const [, source, content] of body.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)) {
    const size = Number(source!.match(/font-size="([\d.]+)"/)?.[1] ?? 14);
    const width = [...content!].reduce((sum, char) => sum + size * (char > "\u2e7f" ? 1 : 0.6), 0);
    const x = Number(source!.match(/\sx="([^"]*)"/)?.[1] ?? 0);
    const anchor = source!.match(/text-anchor="(\w+)"/)?.[1] ?? "start";
    const left = anchor === "middle" ? x - width / 2 : anchor === "end" ? x - width : x;
    xs.push(left, left + width);
  }
  const left = Math.floor(Math.min(...xs)) - 1;
  const top = Math.floor(Math.min(...ys)) - 1;
  const width = Math.ceil(Math.max(...xs)) + 1 - left;
  const height = Math.ceil(Math.max(...ys)) + 1 - top;
  return svg.replace(
    /viewBox="[^"]*" width="[^"]*" height="[^"]*"/,
    `viewBox="${left} ${top} ${width} ${height}" width="${width}" height="${height}"`,
  );
}

let diagramCount = 0;

/** Renders a diagram to an SVG that cannot affect, or be affected by, the rest of the page. */
function renderDiagram(source: string): string {
  const id = `diagram-${diagramCount++}`;
  const svg = fitCanvas(renderMermaidSVG(source, {
    bg: "var(--canvas)",
    fg: "var(--ink)",
    line: "var(--ink-3)",
    accent: "var(--ink-2)",
    muted: "var(--ink-2)",
    surface: "var(--surface)",
    border: "var(--line-strong)",
    transparent: true,
  }));
  const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]!);
  let scoped = svg
    // The library asks Google Fonts for its typeface; the document uses its own stack.
    .replace(/@import url\([^)]*\);?/g, "")
    .replace(/font-family:[^;}]+/g, "font-family: var(--font-sans)")
    .replace(
      /<style>([\s\S]*?)<\/style>/g,
      (_, css: string) => `<style>#${id} {${css.replace(/(^|[\s}])svg\s*\{/g, "$1& {")}}</style>`,
    )
    .replace("<svg ", `<svg id="${id}" `)
    // The stylesheet sizes the diagram from the width it was drawn at.
    .replace(/ style="/, ` style="--drawn:${svg.match(/ width="(\d+)"/)![1]}px;`);
  for (const name of ids) {
    scoped = scoped
      .replaceAll(`id="${name}"`, `id="${id}-${name}"`)
      .replaceAll(`url(#${name})`, `url(#${id}-${name})`);
  }
  return scoped;
}

/** Turns ```mermaid fences into <Diagram svg caption label wide />. */
function remarkDiagram() {
  return (tree: MdastRoot) => {
    visit(tree, "code", (node: Code, index, parent) => {
      if (node.lang !== "mermaid" || !parent || index === undefined) return;
      const label = metaValue(node.meta, "label");
      if (!label) throw new Error('A mermaid block needs label="…" that says what it shows');
      parent.children[index] = jsxElement("Diagram", {
        svg: renderDiagram(node.value),
        label,
        caption: metaValue(node.meta, "caption"),
        wide: wideValue(node.meta),
      });
    });
  };
}

const mediaTypes: Record<string, string> = {
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
};

/** Turns a paragraph that holds one image into a figure with the file inlined. */
function remarkPicture() {
  return (tree: MdastRoot, file: { path: string; }) => {
    visit(tree, "image", (node: Image, _index, parent) => {
      if (parent?.type !== "paragraph" || parent.children.length !== 1) {
        throw new Error(`Put the image ${node.url} in a paragraph of its own`);
      }
    });
    tree.children = tree.children.map((block) => {
      const image = block.type === "paragraph" ? block.children[0] : undefined;
      if (image?.type !== "image") return block;
      const type = mediaTypes[extname(image.url).toLowerCase()];
      if (!type || /^[a-z]+:/i.test(image.url)) {
        throw new Error(`${image.url} must be a local image file, so that it can be inlined`);
      }
      if (!image.alt) throw new Error(`${image.url} needs alt text`);
      const bytes = readFileSync(resolve(dirname(file.path), image.url));
      const { width, height } = imageSize(bytes);
      return jsxElement("Picture", {
        src: `data:${type};base64,${bytes.toString("base64")}`,
        alt: image.alt,
        caption: image.title?.replace(/\s*\|\s*wide(=right)?$/, ""),
        wide: image.title?.match(/\|\s*wide(=right)?$/)?.[0].replace(/^\|\s*wide=?/, "")
          ?? undefined,
        width: String(width),
        height: String(height),
      });
    });
  };
}

/** Groups each h2 and what follows into a <section>, which the stylesheet lays out. */
function rehypeSections() {
  return (tree: Root) => {
    const children: Root["children"] = [];
    let section: Element | undefined;
    for (const node of tree.children) {
      if (node.type === "element" && node.tagName === "h2") {
        section = { type: "element", tagName: "section", properties: {}, children: [] };
        children.push(section);
      }
      if (section && node.type !== ("mdxjsEsm" as never)) section.children.push(node as Element);
      else children.push(node);
    }
    tree.children = children;
  };
}

/** Keeps names and numeric ranges on one line, everywhere but in code blocks. */
function rehypeUnbroken() {
  return (tree: Root) => {
    visit(tree, (node, index, parent) => {
      if (node.type === "element" && node.tagName === "pre") return SKIP;
      if (node.type !== "text" || !parent || index === undefined) return;
      const parts = splitUnbroken(node.value);
      if (parts.length === 1) return;
      const children = parts.map((value, part) => {
        const text = { type: "text" as const, value };
        return part % 2
          ? {
            type: "element" as const,
            tagName: "span",
            properties: { className: ["unbroken"] },
            children: [text],
          }
          : text;
      });
      parent.children.splice(index, 1, ...children);
      return index + children.length;
    });
  };
}

/** Carries the fence's title and language to the CodeBlock component. */
const codeMeta: ShikiTransformer = {
  name: "code-meta",
  pre(node) {
    node.properties["data-lang"] = this.options.lang;
    const title = metaValue(this.options.meta?.__raw, "title");
    if (title) node.properties["data-title"] = title;
  },
  line(node, line) {
    if (this.options.lang !== "diff") return;
    const sign = this.source.split("\n")[line - 1]?.[0];
    if (sign === "+") this.addClassToHast(node, "added");
    if (sign === "-") this.addClassToHast(node, "removed");
  },
};

export function mdxPlugin(): Plugin {
  return {
    enforce: "pre",
    ...mdx({
      jsx: true,
      jsxImportSource: "solid-js",
      elementAttributeNameCase: "html",
      stylePropertyNameCase: "css",
      // Without it, bold that ends in Chinese, Japanese or Korean punctuation does not close.
      remarkPlugins: [remarkGfm, remarkCjkFriendly, remarkDiagram, remarkPicture],
      remarkRehypeOptions: {
        footnoteBackLabel: (index) => `↩ ${index + 1}`,
        // iOS draws a bare U+21A9 as an emoji; U+FE0E asks for the text form.
        footnoteBackContent: (_, reference) => [
          { type: "text", value: "\u21A9\uFE0E" },
          ...(reference > 1
            ? [{
              type: "element" as const,
              tagName: "sup",
              properties: {},
              children: [{ type: "text" as const, value: String(reference) }],
            }]
            : []),
        ],
      },
      rehypePlugins: [
        rehypeSlug,
        [
          rehypeShiki,
          {
            theme: createCssVariablesTheme({ name: "document", variablePrefix: "--code-" }),
            defaultLanguage: "text",
            transformers: [
              codeMeta,
              transformerMetaHighlight(),
              transformerNotationDiff(),
              transformerNotationFocus(),
            ],
          },
        ],
        rehypeUnbroken,
        rehypeSections,
      ],
    }),
  } as Plugin;
}
