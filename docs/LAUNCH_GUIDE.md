# Device verification and release checklist

> **Parked (2026-12-20).** This guide is kept for reference in case the project restarts. See the README for why.
> **Updated 2026-12-21 (overnight run):** the steps were walked through as if the paid account existed, and gaps were fixed. **[Day one](#day-one-the-order-once-the-99-is-paid)** below gives the exact order. Everything to check on a real iPhone is in [PHONE_TEST_CHECKLIST.md](PHONE_TEST_CHECKLIST.md).

## Build prerequisites

1. Install Xcode and select the iOS toolchain. Review the [build instructions](../README.md#building) and targets in `foqos.xcodeproj`.
2. Configure a development team and provisioning profiles with Family Controls for the app and its extensions. Use `scripts/set-team-id.sh` to update the team ID consistently.
3. Review bundle IDs, App Groups, associated domains and entitlements together. The domain in the source is a placeholder. Use a domain under the developer’s control before writing persistent links to tags.
4. Run `make lint`, `make build` and `make test`. Install the **foqos** scheme on a physical iPhone for NFC and Screen Time checks.

## Test matrix

1. **You: free up disk space.** Xcode plus the iPhone simulator needs about **30 GB** free. This Mac had about 23 GB free on 2026-12-19 and only about **8 GB** on 2026-12-21. Check System Settings → General → Storage.
2. **You: install Xcode 26** from the Mac App Store (free). Open it once, accept the license, and let it install the iOS components.
3. **You:** in Terminal (or type `! sudo xcode-select -s /Applications/Xcode.app` in Claude Code), point the command-line tools at Xcode.
4. **Claude:** "Build The Offline Key and run the unit tests." The commands are:
   ```bash
   cd TheOfflineKey
   xcodebuild -project foqos.xcodeproj -scheme foqos -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
   make test
   ```
   This is the first real compile of the renamed app. Claude fixes anything that fails.
   - Before Xcode exists, `scripts/check-logic.sh` compiles and tests the core logic with just the Command Line Tools (about 120 tests, 5 seconds). Passing it does **not** mean the app builds. Expect Xcode to find a few problems in code that couldn't be compiled without it. Those files are listed in `scripts/logic-check/README.md`.

Record device, build, OS version and observed results for each case. Verify permissions and recovery separately. See [testing notes](testing/).

## Distribution dependencies

- Verify the identity, name and App Store listing. Preserve upstream licence notices and review the [changes since Foqos](../README.md#differences-from-upstream-foqos).
- Confirm distribution entitlements for every target. Prepare the privacy answers, review notes, screenshots and demonstration recording in [appstore/](../appstore/).
- Replace placeholder team, domain and App Store values. Rebuild the [website](../website/) with `scripts/build-website.py` and check HTTPS and associated-domain routing.
- After hardware checks, validate the signed archive through TestFlight before considering a public release.

10. **You:** open Xcode → Settings → Accounts → **+** → sign in with your Apple ID.
11. **You:** find your **Team ID** at https://developer.apple.com/account → Membership details (10 characters).
12. **Claude:** "Set my Team ID to XXXXXXXXXX." This runs `scripts/set-team-id.sh`.
13. **You:** on the iPhone, go to Settings → Privacy & Security → **Developer Mode** → On (it restarts). Plug the phone into the Mac and tap **Trust**.
14. **Claude:** "Build and install on my iPhone." Or do it yourself: open `foqos.xcodeproj`, pick the **foqos** scheme and your iPhone at the top, and press ▶.
    - On the first device build, Xcode's automatic signing registers the five iPhone bundle IDs (`com.theofflinekey.app` plus `.DeviceMonitor`, `.ShieldAction`, `.ShieldConfig` and `.Widget`), the App Group `group.com.theofflinekey.app` and the associated domain. If it shows a red signing error on a target, open that target's **Signing & Capabilities** tab, make sure your team is selected, and press "Try Again".
    - Family Controls works on your own phone in **development** builds without Apple's approval. Approval is only needed for TestFlight and the App Store.
    - The Mac targets (`Foqos Mac`, `FoqosFilter`) aren't part of the iPhone scheme. Leave them alone; they're dormant in this fork.
15. **You: test everything on the phone** using [PHONE_TEST_CHECKLIST.md](PHONE_TEST_CHECKLIST.md). The basics are: grant Screen Time access, create a profile, write an NFC tag, tap to block, tap to unblock, then a QR code, a timer and a widget. The checklist also covers the anti-bypass fixes and new features (printed key sheet, "I'm stuck" link) from the overnight run. Tell Claude about anything odd.

## Stage 4: Website and Apple permissions (start the same day as Stage 3)

16. **Claude:** "Publish the website with GitHub Pages." (The repo is already on GitHub and the `gh` tool is logged in.)
    - GitHub Pages: repo Settings → Pages → deploy from the `website/` folder, or have Claude set up a small deploy workflow. Custom domain: `theofflinekey.com`.
    - At your domain registrar, point DNS at GitHub Pages (Claude will give you the exact records) and tick "Enforce HTTPS".
    - Check `https://theofflinekey.com/.well-known/apple-app-site-association` loads. NFC tags and QR codes need it to open the app.
17. **You: request Family Controls (Distribution)** for the three bundle IDs that use it (the app, DeviceMonitor and ShieldAction), using the text in [appstore/FAMILY_CONTROLS_REQUEST.md](../appstore/FAMILY_CONTROLS_REQUEST.md). **This is the slowest step (days to weeks), so do it as soon as the bundle IDs exist** (after step 14).

## Stage 5: App Store Connect (≈ 2 hours)

18. **You:** create the app in App Store Connect using [appstore/APP_STORE_LISTING.md](../appstore/APP_STORE_LISTING.md). Fill in the privacy section as **Data Not Collected**.
    - **Age rating questionnaire:** answer "None" to everything, which gives 4+. The app has no web browser, no user-generated content and no chat.
    - **Export compliance** (asked on every upload): choose that the app uses no encryption beyond what's exempt. The only cryptography is the profile password hash (PBKDF2 via CommonCrypto), and authentication is exempt. Claude can add `ITSAppUsesNonExemptEncryption = NO` to the build settings after the first Xcode build, so the question stops appearing.
    - **Content rights:** "Does not contain third-party content."
19. **You:** take screenshots ([appstore/SCREENSHOTS.md](../appstore/SCREENSHOTS.md)) and record the 30–60 second NFC demo video ([appstore/REVIEW_NOTES.md](../appstore/REVIEW_NOTES.md)).
20. **Claude:** once the listing exists, update the App Store link on the website. It's the `APPSTORE` placeholder in `scripts/build-website.py`.

## Stage 6: TestFlight and submission (after Family Controls approval)

21. **Claude / You:** archive and upload.
    - In Xcode: Product → Archive → Distribute App → App Store Connect.
    - Or give Claude an App Store Connect API key (App Store Connect → Users and Access → Integrations) so it can upload from the terminal.
22. **You:** in TestFlight, install the build on your phone and a friend's. Use it for a few days.
23. **You:** in App Store Connect, attach the build to version 1.0.0, paste the review notes and video link, and press **Submit for Review**. Reviews usually take 1–3 days. If Apple rejects it, paste their message to Claude.

---

## Day one: the order once the $99 is paid

Apple's account activation can take 24–48 hours after payment. Once the account shows as active:

1. **Morning (1–2 h):**
   - Install Xcode if it isn't already (Stage 1).
   - Sign in under Xcode → Settings → Accounts.
   - Copy your Team ID and tell Claude: "Set my Team ID to XXXXXXXXXX".
2. **Claude:** build, run `make test` and `make lint`, and fix whatever Xcode finds. Expect a handful of compile errors in files that couldn't be compiled before (see `scripts/logic-check/README.md`).
3. **Install on your iPhone** (Stage 3, step 14) and work through [PHONE_TEST_CHECKLIST.md](PHONE_TEST_CHECKLIST.md). Budget 1–2 hours, plus the overnight checks: midnight timer, schedules.
4. **Same day:** request Family Controls Distribution for the three bundle IDs (step 17). Do this as soon as step 3 has registered the IDs. It's the long pole.
5. **Same day:**
   - Buy the domain.
   - Tell Claude "Publish the website".
   - Add the DNS records Claude gives you.
   - Check the `apple-app-site-association` URL loads (step 16).
6. **Same day:** create the App Store Connect record (step 18), take screenshots and record the demo video (step 19).
7. **When Apple approves Family Controls:** archive, upload and install from TestFlight (steps 21–22). Until approval arrives, TestFlight won't accept the build, because it carries the Family Controls entitlement. So "one day from iPhone to TestFlight" is possible only if approval is quick. Apple's wait is 1 day to 6+ weeks.

## Placeholders still to fill

| Placeholder | Where | Filled by |
|---|---|---|
| Team ID (`DEVELOPMENT_TEAM = ""` / `YOUR_TEAM_ID`) | `foqos.xcodeproj/project.pbxproj` (20 build configurations), `website/.well-known/apple-app-site-association`; Mac release only: `scripts/release-mac.sh`, `Config/MacReleaseExportOptions.plist` | `scripts/set-team-id.sh` does the first two (step 12) |
| App Store link (`idYOUR_APP_ID`) | `scripts/build-website.py` (the `APPSTORE` line), which regenerates `website/index.html` and `website/404.html` | Claude, after step 18 |
| GitHub location `github.com/ArmaanMalhotra/theofflinekey` | `Foqos/Utils/OfflineKeyLinks.swift`, `PermissionsIntroScreen.swift`, `scripts/build-website.py`, README, SUPPORT, issue templates, appstore/ | Done. Update all of them if the repo moves |
| Domain `theofflinekey.com` | **App:** `Foqos/foqos.entitlements` (applinks), `Foqos/Utils/OfflineKeyLinks.swift`, `Foqos/Utils/NFCScannerUtil.swift` (host check), `Foqos/Models/BlockedProfiles+App.swift` (profile links written to tags), `BlockedProfilePhysicalUnblockSelector.swift` (preview), `Foqos/Views/SettingsView.swift`. **Widget:** `FoqosWidgetLiveActivity.swift`, `WidgetDataStore.swift`, `ProfileWidgetEntry.swift`. **Tests:** `BlockedProfilesRegressionTests.swift`, `BackgroundActionPolicyTests.swift`. **Website:** `website/CNAME`, `scripts/build-website.py`. **Docs:** appstore/ | Change *before* launch if you pick a different domain. Ask Claude to replace it everywhere and rerun the tests |
| Demo video link | `appstore/REVIEW_NOTES.md` | You (step 19) |

## Keeping up with Foqos

Upstream Foqos fixes Screen Time bugs regularly. To pull them in, ask Claude: "Merge the latest upstream Foqos changes." It runs `git fetch upstream && git merge upstream/main`, fixes any conflicts, and keeps our renamed text.

Note: from version 2.6 the App Store version of Foqos is run by a different company (AI Tools Apps SRL). The GitHub repository was still MIT-licensed and maintained by Ali Waseem as of December 2026. If it changes license or stops updating, The Offline Key keeps working from its own copy.
