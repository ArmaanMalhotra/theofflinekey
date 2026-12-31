# App Review notes

Paste the block below into **App Store Connect → your version → App Review Information → Notes**.

- Leave "Sign-in required" **unchecked**: the app has no accounts.
- Add your name, phone and email as the contact. Apple only uses these to reach you.

**Attach a short screen recording.** Apple reviewers usually don't have NFC tags, and they often reject hardware-dependent apps they can't test. A 30–60 second video is the best defence. Record it on your iPhone with Control Center → Screen Recording, and show:

1. Creating a profile and picking apps.
2. Tapping an NFC tag to start blocking.
3. Opening a blocked app, which shows the shield.
4. Tapping the tag again to unblock.

Upload it as an unlisted YouTube video or a private link, and paste the URL into the notes.

```
Thank you for reviewing The Offline Key.

WHAT THE APP DOES
The Offline Key helps people limit their own phone use. The user chooses apps and websites to block, then starts and stops blocking by tapping an NFC tag, scanning a QR code or barcode, using a timer or schedule, or pressing a button. It is free, has no account, no in-app purchases and no network requests. All data stays on the device.

USE OF SCREEN TIME / FAMILY CONTROLS
The app requests FamilyControls authorization for the individual user (AuthorizationCenter .individual) so the user can restrict apps on their own device. It uses ManagedSettings to shield the selected apps and websites, and DeviceActivity extensions to end timers, breaks and schedules. The app never sees which apps are selected (opaque tokens) and never transmits usage data.

HOW TO TEST WITHOUT AN NFC TAG
1. Open the app and grant Screen Time access when prompted.
2. Tap "Create Profile", give it a name and choose one or two apps (for example Safari or News).
3. For the blocking strategy, choose "Manual" (start and stop with a button), then save.
4. Start the profile. Open the selected app: it shows the blocking shield.
5. Return to The Offline Key and stop the profile. The app opens normally again.

QR code test: choose the "QR Code/Barcode" strategy. Scanning any barcode or QR code (for example a product barcode) starts blocking, and scanning the same code again stops it. Each profile can also display its own QR code from its detail screen. In a profile's Physical Unlocks section, QR/Barcode → "Print a New Key" makes a random code and a one-page PDF key sheet. The PDF is written to the app's temporary folder and shared only through the standard iOS share sheet; nothing is uploaded.

BY DESIGN: if a profile has "approved unlock" tags or codes, Siri, Shortcuts, Control Center and the "Reset Session" button refuse to stop or pause it, with an explanatory message. Only scanning an approved tag or code (or a limited emergency unblock) ends it. To test the Shortcuts actions, use a profile without approved tags.

NFC test: the NFC strategies work the same way with any NFC sticker (NTAG213/215). A demo video is linked here: [PASTE VIDEO LINK]

Source code: https://github.com/ArmaanMalhotra/theofflinekey
```
