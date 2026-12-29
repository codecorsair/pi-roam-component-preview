/**
 * Runs on the session's machine as `node --input-type=module -e BUILD_SCRIPT <json>`, with the entry's folder as cwd, so
 * the project's own Vite and framework plugins are used. Writes one self-contained HTML document to `out`.
 * Kept free of backticks and template placeholders: it lives in a String.raw literal.
 */
export const BUILD_SCRIPT = String.raw`
import { createRequire } from "node:module";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, extname } from "node:path";
import { pathToFileURL } from "node:url";

const config = JSON.parse(process.argv[1]);
const entry = resolve(config.entry);
if (!existsSync(entry)) throw new Error("Entry not found: " + entry);
let root = dirname(entry);
while (!existsSync(join(root, "package.json"))) {
  if (dirname(root) === root) throw new Error("No package.json above " + entry);
  root = dirname(root);
}

// The project's own copy of a package, found by walking node_modules (works for import-only export maps).
function packageDir(name) {
  for (let dir = root; ; dir = dirname(dir)) {
    const found = join(dir, "node_modules", name);
    if (existsSync(join(found, "package.json"))) return found;
    if (dirname(dir) === dir) return undefined;
  }
}
function manifest(name) {
  const dir = packageDir(name);
  return dir && JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
}
function pick(target) {
  if (typeof target === "string") return target;
  if (Array.isArray(target)) return pick(target[0]);
  return target && pick(target.node ?? target.import ?? target.default);
}
async function load(name) {
  const dir = packageDir(name);
  if (!dir) throw new Error("The project at " + root + " doesn't have " + name + " installed.");
  const json = manifest(name);
  const exported = json.exports?.["."] ?? json.exports;
  const file = pick(exported) ?? json.module ?? json.main ?? "index.js";
  return import(pathToFileURL(join(dir, file)).href);
}

const vite = await load("vite");
const major = (name) => Number(manifest(name)?.version.split(".")[0] ?? 0);
const uses = (name) => {
  const json = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  return Boolean(json.dependencies?.[name] ?? json.devDependencies?.[name]);
};

const plugins = [];
const ownConfig = ["preview.vite.config.ts", "preview.vite.config.js", "preview.vite.config.mjs"]
  .map((name) => join(root, name)).find((path) => existsSync(path));
const extension = extname(entry);
const svelte = extension === ".svelte" || uses("svelte");
if (!ownConfig) {
  if (svelte) {
    const module = await load("@sveltejs/vite-plugin-svelte");
    plugins.push(module.svelte({ configFile: false, preprocess: module.vitePreprocess() }));
  }
  if (uses("@tailwindcss/vite")) plugins.push((await load("@tailwindcss/vite")).default());
}

// Stand-ins for SvelteKit's runtime modules: a preview has no app around it.
const kit = {
  "$app/environment": "export const browser = true, dev = true, building = false, version = '';",
  "$app/paths": "export const base = '', assets = ''; export const resolve = (path) => path; export const asset = resolve;",
  "$app/navigation": "const log = async (...args) => console.log('navigation', ...args); export const goto = log, invalidate = log, invalidateAll = log, preloadData = log, preloadCode = log, pushState = log, replaceState = log; export const beforeNavigate = () => {}, afterNavigate = () => {}, onNavigate = () => {}, disableScrollHandling = () => {};",
  "$app/state": "export const page = { url: new URL('http://preview.local/'), params: {}, route: { id: null }, data: {}, state: {}, status: 200, error: null, form: null }; export const navigating = { from: null, to: null, type: null }; export const updated = { current: false, check: async () => false };",
  "$app/stores": "const store = (value) => ({ subscribe: (run) => { run(value); return () => {}; } }); export const page = store({ url: new URL('http://preview.local/'), params: {}, route: { id: null }, data: {}, status: 200, error: null, form: null }); export const navigating = store(null); export const updated = store(false);",
  "$app/forms": "export const enhance = (form) => { const stop = (event) => event.preventDefault(); form.addEventListener('submit', stop); return { destroy: () => form.removeEventListener('submit', stop) }; }; export const applyAction = async () => {}; export const deserialize = JSON.parse;",
};

// The frame has an opaque origin, where web storage throws: keep it in memory instead.
const preamble = "for (const name of ['localStorage','sessionStorage']) { try { window[name].length; } catch { const data = new Map(); Object.defineProperty(window, name, { configurable: true, value: { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => { data.set(k, String(v)); }, removeItem: (k) => { data.delete(k); }, clear: () => data.clear(), key: (i) => [...data.keys()][i] ?? null, get length() { return data.size; } } }); } }";

const styles = config.styles ? config.styles.split(",").map((path) => path.trim()).filter(Boolean).map((path) => resolve(root, path))
  : ["src/app.css", "src/index.css", "src/global.css"].map((path) => join(root, path)).filter((path) => existsSync(path)).slice(0, 1);

const source = readFileSync(entry, "utf8");
const mounts = extension === ".svelte" || ((extension === ".tsx" || extension === ".jsx") && /export\s+default\b/.test(source));
const lines = styles.map((path) => "import " + JSON.stringify(path) + ";");
if (!mounts) {
  lines.push("import " + JSON.stringify(entry) + ";");
} else {
  lines.push("import Component from " + JSON.stringify(entry) + ";");
  lines.push("const props = " + JSON.stringify(config.props ?? {}) + ";");
  lines.push("const target = document.getElementById('root');");
  if (extension === ".svelte") {
    if (major("svelte") >= 5) lines.push("import { mount } from 'svelte';", "mount(Component, { target, props });");
    else lines.push("new Component({ target, props });");
  } else if (uses("preact") && !uses("react")) {
    lines.push("import { h, render } from 'preact';", "render(h(Component, props), target);");
  } else {
    lines.push("import { createElement } from 'react';", "import { createRoot } from 'react-dom/client';", "createRoot(target).render(createElement(Component, props));");
  }
}

const virtual = join(root, "__component_preview_entry__.js");
const harness = {
  name: "component-preview",
  enforce: "pre",
  resolveId(id) {
    if (id === virtual) return id;
    if (id in kit && !ownConfig) return "\0preview:" + id;
    if (id.startsWith("$env/")) return "\0preview:env";
  },
  load(id) {
    if (id === virtual) return lines.join("\n");
    if (id === "\0preview:env") return "export const env = {};";
    if (id.startsWith("\0preview:")) return kit[id.slice("\0preview:".length)];
  },
};

process.chdir(root);
const built = await vite.build({
  root,
  configFile: ownConfig ?? false,
  logLevel: "error",
  publicDir: false,
  mode: "development",
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  resolve: ownConfig ? {} : { alias: svelte ? { $lib: join(root, "src/lib") } : { "@": join(root, "src") } },
  ...(major("vite") >= 8 ? { oxc: { jsx: { runtime: "automatic" } } } : { esbuild: { jsx: "automatic" } }),
  plugins: [harness, ...plugins],
  build: {
    write: false,
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    lib: { entry: virtual, formats: ["iife"], name: "ComponentPreview", cssFileName: "preview" },
  },
});
const output = (Array.isArray(built) ? built : [built]).flatMap((one) => one.output);
const js = output.filter((file) => file.type === "chunk").map((file) => file.code).join("\n");
const css = output.filter((file) => file.type === "asset" && file.fileName.endsWith(".css")).map((file) => String(file.source)).join("\n");
const escape = (text, tag) => text.replace(new RegExp("</(" + tag + ")", "gi"), "<\\/$1");
writeFileSync(config.out, [
  "<!doctype html>",
  "<html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">",
  "<style>" + escape(css, "style") + "</style></head>",
  "<body><div id=\"root\"></div>",
  "<script>" + preamble + "</script>",
  "<script>" + escape(js, "script") + "</script></body></html>",
].join("\n"));
`;
