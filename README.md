# Component Previews

While designing or refining a component, the agent can render it directly in the conversation with `preview_component`. The card is interactive, and every revision is a new card pinned to its own version, so you can compare them by scrolling. Each card has Full / Tablet / Phone widths, a vertical resize handle, and arrows that step through versions.

Ask for example: “Preview `src/lib/components/ItemCard.svelte` with sample data, and keep previewing as we change it.”

## What the agent can render

- A `.svelte` component, or a `.tsx`/`.jsx` file with a default export, mounted with `props`.
- A `.ts`/`.js` harness that mounts into `#root` itself (several states side by side, mocked data).
- An `.html` file or an inline `html` document.

Components are bundled on the session's machine by the project's own Vite, with its Svelte, React or Preact and Tailwind plugins. `src/app.css` (or `src/index.css`, `src/global.css`) is included unless `styles` names other files. `$lib` (Svelte) and `@` → `src` aliases work, and SvelteKit's `$app/*` modules are stand-ins. A project needing something else can add `preview.vite.config.ts` beside its `package.json`; it then replaces all of the defaults above, including the stand-ins and aliases.

## Limits

The frame is sandboxed: no dev server, backend, `static/` files or persistent web storage (storage is in memory). Components that need data should get it from props or a harness. A preview is a snapshot, not hot reload. The document may be at most 2 MiB.

Previews are stored as HTML widgets (`pi.html-widgets`) in the session, which keeps every version, reports the frame's runtime errors to the agent, and lets the agent inspect an open frame.

## Setup

With the `@jbcode` registry and token configured for npm ([setup](../../docs/npm-packages.md#registry-configuration)): `pi-roam plugin install npm:@jbcode/pi-roam-component-preview@0.1.0`. For development, install the folder instead: `pi-roam plugin install "$(pwd)/roam-plugins/component-preview"` from the repository root. The companion skill is `skills/develop/component-preview`.

## Development

With the Pi Roam SDK resolvable:

```sh
PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=/path/to/chromium \
  node --import @earendil-works/pi-roam/v1/testing/register --test test/roam.test.ts
```

`PREVIEW_ENTRY=/abs/path/Component.svelte` exercises the real build, and `PREVIEW_SHOT=/tmp/preview.png` saves a screenshot.
