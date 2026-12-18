// Builds the site into ../docs for GitHub Pages without touching the live data files.
// Everything in docs/data (season.json, upcoming.json and the archived seasons in seasons/) is
// written by the Discord bot; a rebuild must not roll it back or delete it.
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DATA = fileURLToPath(new URL("../../docs/data/", import.meta.url));
const kept = [];
(function keep(dir) {
  if (!existsSync(dir)) return;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, e.name);
    if (e.isDirectory()) keep(path);
    else kept.push([path, readFileSync(path)]);
  }
})(DATA);
execSync("npx vite build --outDir ../docs --emptyOutDir", { stdio: "inherit" });
writeFileSync(new URL("../../docs/.nojekyll", import.meta.url), "");
for (const [path, buf] of kept) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, buf);
}
console.log(`Kept ${kept.length} live data file(s) in docs/data.`);
