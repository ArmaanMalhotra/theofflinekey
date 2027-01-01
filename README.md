<p align="center"><img src="web/public/icons/icon.svg" width="96" alt=""></p>
<h1 align="center">The Offline Key</h1>
<p align="center">A focus timer you lock with a real key. Leave the key in another room, and stopping takes a walk instead of a tap.</p>
<p align="center"><strong><a href="https://armaanmalhotra.github.io/theofflinekey/">Open the app</a></strong><br>Free. No account, no install, no ads. Works offline.</p>
<p align="center">
  <a href="https://github.com/ArmaanMalhotra/theofflinekey/actions/workflows/web.yml"><img src="https://github.com/ArmaanMalhotra/theofflinekey/actions/workflows/web.yml/badge.svg" alt="Web app checks"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-14213d" alt="MIT license"></a>
</p>

![Four screens: starting a session, a running session, making a key, and insights (sample data)](docs/images/screens.png)

## What you get

- **One tap to start.** The link opens on a ready-to-go 25-minute session.
- **A real key, from what you have.** Scan the barcode on a book or cereal box, write a code on paper, print a card, or set up an NFC tag. No printer needed.
- **Three strengths.** End any time, end after a wait that grows each time you ask, or end only with your key. A small puzzle fills the wait, and your summary counts the times you stayed.
- **A way out.** Three emergency unlocks every four weeks, each after a one-minute wait.
- **Rounds and breaks.** Run 4 × 25 minutes with breaks that start by themselves, or take one break allowance whenever you like.
- **Planned times.** Pick days and a time, and your own calendar reminds you with a link straight to Start. On a computer with the website blocker, a session can start by itself, even with the page closed. Going away? Pause every plan until you're back.
- **It notices when you leave** on a phone, and asks whether you stayed focused.
- **Profiles** for study, deep work or putting the phone down, each with its own length, strength and message.
- **Start together.** Send a friend a link and both timers start on the same second. No accounts and no server, so neither of you sees the other's progress.
- **Share a profile** as a link. The other person sees everything in it before adding it, and nothing of theirs changes.
- **Insights:** streaks, milestones, a daily goal, week-by-week reviews and a 12-week calendar. Make a picture to share, export your history or back it up.
- **Background sounds** made on your device: a low hum, rain or waves.
- **Website blocking on a computer** with the [companion extension](extension/). Block a list or allow only a list, and open a site for five minutes if you can say why. Set daily limits, by minutes or by visits.
- **Accessibility** is scanned automatically across the pages and steps, in light and dark, before each release.

## What it can't do

A web page can't block other apps on your phone. Nothing on the web can. This one adds friction and honesty: a timer in front of you, a pause before you quit, and a key you have to go and get. You can still close the tab. For real app blocking on iPhone, use [Foqos](https://github.com/foqos-community/foqos), the project this one is forked from.

## Privacy

Everything is stored in your browser. The app has no analytics and sends nothing by itself. Choosing Google Calendar for a reminder opens Google with the profile's name and time. A profile or invitation you share is inside the link itself. Key codes are stored only as one-way hashes, and key links carry the code after the `#`, which browsers don't send to servers.

## What's in this repo

| Folder | What it is | Status |
|---|---|---|
| [`web/`](web/) | The web app: TypeScript, Preact and Vite | Live |
| [`extension/`](extension/) | Website blocker for Chromium browsers | Works. Added by hand; the [store listing](docs/extension-store/) is ready but not submitted |
| [`Foqos/`](Foqos/) and others | iPhone app using Apple's Screen Time | [Not released](docs/ios/README.md). Builds and passes its tests in the Simulator, but has never run on a device |

## Develop

```bash
cd web
npm install
npm run dev        # local server
npm test           # unit tests
npx playwright install chromium webkit
npm run build && npm run e2e   # browser tests, including the camera, the real extension and accessibility
```

The session rules are plain functions in [`web/src/core`](web/src/core), with no browser code, so every timer, break, lock and streak can be tested directly. The camera, sound and Home Screen need a real phone: there's a [five-minute phone test](docs/PHONE_TEST.md) in plain English. See [AGENTS.md](AGENTS.md) and [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

An independent fork of [Foqos](https://github.com/foqos-community/foqos) by Ali Waseem, not affiliated with it. Thank you, Ali. The iPhone app is built from the Foqos code. The web app and extension are new code that follows its idea. MIT licensed: see [LICENSE](LICENSE) and [third-party licenses](web/public/licenses.txt).
