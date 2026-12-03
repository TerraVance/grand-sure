// Bundles the <review-widget> custom element into one minified, dependency-free script.
// Output goes to the host app's public/ folder so it is served as /reviews-widget.js.
import { build } from "esbuild";
import { mkdir, stat } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const entry = resolve(here, "../src/widget/index.ts");
// Override with REVIEW_WIDGET_OUT to publish somewhere else.
const outfile = resolve(process.env.REVIEW_WIDGET_OUT ?? resolve(here, "../../../public/reviews-widget.js"));

await mkdir(dirname(outfile), { recursive: true });
await build({
  entryPoints: [entry],
  outfile,
  bundle: true,
  minify: true,
  format: "iife",
  target: ["es2019"],
  legalComments: "none",
  logLevel: "warning",
});

const { size } = await stat(outfile);
console.log(`review-hub widget -> ${outfile} (${(size / 1024).toFixed(1)} KiB)`);
