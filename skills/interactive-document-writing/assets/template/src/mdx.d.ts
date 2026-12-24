declare module "*.mdx" {
  import type { Component } from "solid-js";
  export const meta: import("./doc/meta").DocumentMeta;
  const Content: Component<{ components?: Record<string, Component<any>>; }>;
  export default Content;
}
