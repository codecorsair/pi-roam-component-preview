---
name: component-preview
description: Design and refine UI components with interactive previews rendered inline in the Pi Roam chat. Use when building, restyling or iterating on a component, comparing design variants, or when the person asks to see or preview a component. Requires the preview_component tool.
---

# Component previews

Show the work in the chat, and revise from what the person says. If `preview_component` is not among your tools, say so; this skill needs the `jbcode.previews` Pi Roam plugin.

## Loop

1. Find the component, what it needs (props, stores, context, data) and the project's global styles.
2. Preview it before changing it, so there is a baseline.
3. Change the real source file, then call `preview_component` again with the same `name` and the returned `preview` id. One preview id per component; one call per revision worth looking at.
4. Say in a line or two what changed, and wait for feedback.

## Harness

For anything beyond props on a single component, write a harness in a scratch folder inside the project (`.preview/`, keep it out of commits) and pass it as `entry`:

- Show the states that matter together: default, hover-independent variants, empty, loading, error, long text, narrow.
- Give realistic sample data from the project's types or fixtures. Never real secrets or customer data.
- Mock what the sandbox can't reach: `fetch`, backends, stores, context providers. Images must be imported (they are inlined), not referenced from `static/` or `public/`.
- A `.svelte` or `.tsx` harness with a default export is mounted for you.
- If utility classes used only by the harness are missing, the project's Tailwind CSS limits its sources; pass `styles` naming a CSS file that imports the project's and adds `@source`.
- For competing designs, put them side by side with labels in one preview.

With no project component yet, pass `html`: one self-contained document.

## Check what rendered

The tool succeeding only means the build worked. Runtime errors arrive in the `html-widgets` section of a later request. When layout or behavior matters and the person has the card open, inspect it with `pi__html_widgets__widget__frames` and `__run`, using the `preview` id as `widget`. Don't claim it looks right without seeing evidence.

A preview is a sandboxed approximation of the app. Verify app-level behavior (routing, server data, real global layout) in the app itself.

Remove `.preview/` when the design work is done.
