import { readFile } from "node:fs/promises";

const html = await readFile("dist/index.html", "utf8");
const markup = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, "");
const css = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map((match) => match[1]).join(
  "\n",
);
const problems: string[] = [];

for (
  const [tag] of markup.matchAll(
    /<(?:link|script|img|source|video|audio|iframe|image|use)\b[^>]*>/g,
  )
) {
  const url = tag.match(/\b(?:src|href|srcset|poster)="([^"]*)"/)?.[1];
  if (url && !/^(data:|#|blob:)/.test(url)) {
    problems.push(`loads an external file: ${url.slice(0, 80)}`);
  }
}
if (/@import/.test(css)) problems.push("CSS has an @import");
for (const [, url] of css.matchAll(/url\(\s*["']?([^"')]+)/g)) {
  if (!/^(data:|#)/.test(url!)) problems.push(`CSS loads ${url!.slice(0, 80)}`);
}
if (/<!--(lang|title|description|head|app|script)-->/.test(markup)) {
  problems.push("a template slot was not filled");
}
if (/ISLAND:\d+/.test(markup)) problems.push("an island was not prerendered");

const ids = [...markup.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]!);
const repeated = ids.filter((id, index) => ids.indexOf(id) !== index);
if (repeated.length) problems.push(`repeated ids: ${[...new Set(repeated)].join(", ")}`);
for (const [, target] of markup.matchAll(/<a\b[^>]*\bhref="#([^"]+)"/g)) {
  if (!ids.includes(decodeURIComponent(target!))) problems.push(`broken anchor #${target}`);
}

const headings = [...markup.matchAll(/<h([1-6])\b/g)].map((match) => Number(match[1]));
if (headings.filter((level) => level === 1).length !== 1) {
  problems.push("the page needs exactly one h1");
}
headings.forEach((level, index) => {
  if (index > 0 && level > headings[index - 1]! + 1) {
    problems.push(`heading jumps from h${headings[index - 1]} to h${level}`);
  }
});

const words = markup.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().length;
if (words < 200) problems.push("almost no text is readable without JavaScript");

console.log(
  `${
    (Buffer.byteLength(html) / 1024).toFixed(0)
  } KB, ${words} characters readable without JavaScript`,
);
if (problems.length) {
  console.error(problems.map((problem) => `- ${problem}`).join("\n"));
  process.exit(1);
}
