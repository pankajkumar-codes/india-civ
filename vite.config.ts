import { defineConfig, type Plugin, type ResolvedConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { fileURLToPath } from "node:url";
import { LATE_FILES } from "./src/core/late";

// Web build only: start every startup download as soon as the HTML arrives (#49). Without this the browser fetches
// index.js, then the data loader, then the 21 data files, and only then the app code, one step after another.
// Adds <link rel="modulepreload"> for the data loader and the app code (with their imports) and
// <link rel="preload" as="fetch"> for each data file the loader fetches at startup. Files in LATE_FILES
// (src/core/late.ts) are left out: they load after the map appears.
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function bootPreload(): Plugin {
  let config: ResolvedConfig;
  return {
    name: "indiaciv-boot-preload",
    apply: "build",
    configResolved(c) { config = c; },
    // data files ship whitespace-free (lossless: same JSON, about 0.4 MB less to decompress and parse)
    generateBundle(_opts, bundle) {
      for (const f of Object.values(bundle)) {
        if (f.type !== "asset" || !f.fileName.endsWith(".json")) continue;
        const text = typeof f.source === "string" ? f.source : new TextDecoder().decode(f.source);
        f.source = JSON.stringify(JSON.parse(text));
      }
    },
    transformIndexHtml: {
      order: "post",
      handler(_html, ctx) {
        const bundle = ctx.bundle; if (!bundle) return;
        const chunks = Object.values(bundle).filter((c) => c.type === "chunk");
        // the chunk holding a module (app.ts shares its chunk with the modules only it imports, so it has no facade)
        const holding = (end: string) => chunks.find((c) => c.moduleIds.some((id) => id.replace(/\\/g, "/").endsWith(end)));
        const loader = holding("/src/core/data-web.ts"), app = holding("/src/app.ts");
        if (!loader || !app) throw new Error("indiaciv-boot-preload: data-web or app chunk not found");
        const entry = chunks.find((c) => c.isEntry);
        const mods = new Set<string>();
        const walk = (name: string) => {
          if (mods.has(name) || name === entry?.fileName) return; mods.add(name);
          const c = bundle[name]; if (c?.type === "chunk") c.imports.forEach(walk);
        };
        walk(loader.fileName); walk(app.fileName);
        // data asset files the loader references, as emitted (assetsDir/name-hash.json)
        const dir = config.build.assetsDir.replace(/^\/|\/$/g, "");
        const files = [...new Set(loader.code.match(new RegExp(`${esc(dir)}/[\\w.-]+\\.json`, "g")) ?? [])];
        const isLate = (f: string) => LATE_FILES.some((n) => new RegExp(`/${n}-[\\w-]+\\.json$`).test(f));
        for (const n of LATE_FILES) if (files.filter((f) => new RegExp(`/${n}-[\\w-]+\\.json$`).test(f)).length !== 1) {
          throw new Error(`indiaciv-boot-preload: late data file ${n} must appear once in the data-web lateUrls glob`);
        }
        // startup fetches use relative-to-base asset URLs; the links must match them exactly or files download twice
        const url = (f: string) => config.base + f;
        const data = files.filter((f) => !isLate(f)).map(url);
        return [
          ...[...mods].map((m) => ({ tag: "link", attrs: { rel: "modulepreload", crossorigin: true, href: url(m) }, injectTo: "head" as const })),
          ...data.map((u) => ({ tag: "link", attrs: { rel: "preload", as: "fetch", crossorigin: true, href: u }, injectTo: "head" as const })),
        ];
      },
    },
  };
}

// `vite build` -> dist/index.html, one offline file that also runs inside a sandboxed frame.
// `vite build --mode web` -> dist-web/, normal multi-file build: hashed JS chunks (three.js lazy) + hashed data JSON fetched at boot.
export default defineConfig(({ mode }) => {
  const web = mode === "web";
  return {
    resolve: { alias: { "@databoot": fileURLToPath(new URL(web ? "./src/core/data-none.ts" : "./src/core/data-inline.ts", import.meta.url)) } },
    plugins: web ? [bootPreload()] : [viteSingleFile()],
    build: web
      ? { outDir: "dist-web", target: "es2020", assetsInlineLimit: 0, chunkSizeWarningLimit: 1500 }
      : { assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 6000 },
  };
});
