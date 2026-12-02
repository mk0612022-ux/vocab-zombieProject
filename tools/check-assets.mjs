// What Cloudflare would upload as the Worker's static assets, checked before it
// does (2026-12-02). Workers Builds runs `npx wrangler deploy`, which uploads
// every file in the folder that wrangler.jsonc names as `assets.directory`,
// hidden files too: only that folder's .assetsignore leaves files out. The
// build of 2026-10-01 ran before the repo had a wrangler file, the folder was
// the whole repo, and .git/'s 37.7 MiB pack file stopped it ("Asset too large").
//
//   node tools/check-assets.mjs            the folder named in wrangler.json/jsonc/toml
//   node tools/check-assets.mjs <folder>   any folder
//
// Exit code 1 when Cloudflare would refuse the folder, or would put something
// on the web that is not part of the game:
//   - a file over 25 MiB, or more than 20,000 files (Workers' limits)
//   - .git/, node_modules/, .wrangler/, .env*, .dev.vars, *.pem, *.key,
//     wrangler.*, tests or test output
// Prints the number of files, their total size and the 10 largest.
// Node only, nothing to install. Without Node, tools/check-paths.ps1 checks
// public/ for sizes and private files as well.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MiB = 1024 * 1024;
const MAX_BYTES = 25 * MiB; // "Cloudflare Workers supports assets with sizes of up to 25 MiB"
const MAX_FILES = 20000;    // files in one Worker version on the Free plan
const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const mib = (n) => (n / MiB).toFixed(2);

// Paths ("a/b/c.ext") that must never be in the assets folder
const seg = (name) => new RegExp("(^|/)" + name.replace(/\./g, "\\.") + "(/|$)");
const NOT_GAME = [
  [".git/ (the repo's history)", seg(".git")],
  ["node_modules/", seg("node_modules")],
  [".wrangler/ (wrangler's local state)", seg(".wrangler")],
  [".env / .dev.vars (local secrets)", /(^|\/)(\.env(\.[^/]*)?|\.dev\.vars)$/],
  ["*.pem / *.key (keys)", /\.(pem|key)$/i],
  ["wrangler.* (the Worker's settings)", /(^|\/)wrangler\.[^/]*$/],
  ["tests or test output", /(^|\/)(tests?|__tests__|test-results|playwright-report|coverage)\/|\.(test|spec)\.[^/]+$/],
];
// Read by Cloudflare at the folder's top, never served
const META = new Set([".assetsignore", "_headers", "_redirects"]);

// JSONC to JSON: drop comments (never inside a string), then trailing commas
function parseJsonc(text) {
  let out = "";
  for (let i = 0, str = false; i < text.length; i++) {
    const c = text[i];
    if (str) {
      out += c;
      if (c === "\\") out += text[++i] ?? "";
      else if (c === '"') str = false;
    } else if (c === '"') { str = true; out += c; }
    else if (c === "/" && text[i + 1] === "/") { while (i + 1 < text.length && text[i + 1] !== "\n") i++; }
    else if (c === "/" && text[i + 1] === "*") { const end = text.indexOf("*/", i + 2); i = end < 0 ? text.length : end + 1; }
    else out += c;
  }
  let json = "";
  for (let i = 0, str = false; i < out.length; i++) {
    const c = out[i];
    if (str) {
      json += c;
      if (c === "\\") json += out[++i] ?? "";
      else if (c === '"') str = false;
      continue;
    }
    if (c === '"') str = true;
    else if (c === "," && /^\s*[}\]]/.test(out.slice(i + 1))) continue;
    json += c;
  }
  return JSON.parse(json);
}

// TOML: `directory` in an [assets] table, or assets = { directory = "..." }
function tomlAssetsDir(text) {
  const inline = text.match(/^\s*assets\s*=\s*\{[^}]*\bdirectory\s*=\s*["']([^"']*)["']/m);
  if (inline) return inline[1];
  let inAssets = false;
  for (const line of text.split(/\r?\n/)) {
    const table = line.match(/^\s*\[\s*([^\]]+?)\s*\]/);
    if (table) { inAssets = table[1] === "assets"; continue; }
    const m = inAssets && line.match(/^\s*directory\s*=\s*["']([^"']*)["']/);
    if (m) return m[1];
  }
  return null;
}

