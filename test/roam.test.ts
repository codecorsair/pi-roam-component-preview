import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  BACKGROUND_CONTEXT as ctx, type Ctx, idOf, type JsonObject, type PiRoamPrincipal, type SessionId, sessionOf, ThingsList, until, uuidv7, withTicks,
} from "@earendil-works/pi-roam/v1";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentConversation, AgentKind, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
  BROWSER_SKIP, callAnswer, DESKTOP, ids, openPage, owner, TEST_MODEL_PROVIDER, testModelProvider, testServer, within,
} from "@earendil-works/pi-roam/v1/testing";
import type { ConversationView, EntryRecord } from "@earendil-works/pi-roam/v1/web";
import { TOOL } from "../contract.ts";

const plugins = [fileURLToPath(new URL("../", import.meta.url)), TEST_MODEL_PROVIDER];
const html = `<!doctype html><button style="font-size:2rem">Buy now</button><script>
pi.state.change((draft) => { draft.ran = true; });
</script>`;
// Set PREVIEW_ENTRY to a component file to exercise the build in a real project.
const demo = Boolean(process.env.PREVIEW_SHOT && !process.env.PREVIEW_ENTRY);
const source: JsonObject = process.env.PREVIEW_ENTRY ? { entry: process.env.PREVIEW_ENTRY } : {
  html: demo ? readFileSync(new URL("./preview-demo.html", import.meta.url), "utf8") : html,
};
const doneText = "Here is the preview.";

function entryText(entry?: EntryRecord) {
  const message = entry?.model?.[0];
  return message && (message.role === "assistant" || message.role === "toolResult")
    ? message.content.map((part) => part.type === "text" ? part.text : "").join("") : "";
}

test("a preview renders inline in the transcript", { timeout: 180_000 }, async () => {
  const page = BROWSER_SKIP ? undefined : await openPage({ plugins, as: owner, viewport: DESKTOP }, ctx);
  const server = page?.server ?? await testServer({ plugins }, ctx);
  try {
    const by = await owner(server, ctx);
    const as = async <T,>(fn: (call: Ctx<PiRoamPrincipal>) => Promise<T>) => (await server.client(by, ctx)).root(fn, ctx);
    const pi = await server.host.root(async (call) => (await call.get(Things, {})).pi({}, call), ctx);
    const provider = await testModelProvider(server, {
      workspace: pi, by, script: [callAnswer(TOOL, { name: demo ? "Trail card" : "Buy button", height: demo ? 265 : 240, ...source }), doneText],
    }, ctx);
    const session: SessionId = await server.host.root(async (call) => sessionOf((await makeWorkspace(
      await call.get(Things, {}), SessionWorkspace, {
        workspace: pi, name: "Preview", by: { kind: "person", person: by.person },
        input: { model: { provider, model: ids.model("faux-1"), thinking: "off" }, shared: false },
      }, call)).workspace), ctx);
    const feed = async (call: Ctx<PiRoamPrincipal>) => {
      const list = await call.get(ThingsList, { workspace: session, kind: AgentKind.name, from: "" });
      const [row] = (await until(list.list, (value) => value.rows.length > 0, within("agent row", call))).rows;
      const agent = await call.get(AgentKind.contract, { workspace: session, thing: idOf(AgentKind, row!)! });
      const main = await until(agent.main, (value) => value !== null, within("main conversation", call));
      return call.get(AgentConversation, { session, conversation: main! });
    };
    await as(async (call) => withTicks(await feed(call), "send")!.submit({
      parts: [demo ? "Preview an interactive trail card with sample data." : "Preview a buy button."], whenBusy: "steer", requestId: uuidv7(),
    }, call));
    const current = await as(async (call) => {
      const read = withTicks(await feed(call), "read")!;
      return await until(read.view, (view) =>
        (view as ConversationView | null)?.entries.some((entry) => entryText(entry) === doneText) ?? false,
      within("transcript", call)) as ConversationView;
    });
    const result = entryText(current.entries.find((entry) => entry.kind === "pi.tool-result"));
    assert.match(result, /version=1 /, result);

    if (page) {
      await page.open(`/w/${pi}/${session}?app=pi.coding.app`);
      await page.browser.wait(`Boolean(document.querySelector('[data-component-preview] iframe[data-html-widgets-frame]'))`);
      // Let the frame load and run before looking at it.
      await new Promise((resolve) => setTimeout(resolve, 3_000));
      if (process.env.PREVIEW_SHOT) {
        await page.browser.screenshot(process.env.PREVIEW_SHOT);
      }
    }
  } finally {
    await page?.browser.close().catch(() => {});
    await server.close(ctx);
  }
});
