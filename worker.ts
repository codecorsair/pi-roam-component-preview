import { contribute, defineFacet, Workspace, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { WidgetKind } from "@earendil-works/pi-roam/v1/html-widgets";
import { chord, defineExtension, WorkerRuntime } from "@earendil-works/pi-roam/v1/worker";
import { defineTool, getThingWith, HarnessPlugins, makeAsAgents } from "@earendil-works/pi-roam/v1/worker/harness";
import { document } from "./build.ts";
import { DEFAULT_HEIGHT, Parameters, TOOL } from "./contract.ts";
import { previewPlugin } from "./plugin.ts";

const DESCRIPTION =
  "Render an interactive preview of a component inline in the conversation. Call it again with the returned `preview` " +
  "id after each revision: every call is its own card pinned to that version. Pass exactly one of `entry` or `html`. " +
  "`entry`: a file in the project, bundled by the project's own Vite (.svelte, or a .tsx/.jsx with a default export, is " +
  "mounted with `props`; other .ts/.js runs as is and mounts itself into #root; .html is shown as is). Write a small " +
  "harness file for several states side by side, sample data or mocks. `html`: a whole self-contained document. " +
  "`styles`: comma-separated global CSS files from the project root (default src/app.css if present). `height`: the " +
  "card's height in pixels. The frame is sandboxed: no dev server, backend or project static files. Runtime errors " +
  "from the preview reach you in the html-widgets section of a later request.";

export default defineFacet((host) => contribute(host, previewPlugin.id("worker"), (self) => {
  const runtime = self.registry(WorkerRuntime);
  self.contribute(HarnessPlugins, [defineExtension({
    name: previewPlugin.id("tools"),
    tools: [defineTool({
      name: TOOL,
      direct: true,
      callers: ["model"],
      description: DESCRIPTION,
      parameters: Parameters,
      async execute(args, api, context) {
        const html = await document(api.env, args, context);
        const height = args.height ?? DEFAULT_HEIGHT;
        const { preview, version } = await chord(async (ctx) => {
          if (args.preview !== undefined) {
            const widget = await getThingWith(WidgetKind, args.preview, "write", ctx);
            return { preview: args.preview, version: await widget.writeVersion({ html }, ctx) };
          }
          const workspace = runtime.value.session as string as WorkspaceId;
          const here = await ctx.get(Workspace, { workspace });
          return { preview: await makeAsAgents(here, undefined, WidgetKind, { name: args.name, input: { html } }, ctx), version: 1 };
        }, context);
        const details = { preview, version, name: args.name, height };
        const text = `Preview shown to the person: preview=${preview} version=${version} (${html.length} characters). ` +
          "Pass `preview` to the next call to revise it.";
        return { output: [{ type: "text", text }], details };
      },
    })],
  })]);
}));
