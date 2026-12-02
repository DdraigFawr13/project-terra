// Builds the web demo into web-demo/dist: two bundled scripts and the static pages. Deploy dist/ as a static site.
import { build } from "esbuild";
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "dist");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
await build({
  entryPoints: { dm: join(here, "src/dm.ts"), player: join(here, "src/player.ts") },
  bundle: true,
  format: "esm",
  target: "es2022",
  minify: true,
  sourcemap: false,
  outdir: out,
  logLevel: "info",
});
for (const f of ["index.html", "player.html", "style.css", "vercel.json"]) cpSync(join(here, f), join(out, f));
