import { int, map, obj, opt, str, unknown, type Static } from "@earendil-works/pi-roam/v1";
import { WidgetId } from "@earendil-works/pi-roam/v1/html-widgets";

export const TOOL = "preview_component";
export const DEFAULT_HEIGHT = 420;

export const Parameters = obj({
  name: str({ min: 1, max: 200 }),
  entry: opt(str({ min: 1, max: 4_000 })),
  html: opt(str({ min: 1 })),
  props: opt(map(unknown())),
  styles: opt(str({ max: 4_000 })),
  preview: opt(WidgetId),
  height: opt(int({ min: 120, max: 1_600 })),
});
export type Parameters = Static<typeof Parameters>;

/** What the card draws, kept as the result's details. */
export const Preview = obj({ preview: WidgetId, version: int({ min: 1 }), name: str(), height: int() });
export type Preview = Static<typeof Preview>;
