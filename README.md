<h1 align="center"><img src="web/public/icons/icon.svg" width="72" alt=""><br>The Offline Key</h1>
<p align="center">A focus timer you lock with a real key. Leave the key in another room, and stopping takes a walk instead of a tap.</p>
<h3 align="center"><a href="https://armaanmalhotra.github.io/theofflinekey/">Open the app</a></h3>
<p align="center">Free, in the browser on your phone or computer. No account, no install, no ads. Works offline.</p>

<p align="center"><a href="https://armaanmalhotra.github.io/theofflinekey/"><img src="docs/images/clip.gif" width="760" alt="Five real screens: a 25-minute timer ready to start, choosing a key, the key put in another room, the timer running with an Unlock with key button, and a finished session"></a></p>

## What you get

- **A key from what you have.** The barcode on a book, a code on paper, a printed card or an NFC tag.
- **Three strengths.** End any time, after a wait, or only with your key. Three emergency unlocks every four weeks, so you're never stuck.
- **Rounds, breaks and planned times.** Your own calendar reminds you, and you can pause every plan for a holiday.
- **Start together.** Send a link and both timers start on the same second.
- **Insights:** streaks, milestones, weekly reviews, and a picture to share.
- **Website blocking on a computer** with the [companion extension](extension/). It can start at planned times by itself and set daily limits for a website.

<details>
<summary>More screens</summary>

![Four screens: starting a session, a running session, making a key, and insights (sample data)](docs/images/screens.png)

</details>

## What it can't do

A web page can't block other apps on your phone. This one adds friction and honesty: a timer in front of you, a pause before you quit, and a key you have to go and get. For real app blocking on iPhone, use [Foqos](https://github.com/foqos-community/foqos), the project this one is forked from.

## Privacy

Everything stays in your browser. There are no analytics, and nothing is sent unless you send it: a link you share holds what you shared, and choosing Google Calendar opens Google with the plan's name and time. Keys are stored only as one-way hashes.

## Develop

```bash
cd web
npm install
npm run dev
npm test                                      # unit tests
npx playwright install chromium webkit
npm run build && npm run e2e                  # browser tests, with the real extension and accessibility scans
```

[![Web app checks](https://github.com/ArmaanMalhotra/theofflinekey/actions/workflows/web.yml/badge.svg)](https://github.com/ArmaanMalhotra/theofflinekey/actions/workflows/web.yml)

- [`web/`](web/) is the app: TypeScript, Preact and Vite. The rules are plain functions in [`web/src/core`](web/src/core).
- [`extension/`](extension/) is the website blocker for Chromium browsers. Its [store listing](docs/extension-store/) is ready but not submitted.
- [`CHANGELOG.md`](CHANGELOG.md) says what's new. Each [release](https://github.com/ArmaanMalhotra/theofflinekey/releases) has the same blocker the app offers.
- [`docs/TRANSLATING.md`](docs/TRANSLATING.md): the web app and extension are in English, Spanish and Brazilian Portuguese. A machine translated the last two, and corrections are welcome.
- [`docs/PHONE_TEST.md`](docs/PHONE_TEST.md) is a five-minute check on a real phone.
- **The other folders are an unreleased iPhone app** built from the Foqos code. It passes its tests in the Simulator but has never run on a device. See [its status](docs/ios/README.md).

[CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md) have the details.

## Credits

An independent fork of [Foqos](https://github.com/foqos-community/foqos) by Ali Waseem, not affiliated with it. Thank you, Ali. The iPhone app is built from the Foqos code. The web app and extension are new code that follows its idea. MIT licensed: see [LICENSE](LICENSE) and [third-party licenses](web/public/licenses.txt).
