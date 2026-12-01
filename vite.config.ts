import { defineConfig, type Plugin, type ResolvedConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { LATE_FILES, DETAILS, splitDetail, type DetailFile } from "./src/core/late";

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
        if (loader.code.includes("__VITE_ASSET__")) throw new Error("indiaciv-boot-preload: a split data URL was left unresolved (see splitData)");
        const entry = chunks.find((c) => c.isEntry);
        const mods = new Set<string>();
        const walk = (name: string) => {
          if (mods.has(name) || name === entry?.fileName) return; mods.add(name);
          const c = bundle[name]; if (c?.type === "chunk") c.imports.forEach(walk);
        };
        walk(loader.fileName); walk(app.fileName);
        // data asset files the loader references, as emitted (assetsDir/name-hash.json)
        const dir = config.build.assetsDir.replace(/^\/|\/$/g, "");
        // (detail halves, <name>.d-<hash>.json, are fetched after the map appears: never preloaded)
        const files = [...new Set(loader.code.match(new RegExp(`${esc(dir)}/[\\w.-]+\\.json`, "g")) ?? [])].filter((f) => !/\.d-[\w-]+\.json$/.test(f));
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

// Web build only: `import url from "../../data/<file>.json?split=light&url"` (or `?split=detail&url`) gives the URL of that file
// without (or with only) its detail fields, as listed in DETAILS (src/core/late.ts, #74). Both halves are emitted as
// their own content-hashed assets, so a change to either the data or the DETAILS list gives them new names.
function splitData(): Plugin {
  let serve = false;
  return {
    name: "indiaciv-split-data",
    enforce: "pre",
    configResolved(c) { serve = c.command === "serve"; },
    load(id) {
      const m = /^(.*\/data\/(\w+)\.json)\?split=(light|detail)&url$/.exec(id.replace(/\\/g, "/")); if (!m) return;
      const [, file, name, half] = m;
      if (!(name in DETAILS)) throw new Error(`indiaciv-split-data: ${name} is not listed in DETAILS (src/core/late.ts)`);
      this.addWatchFile(file);
      const { light, detail } = splitDetail(JSON.parse(readFileSync(file, "utf8")), DETAILS[name as DetailFile]);
      const json = JSON.stringify(half === "light" ? light : detail);
      if (serve) return `export default ${JSON.stringify("data:application/json," + encodeURIComponent(json))};`;
      const ref = this.emitFile({ type: "asset", name: half === "light" ? `${name}.json` : `${name}.d.json`, source: json });
      // Vite's own asset placeholder (checked with Vite 6.4), so the URL comes out as "<base>assets/<name>-<hash>.json"
      // exactly like ?url imports; Rollup's import.meta.ROLLUP_FILE_URL_ gives new URL(..., import.meta.url) instead,
      // which the preload links would not match. bootPreload fails the build if a placeholder is left unreplaced.
      return `export default "__VITE_ASSET__${ref}__";`;
    },
  };
}

// `vite build` -> dist/index.html, one offline file that also runs inside a sandboxed frame.
// `vite build --mode web` -> dist-web/, normal multi-file build: hashed JS chunks (three.js lazy) + hashed data JSON fetched at boot.
export default defineConfig(({ mode }) => {
  const web = mode === "web";
  return {
    resolve: { alias: { "@databoot": fileURLToPath(new URL(web ? "./src/core/data-none.ts" : "./src/core/data-inline.ts", import.meta.url)) } },
    plugins: web ? [splitData(), bootPreload()] : [viteSingleFile()],
    build: web
      ? { outDir: "dist-web", target: "es2020", assetsInlineLimit: 0, chunkSizeWarningLimit: 1500 }
      : { assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 6000 },
  };
});
