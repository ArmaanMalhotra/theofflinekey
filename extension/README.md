# Website blocker extension

Blocks the websites on your profile, or everything except the ones you allow, while a session runs in [The Offline Key](https://armaanmalhotra.github.io/theofflinekey/). For Chrome, Edge, Brave and other Chromium browsers on a computer. Plain JavaScript, no build step.

**Install:** open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick this folder. It isn't in a store; the [listing](../docs/extension-store/) is ready for when it is.

| Permission | Why |
|---|---|
| Access to the app's own page | Reads the current session and planned times from the app's saved data, and connects to a tab that's already open |
| `declarativeNetRequest` | Blocks websites without seeing your traffic |
| `storage`, `alarms` | Remembers the session and planned times, and starts and stops on time even if the app's tab is closed |
| `scripting` | Connects to the app's open tab. Does nothing else until you allow access to websites |
| Websites (optional, off by default) | Asked for only on the websites on your lists, or the one a daily limit is for. Shows a reminder page, covers tabs that are already open and counts time for limits. Everything is asked for only if a profile opens nothing but a list |

A planned time set to start by itself is blocked on time even if the app's page is closed. The app joins that session when it's next open. The browser has to be running.

A blocked site can be opened for five minutes with a reason, three times a session, unless the session is locked with a key. The reasons stay on the device until the next session starts.

**The reminder page** shows your message and, if you like, the time left or a slow breath. Choose at the bottom of the page itself.

**Daily limits:** so many minutes or visits a day for a website, with or without a session. Each limit asks for access to that one website. A page counts while it's in front. Counts are kept for today only.

It makes no network requests. `rules.js` and `limits.js` hold every decision and are unit-tested from `web/tests`; `web/e2e/extension.spec.ts` runs the real extension in Chromium.
