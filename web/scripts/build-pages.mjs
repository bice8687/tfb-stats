// Builds the site into ../docs for GitHub Pages without touching the live data files
// (docs/data/season.json and upcoming.json are written by the Discord bot; a rebuild must
// not roll them back or delete them).
import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";

const LIVE = ["season.json", "upcoming.json"];
const kept = LIVE.map((f) => {
  const url = new URL(`../../docs/data/${f}`, import.meta.url);
  return { f, url, buf: existsSync(url) ? readFileSync(url) : null };
});
execSync("npx vite build --outDir ../docs --emptyOutDir", { stdio: "inherit" });
writeFileSync(new URL("../../docs/.nojekyll", import.meta.url), "");
for (const { f, url, buf } of kept) {
  if (!buf) continue;
  mkdirSync(new URL("../../docs/data/", import.meta.url), { recursive: true });
  writeFileSync(url, buf);
  console.log(`Kept the live docs/data/${f}.`);
}
