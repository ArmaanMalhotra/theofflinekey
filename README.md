<p align="center"><img src="web/public/icons/icon.svg" width="96" alt=""></p>
<h1 align="center">The Offline Key</h1>
<p align="center">A focus timer you lock with a real key. Print the key, leave it in another room, and stopping takes a walk instead of a tap.</p>
<p align="center"><strong><a href="https://armaanmalhotra.github.io/theofflinekey/">Open the app</a></strong><br>Free. No account, no install, no ads. Works offline.</p>
<p align="center">
  <a href="https://github.com/ArmaanMalhotra/theofflinekey/actions/workflows/web.yml"><img src="https://github.com/ArmaanMalhotra/theofflinekey/actions/workflows/web.yml/badge.svg" alt="Web app checks"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-14213d" alt="MIT license"></a>
</p>

![Four screens: starting a session, a running session, printing a key, and insights (sample data)](docs/images/screens.png)

## What you get

- **One tap to start.** The link opens on a ready-to-go 25-minute session.
- **A real key.** Print a QR card, set up an NFC tag, or use a QR code you already own. Point your phone's camera at it to start or end a session.
- **Three strengths.** End any time, end after a wait that grows each time you ask, or end only with your key.
- **A way out.** Three emergency unlocks every four weeks, each after a one-minute wait.
- **Breaks** that share one allowance and pause the timer.
- **It notices when you leave** on a phone, and asks whether you stayed focused.
- **Profiles** for study, deep work or putting the phone down, each with its own length, strength and message.
- **Insights:** streaks, a daily goal, a 12-week calendar and your full history. Export it or back it up.
- **Background sounds** made on your device: a low hum, rain or waves.
- **Website blocking on a computer** with the [companion extension](extension/).

## What it can't do

A web page can't block other apps on your phone. Nothing on the web can. This one adds friction and honesty: a timer in front of you, a pause before you quit, and a key you have to go and get. You can still close the tab. For real app blocking on iPhone, use [Foqos](https://github.com/foqos-community/foqos), the project this one is forked from.

## Privacy

Everything is stored in your browser. The app sends nothing anywhere and has no analytics. Key codes are stored only as one-way hashes, and key links carry the code after the `#`, which browsers don't send to servers.

## What's in this repo

| Folder | What it is | Status |
|---|---|---|
| [`web/`](web/) | The web app: TypeScript, Preact and Vite | Live |
| [`extension/`](extension/) | Website blocker for Chromium browsers | Works. Added by hand, not in a store |
| [`Foqos/`](Foqos/) and others | iPhone app using Apple's Screen Time | [Not released](docs/ios/README.md). Builds and passes its tests in the Simulator, but has never run on a device |

## Develop

```bash
cd web
npm install
npm run dev        # local server
npm test           # unit tests
npx playwright install chromium webkit
npm run build && npm run e2e   # browser tests, including the camera and the real extension
```

The session rules are plain functions in [`web/src/core`](web/src/core), with no browser code, so every timer, break, lock and streak can be tested directly. See [AGENTS.md](AGENTS.md) and [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

An independent fork of [Foqos](https://github.com/foqos-community/foqos) by Ali Waseem, not affiliated with it. Thank you, Ali. The iPhone app is built from the Foqos code. The web app and extension are new code that follows its idea. MIT licensed: see [LICENSE](LICENSE) and [third-party licenses](web/public/licenses.txt).
