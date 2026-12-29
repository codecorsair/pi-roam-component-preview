import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { NodeExecutionEnv } from "@earendil-works/pi-roam/v1/server";
import { document } from "../build.ts";

// A folder with vite, react and react-dom installed. The fixture is written inside it and removed again.
const project = process.env.PREVIEW_PROJECT;

test("builds a component entry with the project's own Vite", { skip: !project && "Set PREVIEW_PROJECT", timeout: 120_000 }, async (t) => {
  const folder = await mkdtemp(join(project!, "preview fixture "));
  t.after(() => rm(folder, { recursive: true, force: true }));
  await mkdir(join(folder, "src"));
  await writeFile(join(folder, "package.json"), JSON.stringify({ type: "module", dependencies: { react: "*", "react-dom": "*" } }));
  await writeFile(join(folder, "src", "app.css"), ".card { color: rgb(1, 2, 3); }\n");
  await writeFile(join(folder, "src", "label.js"), "export const label = 'aliased import';\n");
  const entry = join(folder, "src", "Card.jsx");
  await writeFile(entry, "import { label } from '@/label.js';\nexport default ({ name }) => <p className=\"card\">{name} {label}</p>;\n");
  const env = new NodeExecutionEnv({ cwd: folder });
  const html = await document(env, { name: "Card", entry, props: { name: "Ada" } }, context);
  assert.match(html, /aliased import/);
  assert.match(html, /Ada/);
  assert.match(html, /\.card/);
});
