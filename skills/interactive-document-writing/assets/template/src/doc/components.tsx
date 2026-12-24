import type { Component, ComponentProps } from "solid-js";
import { splitProps } from "solid-js";
import { Dynamic } from "solid-js/web";
import { meta } from "../content.mdx";
import { islands } from "../islands";
import { BarChart } from "./bar-chart";
import { Figure as BaseFigure, wideAttribute } from "./figure";
import { labels } from "./labels";

const text = labels(meta.lang);

type Props = Record<string, any>;

interface UsedIsland {
  id: string;
  name: string;
  props: Props;
}
let used: UsedIsland[] = [];
export const takeIslands = () => {
  const result = used;
  used = [];
  return result;
};

/** Marks where an island goes; entry-server renders it separately so it can hydrate alone. */
const island = (name: string): Component<Props> => (all) => {
  if ("children" in all && all.children) throw new Error(`Island ${name} cannot take children`);
  const [own, props] = splitProps(all, ["wide", "children"]);
  const entry = { id: `i${used.length}-`, name, props: { ...props } };
  used.push(entry);
  return (
    <div
      data-island={name}
      data-island-id={entry.id}
      data-props={JSON.stringify(entry.props)}
      data-wide={wideAttribute(own.wide)}
    >
      {`@@ISLAND:${used.length - 1}@@`}
    </div>
  );
};

/** The figure as MDX uses it: the language comes from the document. */
const Figure = (props: Omit<ComponentProps<typeof BaseFigure>, "lang">) => (
  <BaseFigure lang={meta.lang} {...props} />
);

function Diagram(props: { svg: string; label: string; caption?: string; wide?: string; }) {
  return (
    <Figure caption={props.caption} wide={props.wide} expand>
      <div
        class="scroll diagram"
        role="img"
        aria-label={props.label}
        tabindex="0"
        data-zoom=""
        innerHTML={props.svg}
      />
    </Figure>
  );
}

function Picture(
  props: {
    src: string;
    alt: string;
    caption?: string;
    wide?: string;
    width: string;
    height: string;
  },
) {
  return (
    <Figure caption={props.caption} wide={props.wide === "" ? true : props.wide} expand>
      <div class="picture" data-zoom="">
        <img src={props.src} alt={props.alt} width={props.width} height={props.height} />
      </div>
    </Figure>
  );
}

function CodeBlock(all: Props) {
  const [own, rest] = splitProps(all, ["data-title", "data-lang", "children", "tabindex"]);
  return (
    <figure class="code">
      <div class="code-bar">
        <span>{own["data-title"] ?? own["data-lang"]}</span>
        <button type="button" data-copy="" aria-label={text.copy}>
          <span />
        </button>
      </div>
      <pre {...rest} tabindex="0">{own.children}</pre>
    </figure>
  );
}

const heading = (tag: "h2" | "h3"): Component<Props> => (props) => (
  <Dynamic component={tag} id={props.id}>
    {props.id === "footnote-label" ? text.footnotes : props.children}
    <a class="anchor" href={`#${props.id}`} aria-hidden="true" tabindex="-1">#</a>
  </Dynamic>
);

const tags = [
  "a",
  "blockquote",
  "br",
  "code",
  "del",
  "em",
  "h4",
  "h5",
  "h6",
  "hr",
  "input",
  "li",
  "ol",
  "p",
  "section",
  "span",
  "strong",
  "sup",
  "tbody",
  "td",
  "th",
  "thead",
  "tr",
  "ul",
];

/** MDX passes tag names as strings, which Solid cannot call, so every tag gets a component. */
export const components: Record<string, Component<any>> = {
  ...Object.fromEntries(
    tags.map((tag) => [tag, (props: Props) => <Dynamic component={tag} {...props} />]),
  ),
  ...Object.fromEntries(Object.keys(islands).map((name) => [name, island(name)])),
  h2: heading("h2"),
  h3: heading("h3"),
  pre: CodeBlock,
  table: (props: Props) => (
    <div class="scroll data-table" tabindex="0">
      <table>{props.children}</table>
    </div>
  ),
  BarChart,
  Figure,
  Diagram,
  Picture,
};
