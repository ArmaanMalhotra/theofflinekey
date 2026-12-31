# App Store Connect: listing text and settings

Copy each field into App Store Connect (https://appstoreconnect.apple.com → Apps → + → New App).
Character limits are Apple's.

## New App form

| Field | Value |
|---|---|
| Platform | iOS |
| Name (≤30) | `The Offline Key` |
| Primary language | English (U.S.) |
| Bundle ID | `com.theofflinekey.app` (appears after Xcode first registers it, or create it in Certificates, Identifiers & Profiles) |
| SKU | `theofflinekey-ios` |
| User access | Full access |

## App Information

| Field | Value |
|---|---|
| Subtitle (≤30) | `Tap a tag. Lock your apps.` |
| Category | Primary: **Productivity**. Secondary: **Health & Fitness** |
| Content rights | "Does not contain, show, or access third-party content" |
| Age rating | Answer **None/No** to every question → **4+** |
| Copyright | `2026 The Offline Key contributors` |

## Pricing and Availability

- Price: **Free**
- Availability: all countries and regions
- No in-app purchases

## Version 1.0.0

### Promotional text (≤170, can change any time without review)
```
No $59 gadget, no subscription, no tracking. Your key is a 30-cent NFC sticker or a printed QR code. Tap it to lock away the apps that steal your time.
```

### Description (≤4000)
```
The Offline Key is a physical key for your phone.

Stick a cheap NFC tag on your desk, by your bed or by the front door. Tap your iPhone on it and the apps and websites you choose are locked. To get them back, you have to walk back to the tag. That small bit of friction is enough to break the habit of reaching for your phone.

NO GADGET TO BUY
• Any NFC sticker works (about 30 cents), or print a QR code on paper
• Use a barcode you already own, such as a book or a cereal box
• Give a key to a friend, or leave it in another room

FREE, PRIVATE AND OPEN SOURCE
• No subscription, no premium tier, no ads, no in-app purchases
• No account and no tracking: everything stays on your iPhone
• The full source code is public on GitHub

MANY WAYS TO LOCK AND UNLOCK
• NFC tags: tap to start, tap the same tag to stop
• QR codes and barcodes: print a ready-made key sheet from the app, or use any barcode you own
• Timers: block for a set time, even overnight, with an optional tag to end early
• Schedules: block automatically every day
• Pause and temporary access: allow a short, limited break without ending your session
• Siri, Shortcuts, widgets and Control Center

BUILT TO STICK
• Approved unlock tags: only your chosen tag can end a session. Siri, Shortcuts, Control Center and copied links can't
• A scheduled profile can't replace a locked session
• Hard Mode: no stopping for a minimum time
• Prevent app deletion and new app installs during a session
• Limited emergency unblocks for real emergencies
• Timed breaks that resume blocking automatically

STAY ON TRACK
• Session history, streaks and insights
• Live Activities on the Lock Screen and Dynamic Island
• Profiles for work, study, bedtime or anything else

The Offline Key uses Apple's Screen Time framework. Your app choices are anonymous to the app and never leave your device.

The Offline Key is an independent fork of Foqos, the open-source app blocker by Ali Waseem, released under the MIT License. It is not affiliated with Foqos.

NFC features need an iPhone XS or later and an NFC sticker such as NTAG213. QR codes work on any iPhone.
```

### Keywords (≤100, comma-separated, no spaces after commas)
```
nfc,app blocker,screen time,focus,block apps,digital detox,qr,dumbphone,study,phone addiction
```
Don't add other apps' names (e.g. Brick, Opal, Foqos). Guideline 2.3.7 forbids it.

### URLs
| Field | Value |
|---|---|
| Support URL | `https://theofflinekey.com/support.html` |
| Marketing URL | `https://theofflinekey.com` |
| Privacy Policy URL | `https://theofflinekey.com/privacy.html` |

### What's New (for 1.0.0)
```
First release of The Offline Key.
```

## App Privacy ("nutrition label")

App Store Connect → App Privacy → Get Started:

- **"Do you or your third-party partners collect data from this app?" → No.**
- Result shown on the App Store: **Data Not Collected**.

This is accurate for the code as shipped:
- No analytics or ad SDKs.
- No network requests to any server.
- Screen Time tokens, profiles and history never leave the device.
- The iCloud key-value record is the user's own iCloud. With Mac sync hidden, it holds only an empty status record, and Apple doesn't count the user's own iCloud as collection.

## Export compliance

The app already declares `ITSAppUsesNonExemptEncryption = NO` in Info.plist, so App Store Connect won't ask.

## Screenshots

See [SCREENSHOTS.md](SCREENSHOTS.md).

## App Review information

See [REVIEW_NOTES.md](REVIEW_NOTES.md). Put the text into "Notes" and attach the demo video.
