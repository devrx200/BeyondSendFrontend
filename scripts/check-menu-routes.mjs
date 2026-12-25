import { readFileSync } from "node:fs";
const source = (path) =>
  readFileSync(new URL("../src/" + path, import.meta.url), "utf8");
const menu = source("config/menu/authorizedMenu.js");
const routes = source("routes/routes.jsx");
const links = new Set(
  Array.from(
    menu.matchAll(/\bpath:\s*["']\/authorized\/([^"']+)["']/g),
    (match) => match[1],
  ),
);
const paths = Array.from(
  routes.matchAll(/<Route\s+path=["']([^"']+)["']/g),
  (match) => match[1],
);
const missing = [...links].filter(
  (link) => !paths.includes(link.split(/[?#]/)[0]),
);
console.log(`Checked ${links.size} distinct authorized menu URLs`);
if (!links.size || missing.length) {
  console.error("Unmatched links", missing);
  process.exitCode = 1;
}
