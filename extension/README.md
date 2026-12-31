# Website blocker extension

Blocks the websites on your profile while a session runs in [The Offline Key](https://armaanmalhotra.github.io/theofflinekey/). For Chrome, Edge, Brave and other Chromium browsers on a computer. Plain JavaScript, no build step.

**Install:** open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick this folder.

| Permission | Why |
|---|---|
| Access to the app's own page | Reads the current session from the app's saved data |
| `declarativeNetRequest` | Blocks websites without seeing your traffic |
| `storage`, `alarms` | Remembers the session and stops on time, even if the app's tab is closed |
| `scripting` | Does nothing until you allow access to websites |
| All websites (optional, off by default) | Covers tabs that are already open and shows a reminder page |

It makes no network requests. `rules.js` holds every decision and is unit-tested from `web/tests`; `web/e2e/extension.spec.ts` runs the real extension in Chromium.
