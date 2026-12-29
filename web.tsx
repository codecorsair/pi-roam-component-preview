import { checkValue, defineFacet, type ThingId, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { WidgetView } from "@earendil-works/pi-roam/v1/html-widgets";
import { HostedView, useMessages } from "@earendil-works/pi-roam/v1/web";
import { toolCard, type CardArgs, type ItemCall } from "@earendil-works/pi-roam/v1/web/transcript";
import { useState } from "react";
import { Preview, TOOL } from "./contract.ts";
import { messages } from "./messages.ts";
import styles from "./web.module.css";

const WIDTHS = [["full", undefined], ["tablet", 768], ["phone", 390]] as const;

function PreviewCard({ preview }: { readonly preview: Preview & { session: ItemCall["session"] } }) {
  const [piece, setPiece] = useState<readonly string[]>([String(preview.version)]);
  const [width, setWidth] = useState<number>();
  const { t } = useMessages(messages);
  return (
    <section className={styles.card} data-component-preview={preview.version}>
      <header className={styles.header}>
        <strong className={styles.name}>{preview.name}</strong>
        <div className={styles.widths} role="group" aria-label={t("widths")}>
          {WIDTHS.map(([label, value]) => (
            <button key={label} type="button" aria-pressed={width === value} onClick={() => setWidth(value)}>{t(label)}</button>
          ))}
        </div>
      </header>
      <div className={styles.stage} style={{ blockSize: preview.height }}>
        <div className={styles.viewport} style={{ maxInlineSize: width }}>
          <HostedView
            target={{ kind: "thing", workspace: preview.session as string as WorkspaceId, thing: preview.preview as string as ThingId }}
            view={WidgetView}
            piece={piece}
            onPiece={setPiece}
          />
        </div>
      </div>
    </section>
  );
}

function nameOf(args: CardArgs): string {
  const name = args.kind === "object" ? args.value.name : undefined;
  return typeof name === "string" ? name : "";
}

function detailsOf(call: ItemCall): Preview | undefined {
  return checkValue(Preview, call.details) === undefined ? call.details as Preview : undefined;
}

function Item({ call }: { readonly call: ItemCall }) {
  const preview = detailsOf(call);
  if (preview === undefined) return null;
  return <PreviewCard preview={{ ...preview, session: call.session }} />;
}

export default defineFacet((_host, self) => {
  toolCard(self, TOOL, {
    describe: (call) => ({ kind: "file", verb: messages.message("previewed", nameOf(call.args)), object: nameOf(call.args) }),
    running: (call) => ({ kind: "file", verb: messages.message("previewing", nameOf(call.args)), object: nameOf(call.args) }),
    failure: () => messages.message("failed"),
    standalone: true,
    item: Item,
  });
});
