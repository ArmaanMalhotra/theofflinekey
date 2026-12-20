<p align="center">
  <img src="./website/assets/app-icon-1024.png" width="200" style="border-radius: 40px;" alt="The Offline Key app icon">
</p>

<h1 align="center">The Offline Key</h1>

<p align="center">
  <a href="https://github.com/ArmaanMalhotra/theofflinekey/actions/workflows/build-and-test.yml"><img src="https://github.com/ArmaanMalhotra/theofflinekey/actions/workflows/build-and-test.yml/badge.svg" alt="Build and test"></a>
</p>

<p align="center">
  <strong>A physical key for your phone. Free, open-source iPhone app blocker unlocked by NFC tags and QR codes.</strong>
</p>

---

> [!WARNING]
> **Parked: this project is not usable yet.** The code has never been compiled or run.
> - **Why it stopped:** Apple's Screen Time permission (Family Controls) needs a paid Apple Developer account ($99/yr). Free accounts can't sign the app at all.
> - **What would unblock it:** a paid account, a Mac with Xcode 26, and Apple's approval of Family Controls for each part of the app.
> - **Want this today?** Use upstream [Foqos](https://github.com/foqos-community/foqos), which is on the App Store.
> - **Domain:** `theofflinekey.com` appears in the code as the planned link domain, but it isn't registered. The draft website and help pages are in [`website/`](website/) and aren't hosted anywhere.
> - **Worth keeping:** the security fix described in [Differences from upstream](#differences-from-upstream-foqos).

The Offline Key uses Apple's Screen Time API to block the apps and websites you choose. You start and stop a session by tapping a cheap NFC sticker, scanning a QR code or barcode, or with a timer, schedule or button.

There is no account, no tracking, no ads and no subscription. Everything stays on your iPhone.

> **Built on Foqos.** The Offline Key is an independent fork of [Foqos](https://github.com/foqos-community/foqos) by Ali Waseem, used under the MIT License. It is not affiliated with or endorsed by Foqos. Thank you, Ali, for building Foqos and making it open source.

## Features

- App and website blocking through Apple's Screen Time APIs
- Profiles for different routines, with their own apps, categories, domains and schedules
- NFC tag start/stop. The app can write profile links onto blank tags
- QR code and barcode start/stop, including generated per-profile QR codes
- Timers, pause timers, timed breaks and "temporary access" short opens
- Approved unlock tags: only specific tags or codes can stop a profile
- Hard Mode, Prevent App Deletion, Prevent New App Installs, limited emergency unblocks
- Session history, streaks and insights
- Live Activities, widgets, Control Center controls, Siri and Shortcuts
- Five app icon colours
- Local-first privacy, with no analytics or network requests

## Blocking strategies

All strategies live in `Foqos/Models/Strategies/` and are registered in `Foqos/Utils/StrategyManager.swift`.

| Strategy | How it works |
| --- | --- |
| NFC Tags | Scan a tag to start; scan the same tag to stop (unless approved unlock tags are set). |
| QR Code/Barcode | Scan a code to start; scan the same code to stop. |
| NFC + Manual / QR/Barcode + Manual | Start in the app; stop by scanning. |
| NFC + Timer / QR/Barcode + Timer | Ends when the timer runs out, or early with an allowed tag/code. |
| Timer + Manual | Ends when the timer runs out, or with the in-app Stop button. |
| NFC + Pause Timer / QR/Barcode + Pause Timer | One scan pauses briefly; a second scan during the pause stops. |
| Temporary Access + NFC / QR | Keeps blocking but allows a set number of short opens; stop by scanning. |
| Manual | Start and stop in the app. |

## Differences from upstream Foqos

| Change | Why |
|---|---|
| New name, icon set and branding; bundle IDs `com.theofflinekey.app.*`; App Group `group.com.theofflinekey.app`; deep-link domain `theofflinekey.com` | Required to publish separately (App Store guideline 4.1) |
| **Deep links now respect approved unlock tags.** `StrategyManager.toggleSessionFromDeeplink` refuses to stop a profile with approved unlock items unless the link matches one (`BlockedProfiles.allowsDeepLinkStop`) | Upstream let any profile link (e.g. a QR code shown on a second phone) stop a strict profile |
| Tip jar replaced by an About screen (`Foqos/Views/SupportView.swift`); privacy policy linked in Settings | Free, no in-app purchases; Apple requires an in-app privacy link |
| "Sync to Mac" toggle hidden; Mac targets (`FoqosMac`, `FoqosFilter`) kept in the project but not shipped | The Mac app needs separate Developer ID distribution, notarisation and Sparkle keys |
| Minimum iOS raised from 17.6 to 18.5 | The extensions already required 18.0–18.5, so older systems silently lost features |
| Version reset to 1.0.0 | New app |

Internal type, folder and target names (`Foqos/`, `FoqosWidget`, `StrategyManager` …) are unchanged. That keeps upstream fixes easy to merge: `git fetch upstream && git merge upstream/main`.

## Requirements

- iPhone with iOS 18.5+. NFC strategies need an iPhone XS or later
- To build: a Mac with **Xcode 26**, a **paid** Apple Developer account (free accounts can't use Family Controls), and a real iPhone. Screen Time and NFC don't work in the Simulator

## Building

```bash
git clone https://github.com/ArmaanMalhotra/theofflinekey.git
cd theofflinekey
scripts/set-team-id.sh YOURTEAMID   # your 10-character Apple Team ID
open foqos.xcodeproj                # select the "foqos" scheme and your iPhone, then Run
```

Makefile shortcuts: `make build`, `make test`, `make lint`, `make lint-fix`, `make help`.

No Xcode yet? `scripts/check-logic.sh` (or `make logic`) compiles the session, timer, schedule and unlock logic with only the Command Line Tools and runs the matching unit tests. It can't check SwiftUI screens, Screen Time shields or NFC. See [scripts/logic-check/README.md](scripts/logic-check/README.md).

## Shipping

- [docs/LAUNCH_GUIDE.md](docs/LAUNCH_GUIDE.md): step-by-step from zero to the App Store
- [appstore/](appstore/): listing text, privacy answers, review notes, Family Controls request text, screenshot guide
- [website/](website/): the GitHub Pages site (home, help, privacy, `apple-app-site-association`)
- `scripts/render-icons.swift`: regenerates all icon artwork
- `scripts/build-website.py`: regenerates the website pages

## Siri and Shortcuts

Open the app once after installing. Then say "Start Work in Offline Key", "Stop my session in Offline Key", "Start a break in Offline Key" and so on.

To trigger profiles from NFC through the Shortcuts app:
1. Create a personal automation for the tag.
2. Choose **Run Immediately**.
3. Add *Check if Offline Key Session is Active* with an If block containing *Start Offline Key Profile* / *Stop Offline Key Profile*.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md).

## License

MIT. See [LICENSE](LICENSE). Original work © 2024 Ali Waseem (Foqos); modifications © 2026 The Offline Key contributors. Third-party packages: [CodeScanner](https://github.com/twostraws/CodeScanner) (MIT) and [Sparkle](https://github.com/sparkle-project/Sparkle) (MIT, Mac target only).
