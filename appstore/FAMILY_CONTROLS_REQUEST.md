# Family Controls (Distribution) entitlement requests

Apple must approve the Family Controls entitlement before the app can go to TestFlight or the App Store. Development builds on your own iPhone work without approval.

- **Who:** the Account Holder of the Apple Developer account, which is you if you enrolled as an Individual.
- **Where:** https://developer.apple.com/contact/request/family-controls-distribution
- **How many:** **one request per bundle ID below.** Submit them all on the same day. Apple reviews each one separately, and developers report waits from 1 day to 6+ weeks.

| # | Bundle ID | What it is |
|---|---|---|
| 1 | `com.theofflinekey.app` | The main app |
| 2 | `com.theofflinekey.app.DeviceMonitor` | Device Activity Monitor extension: ends timers, breaks and schedules |
| 3 | `com.theofflinekey.app.ShieldAction` | Shield Action extension: handles the button on the blocking screen |

**Not needed:** `com.theofflinekey.app.ShieldConfig` (it draws the blocking screen) and `com.theofflinekey.app.Widget`. Their entitlements files only contain App Groups, not Family Controls, which is the same as upstream Foqos. Only request them if Xcode or Apple asks.

The bundle IDs must already exist in Certificates, Identifiers & Profiles. Opening the project in Xcode with automatic signing creates them on the first build. You can also create them by hand under Identifiers → +.

## Text to paste

Use the same answers for each request, changing only the bundle ID and the line about the extension.

**App name:** The Offline Key

**Describe your app and how it uses the Family Controls framework:**
```
The Offline Key is a free, open-source self-control app for adults. A person uses it on their own iPhone to block apps and websites that distract them. Blocking is started and stopped by tapping an NFC tag, scanning a QR code, a timer, a schedule, or a button.

We use FamilyControls with AuthorizationCenter.requestAuthorization(for: .individual), so the user authorizes restrictions on their own device with Face ID / passcode. The user picks apps with FamilyActivityPicker; the selection stays as opaque tokens on the device. ManagedSettings applies shields to the selected apps and web domains during a session. DeviceActivity monitor, shield configuration and shield action extensions end timed sessions and breaks, draw the shield screen, and handle its button.

The app has no account, no server, no analytics and no network requests. No usage data or app selections ever leave the device. It is not used for employee monitoring, device management or parental surveillance.

Source code: https://github.com/ArmaanMalhotra/theofflinekey
```

**For extension requests, add one line:**
- DeviceMonitor: `This bundle ID is the app's Device Activity Monitor extension, which re-applies or removes shields when a timer, break or schedule interval ends.`
- ShieldAction: `This bundle ID is the app's Shield Action extension, which handles the buttons on the blocking screen (e.g. temporary access).`
- ShieldConfig (only if Apple asks for it): `This bundle ID is the app's Shield Configuration extension, which customises the blocking screen shown over restricted apps.`

## After approval

- In Certificates, Identifiers & Profiles, each bundle ID shows **Family Controls (Distribution)** as *Assigned*.
- Xcode's automatic signing picks it up on the next archive. No code changes are needed.
- If a request gets no reply after ~2 weeks: Apple Developer Support has advised filing a code-level support request (developer.apple.com/contact) with your Team ID and the bundle IDs.
