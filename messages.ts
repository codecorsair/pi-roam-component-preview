import { previewPlugin } from "./plugin.ts";

export const messages = previewPlugin.messages({
  en: {
    previewed: (name: string) => `Previewed ${name}`,
    previewing: (name: string) => `Building a preview of ${name}`,
    failed: "build failed",
    widths: "Preview width",
    full: "Full",
    tablet: "Tablet",
    phone: "Phone",
  },
});
