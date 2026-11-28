import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { fileURLToPath } from "node:url";

// `vite build` -> dist/index.html, one offline file (Claude artifact).
// `vite build --mode web` -> dist-web/, normal multi-file build: hashed JS chunks (three.js lazy) + hashed data JSON fetched at boot.
export default defineConfig(({ mode }) => {
  const web = mode === "web";
  return {
    resolve: { alias: { "@databoot": fileURLToPath(new URL(web ? "./src/core/data-none.ts" : "./src/core/data-inline.ts", import.meta.url)) } },
    plugins: web ? [] : [viteSingleFile()],
    build: web
      ? { outDir: "dist-web", target: "es2020", assetsInlineLimit: 0, chunkSizeWarningLimit: 1500 }
      : { assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 6000 },
  };
});
