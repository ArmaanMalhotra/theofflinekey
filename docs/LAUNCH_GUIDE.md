# Launch guide: from this folder to the App Store

> **Parked (2026-12-20).** This guide is kept for reference in case the project restarts. Nothing in it has been done yet. See the README for why.

Written for a non-programmer. **You** = steps only a human can do. **Claude** = ask Claude Code to do it.
Expect 1–3 weeks end to end. Most of that is waiting for Apple.

---

## Stage 1: Set up the Mac (≈ 1–2 hours, mostly downloading)

1. **You: free up disk space.** Xcode plus the iPhone simulator needs about **30 GB** free. This Mac had about 23 GB free when the project was set up.
2. **You: install Xcode 26** from the Mac App Store (free). Open it once, accept the licence, and let it install the iOS components.
3. **You:** in Terminal (or type `! sudo xcode-select -s /Applications/Xcode.app` in Claude Code), point the command-line tools at Xcode.
4. **Claude:** "Build The Offline Key and run the unit tests." The commands are:
   ```bash
   cd TheOfflineKey
   xcodebuild -project foqos.xcodeproj -scheme foqos -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
   make test
   ```
   This is the first real compile of the renamed app. Claude fixes anything that fails.

## Stage 2: Accounts, name and domain (≈ 1–3 days, start immediately)

5. **You: enroll in the Apple Developer Program** as an **Individual** ($99/yr) at https://developer.apple.com/programs/enroll/. Identity checks can take a day or two. A free account will not work.
6. **You: buy the domain `theofflinekey.com`** (~$12/yr, e.g. Cloudflare or Namecheap).
   - If it's taken, choose another and tell Claude. It must be changed in a few places *before* launch. NFC tags users write later contain this domain forever.
7. **Done: GitHub repository.** The code lives at https://github.com/ArmaanMalhotra/theofflinekey, and the app and website link there.
8. **You: buy NFC stickers.** Ten or more NTAG213 or NTAG215 cost about $5–15 on Amazon.
9. **You: sanity-check the name.** Search the App Store and https://tmsearch.uspto.gov for "The Offline Key" to make sure nobody is already using it.

## Stage 3: Run it on your iPhone (≈ 1 hour)

10. **You:** open Xcode → Settings → Accounts → **+** → sign in with your Apple ID.
11. **You:** find your **Team ID** at https://developer.apple.com/account → Membership details (10 characters).
12. **Claude:** "Set my Team ID to XXXXXXXXXX." This runs `scripts/set-team-id.sh`.
13. **You:** on the iPhone, go to Settings → Privacy & Security → **Developer Mode** → On (it restarts). Plug the phone into the Mac and tap **Trust**.
14. **Claude:** "Build and install on my iPhone." Or do it yourself: open `foqos.xcodeproj`, pick the **foqos** scheme and your iPhone at the top, and press ▶.
15. **You: test everything on the phone.** Grant Screen Time access, create a profile, write an NFC tag, tap to block, tap to unblock. Also try a QR code, a timer and a widget. Tell Claude about anything odd.

## Stage 4: Website and Apple permissions (start the same day as Stage 3)

16. **Claude:** "Publish the website with GitHub Pages." (The repo is already on GitHub and the `gh` tool is logged in.)
    - GitHub Pages: repo Settings → Pages → deploy from the `website/` folder, or have Claude set up a small deploy workflow. Custom domain: `theofflinekey.com`.
    - At your domain registrar, point DNS at GitHub Pages (Claude will give you the exact records) and tick "Enforce HTTPS".
    - Check `https://theofflinekey.com/.well-known/apple-app-site-association` loads. NFC tags and QR codes need it to open the app.
17. **You: request Family Controls (Distribution)** for all four bundle IDs, using the text in [appstore/FAMILY_CONTROLS_REQUEST.md](../appstore/FAMILY_CONTROLS_REQUEST.md). **This is the slowest step (days to weeks), so do it as soon as the bundle IDs exist** (after step 14).

## Stage 5: App Store Connect (≈ 2 hours)

18. **You:** create the app in App Store Connect using [appstore/APP_STORE_LISTING.md](../appstore/APP_STORE_LISTING.md). Fill in the privacy section as **Data Not Collected**.
19. **You:** take screenshots ([appstore/SCREENSHOTS.md](../appstore/SCREENSHOTS.md)) and record the 30–60 second NFC demo video ([appstore/REVIEW_NOTES.md](../appstore/REVIEW_NOTES.md)).
20. **Claude:** once the listing exists, update the App Store link on the website. It's the `APPSTORE` placeholder in `scripts/build-website.py`.

## Stage 6: TestFlight and submission (after Family Controls approval)

21. **Claude / You:** archive and upload.
    - In Xcode: Product → Archive → Distribute App → App Store Connect.
    - Or give Claude an App Store Connect API key (App Store Connect → Users and Access → Integrations) so it can upload from the terminal.
22. **You:** in TestFlight, install the build on your phone and a friend's. Use it for a few days.
23. **You:** in App Store Connect, attach the build to version 1.0.0, paste the review notes and video link, and press **Submit for Review**. Reviews usually take 1–3 days. If Apple rejects it, paste their message to Claude.

---

## Placeholders still to fill

| Placeholder | Where | Filled by |
|---|---|---|
| Team ID (`DEVELOPMENT_TEAM = ""`, `YOUR_TEAM_ID`) | Xcode project, `website/.well-known/apple-app-site-association` | `scripts/set-team-id.sh` (step 12) |
| App Store link (`idYOUR_APP_ID`) | `scripts/build-website.py` → `website/*.html` | Claude, after step 18 |
| GitHub location `github.com/ArmaanMalhotra/theofflinekey` | app About screen, website, docs | Done. Update all links if the repo moves |
| Domain `theofflinekey.com` | app, entitlements, website `CNAME` | Correct if you choose a different domain (before launch) |
| Demo video link | `appstore/REVIEW_NOTES.md` | You (step 19) |

## Keeping up with Foqos

Upstream Foqos fixes Screen Time bugs regularly. To pull them in, ask Claude: "Merge the latest upstream Foqos changes." It runs `git fetch upstream && git merge upstream/main`, fixes any conflicts, and keeps our renamed text.

Note: from version 2.6 the App Store version of Foqos is run by a different company (AI Tools Apps SRL). The GitHub repository was still MIT-licensed and maintained by Ali Waseem as of December 2026. If it changes licence or stops updating, The Offline Key keeps working from its own copy.
