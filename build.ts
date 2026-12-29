import { parentPath } from "@earendil-works/pi-roam/v1";
import type { ExecutionEnv } from "@earendil-works/pi-roam/v1/worker";
import { BUILD_SCRIPT } from "./build-script.ts";
import type { Parameters } from "./contract.ts";

type Context = globalThis.Parameters<ExecutionEnv["exec"]>[2];

const BUILD_SECONDS = 120;
const LOG_TAIL = 6_000;

function take<T>(result: { ok: true; value: T } | { ok: false; error: Error }, doing: string): T {
  if (!result.ok) throw new Error(`${doing}: ${result.error.message}`);
  return result.value;
}

/** The preview's document: `html` as given, an `.html` entry as it is, or a component entry bundled by the project's Vite. */
export async function document(env: ExecutionEnv | undefined, args: Parameters, context: Context): Promise<string> {
  const { entry, html } = args;
  if ((entry === undefined) === (html === undefined)) throw new Error("Pass exactly one of entry or html.");
  if (html !== undefined) return html;
  if (env === undefined) throw new Error("This session has no machine to build on; pass html instead.");
  const path = take(await env.absolutePath(entry!, context), "Resolving the entry");
  if (path.endsWith(".html")) return take(await env.readTextFile(path, context), `Reading ${path}`);

  const info = take(await env.fileInfo(path, context), `Reading ${path}`);
  if (info.kind === "directory") throw new Error(`${path} is a folder; pass a component or script file.`);
  const temp = take(await env.createTempDir("component-preview-", context), "Making a temporary folder");
  try {
    const out = take(await env.joinPath([temp, "preview.html"], context), "Naming the output");
    let log = "";
    const config = JSON.stringify({ entry: path, props: args.props, styles: args.styles, out });
    const run = take(await env.exec(["node", "--input-type=module", "-e", BUILD_SCRIPT, "--", config], {
      cwd: parentPath(path)!,
      timeout: BUILD_SECONDS,
      onOutput: (text) => { log = (log + text).slice(-LOG_TAIL); },
    }, context), "Running the build");
    if (run.exitCode !== 0) throw new Error(`The preview build failed:\n${log}`);
    return take(await env.readTextFile(out, context), "Reading the built preview");
  } finally {
    await env.remove(temp, { recursive: true, force: true }, context);
  }
}
