// Builds the site into ../docs for GitHub Pages without touching the live data file
// (docs/data/season.json is written by the Discord bot; a rebuild must not roll it back).
import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";

const live = new URL("../../docs/data/season.json", import.meta.url);
const keep = existsSync(live) ? readFileSync(live) : null;
execSync("npx vite build --outDir ../docs --emptyOutDir", { stdio: "inherit" });
writeFileSync(new URL("../../docs/.nojekyll", import.meta.url), "");
if (keep) {
  mkdirSync(new URL("../../docs/data/", import.meta.url), { recursive: true });
  writeFileSync(live, keep);
  console.log("Kept the live docs/data/season.json.");
}