// The wrangler file at the repo root, in the order wrangler looks for them
function fromConfig() {
  const found = ["wrangler.json", "wrangler.jsonc", "wrangler.toml"].filter((n) => existsSync(join(repo, n)));
  if (!found.length) return { error: "no wrangler.json/jsonc/toml at the repo root: Cloudflare then picks the folder itself (on 2026-10-01 it took the whole repo, .git/ included)" };
  const name = found[0];
  let dir;
  try {
    const text = readFileSync(join(repo, name), "utf8");
    dir = name.endsWith(".toml") ? tomlAssetsDir(text) : parseJsonc(text).assets?.directory;
  } catch (e) {
    return { error: `${name} could not be read: ${e.message}` };
  }
  if (typeof dir !== "string" || !dir.trim()) return { error: `${name} names no assets.directory: Cloudflare then picks the folder itself` };
  return { name, dir, also: found.slice(1) };
}

// .assetsignore, gitignore style: name, folder/, *.ext, /from-the-top, a/b, **, !again
function ignoreRules(dir) {
  const file = join(dir, ".assetsignore");
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).map((line) => {
    const negate = line.startsWith("!");
    let p = negate ? line.slice(1) : line;
    const dirOnly = p.endsWith("/");
    if (dirOnly) p = p.slice(0, -1);
    const anchored = p.includes("/");
    p = p.replace(/^\//, "");
    const body = p.split(/(\*\*\/|\*\*|\*|\?)/).map((t) =>
      t === "**/" ? "(.*/)?" : t === "**" ? ".*" : t === "*" ? "[^/]*" : t === "?" ? "[^/]" : t.replace(/[.+^${}()|[\]\\]/g, "\\$&")).join("");
    return { negate, re: new RegExp((anchored ? "^" : "(^|/)") + body + (dirOnly ? "/" : "(/|$)")) };
  });
}
const isIgnored = (rel, rules) => rules.reduce((ign, r) => (r.re.test(rel) ? !r.negate : ign), false);

function walk(dir, base, out, problems) {
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name), rel = base ? base + "/" + name : name;
    let st;
    try { st = statSync(full); } catch (e) { problems.push(`UNREADABLE ${rel}  -- ${e.message}`); continue; }
    if (st.isDirectory()) walk(full, rel, out, problems);
    else out.push({ rel, size: st.size });
  }
  return out;
}

function main() {
  const arg = process.argv[2];
  const cfg = arg ? null : fromConfig();
  if (cfg && cfg.error) {
    console.log("check-assets: FAIL: " + cfg.error);
    return 1;
  }
  const dir = resolve(arg ? process.cwd() : repo, arg || cfg.dir);
  const shown = relative(repo, dir).split("\\").join("/") || ".";
  console.log(`check-assets: ${shown}/` + (cfg ? `  (assets.directory "${cfg.dir}" in ${cfg.name})` : ""));
  if (cfg && cfg.also.length) console.log(`  note: ${cfg.also.join(", ")} is there too -- wrangler reads ${cfg.name} only`);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) {
    console.log(`FAIL: ${shown} is not a folder`);
    return 1;
  }

  const problems = [];
  if (dir === repo) problems.push("REPO ROOT the folder is the whole repo: tools, docs and .git/ would go on the web");
  const rules = ignoreRules(dir);
  const all = walk(dir, "", [], problems);
  const left = all.filter((f) => !META.has(f.rel) && isIgnored(f.rel, rules));
  const files = all.filter((f) => !META.has(f.rel) && !isIgnored(f.rel, rules));
  const total = files.reduce((s, f) => s + f.size, 0);

  for (const f of files) {
    if (f.size > MAX_BYTES) problems.push(`TOO BIG   ${f.rel}  ${mib(f.size)} MiB (${f.size} bytes) -- Cloudflare takes 25 MiB (${MAX_BYTES} bytes) a file at most`);
  }
  if (files.length > MAX_FILES) problems.push(`TOO MANY  ${files.length} files -- a Worker takes ${MAX_FILES} at most (Free plan)`);
  for (const [what, re] of NOT_GAME) {
    const hit = files.filter((f) => re.test(f.rel));
    if (hit.length) problems.push(`NOT GAME  ${what}: ${hit.length} file${hit.length > 1 ? "s" : ""}, e.g. ${hit.slice(0, 3).map((f) => f.rel).join(", ")}`);
  }

  console.log(`  ${files.length} file${files.length === 1 ? "" : "s"}, ${mib(total)} MiB` + (left.length ? `  (${left.length} left out by .assetsignore)` : ""));
  console.log("  largest:");
  for (const f of [...files].sort((a, b) => b.size - a.size).slice(0, 10)) console.log(`    ${mib(f.size).padStart(7)} MiB  ${f.rel}`);
  if (problems.length) {
    console.log(`FAIL: ${problems.length} problem${problems.length > 1 ? "s" : ""}`);
    for (const p of problems) console.log("  " + p);
    return 1;
  }
  console.log(`OK: every file under 25 MiB, ${files.length} of ${MAX_FILES} files, nothing outside the game`);
  return 0;
}

process.exitCode = main();
