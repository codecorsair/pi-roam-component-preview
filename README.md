# Component Previews for Pi Roam

Review an interactive component right where you’re discussing it. The agent’s `preview_component` tool bundles a component and posts it inline in the conversation. Each revision gets its own card, pinned to that version, so you can revisit a previous design without rebuilding it.

![An interactive trail card with a Save trail button inside a Roam preview card, with Full, Tablet, and Phone controls](https://cdn.jsdelivr.net/npm/@jbcode/pi-roam-component-preview@0.1.1/media/component-preview.png)

## Install

Requires Pi Roam 1.10 or later in the 1.x series and Roam’s built-in HTML Widgets plugin. On the Roam host:

Tested with Pi Roam hosts on Linux, macOS (Apple silicon) and Windows. Pi Roam’s own Windows support is still in progress. Building a component needs Node.js on the session’s machine.

```sh
pi-roam plugin install npm:@jbcode/pi-roam-component-preview
```

You can also paste `npm:@jbcode/pi-roam-component-preview` into **Add plugin** on Roam’s Plugins page.

### Quick install with your agent

Paste into a Roam chat:

> Install `npm:@jbcode/pi-roam-component-preview` on this Pi from the public npm registry and verify that `jbcode.previews` is loaded. Report any permission, dependency, or restart requirement.

For agents: use `pi__control__plugins__install` with `source: "npm:@jbcode/pi-roam-component-preview"` if available. Otherwise, on the target Pi’s host, run `pi-roam plugin install npm:@jbcode/pi-roam-component-preview --yes` after the user explicitly requests installation. Check the result with `pi__control__plugins__list` or `pi-roam plugin list --json`. If the install is blocked, report what needs attention rather than changing the Pi’s settings.

## Try it

> Preview `src/lib/TrailCard.svelte` with an easy hike and a long trail name. After we adjust the layout, post a new revision so I can compare them.

Choose **Full**, **Tablet**, or **Phone** to check responsive layouts. Drag the bottom handle to change the visible height, or use the revision arrows to jump between cards. Buttons and other in-frame interactions work; the preview is a snapshot, not a live dev server.

## What you can render

| Input | How it runs |
| --- | --- |
| `.svelte`, `.tsx`, or `.jsx` | A component with a default export, mounted with `props`. |
| `.ts` or `.js` | A harness that mounts itself into `#root`; useful for fixtures, mocks, and side-by-side states. |
| `.html` or inline HTML | A standalone document, useful for small demos that don’t need a project build. |

For source components, install the project’s dependencies on the session’s machine. The plugin uses that project’s Vite with its Svelte, React or Preact, and Tailwind plugins where applicable. It looks for `src/app.css`, `src/index.css`, or `src/global.css` unless the tool call specifies `styles`. Default aliases include `$lib` for Svelte and `@` for `src`; SvelteKit’s `$app/*` imports get stand-ins. If you need custom behavior, put `preview.vite.config.ts` at the project root. It **replaces** the defaults, including aliases and stand-ins.

## Sandbox and troubleshooting

The frame cannot use the project’s dev server or backend, does not serve the project’s `static/` directory, and has no persistent browser storage. Pass sample data through props or mount it in a harness. The bundled document is limited to 2 MiB. Runtime errors from the open frame are reported to the agent; if a preview fails, ask the agent to inspect the error and try again with a smaller fixture or mock.

To disable: `pi-roam plugin off jbcode.previews`.

MIT license.
