import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import preact from "@preact/preset-vite";
import { defineConfig } from "vite";
import type { Plugin } from "vite";

/** Writes sw.js with the list of built files, so the app works offline after one visit. */
function serviceWorker(): Plugin {
  let out = "dist";
  const skip = /(\.zip|\.map|sw\.js|social\.png|\.DS_Store)$/;
  return {
    name: "service-worker",
    apply: "build",
    configResolved: (config) => { out = config.build.outDir; },
    closeBundle() {
      const files = readdirSync(out, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile()).map((f) => relative(out, join(f.parentPath, f.name))).filter((f) => !skip.test(f)).sort();
      const hash = createHash("sha256");
      const source = readFileSync("src/sw.js", "utf8");
      hash.update(source);
      for (const file of files) hash.update(file).update(readFileSync(join(out, file)));
      const list = files.map((f) => (f === "index.html" ? "./" : f));
      writeFileSync(join(out, "sw.js"), source
        .replace("self.__FILES__", JSON.stringify(list))
        .replace("self.__VERSION__", JSON.stringify(hash.digest("hex").slice(0, 12))));
    },
  };
}

/** Fetches the app alongside the small script that picks the language, not after it. */
function preloadApp(): Plugin {
  return {
    name: "preload-app",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler: (_, { bundle }) => Object.values(bundle ?? {})
        .filter((file) => file.type === "chunk" && file.facadeModuleId?.endsWith("/src/main.tsx"))
        .map((file) => ({ tag: "link", attrs: { rel: "modulepreload", crossorigin: true, href: `./${file.fileName}` }, injectTo: "head" as const })),
    },
  };
}

/** The app, the extension and the release share one version number. */
const { version } = JSON.parse(readFileSync("../extension/manifest.json", "utf8")) as { version: string };

export default defineConfig({
  define: { __VERSION__: JSON.stringify(version) },
  base: "./",
  plugins: [preact(), preloadApp(), serviceWorker()],
  build: { target: "es2022", assetsInlineLimit: 0 },
});
