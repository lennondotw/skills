import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build, type Rollup } from "vite";
import { fillTemplate, type Rendered } from "./page.mts";

const serverDir = resolve("node_modules/.document-server");

await rm(serverDir, { recursive: true, force: true });
const [, client] = await Promise.all([
  build({
    logLevel: "warn",
    build: { ssr: "src/entry-server.tsx", outDir: serverDir, minify: false },
  }),
  build({
    logLevel: "warn",
    build: {
      write: false,
      assetsInlineLimit: Number.MAX_SAFE_INTEGER,
      cssCodeSplit: false,
      modulePreload: false,
      rollupOptions: { input: "src/entry-client.tsx", output: { format: "iife" } },
    },
  }),
]);

const { renderDocument } = (await import(
  pathToFileURL(resolve(serverDir, "entry-server.js")).href
)) as { renderDocument: () => Rendered; };

const files = (Array.isArray(client) ? client : [client]).flatMap(
  (result) => (result as Rollup.RollupOutput).output,
);
const css = files
  .filter((file) => file.type === "asset" && file.fileName.endsWith(".css"))
  .map((file) => String((file as Rollup.OutputAsset).source))
  .join("\n");
const chunks = files.filter((file) => file.type === "chunk");
if (chunks.length !== 1) throw new Error(`Expected one client chunk, got ${chunks.length}`);

// A literal closing tag inside inlined code would end the element early.
const html = fillTemplate(await readFile("index.html", "utf8"), renderDocument(), {
  head: `<style>${css.replaceAll("</style", "<\\/style")}</style>`,
  script: `<script>${chunks[0]!.code.replace(/<\/(script)/gi, "<\\/$1")}</script>`,
});
await mkdir("dist", { recursive: true });
await writeFile("dist/index.html", html);
console.log(`dist/index.html ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB`);
