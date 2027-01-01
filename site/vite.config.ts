import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

/** Précharge les deux polices : le texte arrive tout de suite dans la bonne écriture. */
const precharger: Plugin = {
  name: "precharger",
  transformIndexHtml: {
    order: "post",
    handler: (_html, { bundle }) =>
      Object.keys(bundle ?? {})
        .filter((f) => /(gabarito-latin-wght-normal|figtree-latin-wght-normal).*\.woff2$/.test(f))
        .map((f) => ({ tag: "link", attrs: { rel: "preload", as: "font", type: "font/woff2", href: `/${f}`, crossorigin: true }, injectTo: "head" as const })),
  },
};

/** Certains serveurs ne savent pas que « .mjs » est du JavaScript, et le navigateur refuse alors le fichier. */
const assetFileNames = (f: { names: string[] }) => `assets/[name]-[hash]${f.names[0]?.endsWith(".mjs") ? ".js" : "[extname]"}`;

/** Les mêmes en-têtes que sur Render, voir render.yaml. La dernière interdit à la page d'envoyer quoi que ce soit ailleurs. */
const entetes = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
  "Content-Security-Policy":
    "default-src 'self'; connect-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; form-action 'none'; frame-ancestors 'none'; base-uri 'self'",
};

export default defineConfig({
  plugins: [react(), precharger],
  worker: { format: "es", rollupOptions: { output: { assetFileNames } } },
  build: { rollupOptions: { output: { assetFileNames } } },
  preview: { headers: entetes },
  test: { environment: "jsdom", globals: true, setupFiles: ["./src/test/preparer.ts"], css: false },
});
