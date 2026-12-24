import tailwindcss from "@tailwindcss/vite";
import { readFile } from "node:fs/promises";
import { defineConfig, type Plugin } from "vite";
import solid from "vite-plugin-solid";
import { mdxPlugin } from "./scripts/markdown.mts";
import { fillTemplate, type Rendered } from "./scripts/page.mts";

/** Serves the same prerendered page in dev that the build writes to disk. */
function prerenderedDev(): Plugin {
  return {
    name: "prerendered-dev",
    configureServer(server) {
      return () => {
        server.middlewares.use(async (request, response, next) => {
          if (!request.headers.accept?.includes("text/html")) return next();
          try {
            const { renderDocument } = (await server.ssrLoadModule("/src/entry-server.tsx")) as {
              renderDocument: () => Rendered;
            };
            const page = fillTemplate(await readFile("index.html", "utf8"), renderDocument(), {
              head: '<link rel="stylesheet" href="/src/styles.css" />',
              script: '<script type="module" src="/src/entry-client.tsx"></script>',
            });
            response.setHeader("Content-Type", "text/html");
            response.end(await server.transformIndexHtml("/", page));
          } catch (error) {
            next(error);
          }
        });
      };
    },
    hotUpdate({ file }) {
      if (/\.(mdx|tsx?)$/.test(file)) this.environment.hot.send({ type: "full-reload" });
    },
  };
}

export default defineConfig({
  appType: "custom",
  plugins: [
    mdxPlugin(),
    solid({ ssr: true, hot: false, extensions: [".mdx"] }),
    tailwindcss(),
    prerenderedDev(),
  ],
  // Kobalte ships uncompiled JSX, so the server build must bundle it.
  ssr: { noExternal: true },
});
