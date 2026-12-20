import sys, pathlib
out = pathlib.Path(sys.argv[1])
GITHUB = "https://github.com/ArmaanMalhotra/theofflinekey"
APPSTORE = "https://apps.apple.com/app/the-offline-key/idYOUR_APP_ID"

def page(title, body, desc):
    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title}</title>
  <meta name="description" content="{desc}">
  <link rel="icon" href="/assets/app-icon-1024.png">
  <link rel="stylesheet" href="/assets/style.css">
</head>
<body>
  <header class="site">
    <nav>
      <a class="brand" href="/"><img src="/assets/app-icon-1024.png" alt="">The Offline Key</a>
      <a href="/support.html">Help</a>
      <a href="/privacy.html">Privacy</a>
      <a href="{GITHUB}">Source code</a>
    </nav>
  </header>
  <main>
{body}
  </main>
  <footer class="site">
    The Offline Key is free and open source (MIT). It is an independent fork of
    <a href="https://github.com/foqos-community/foqos">Foqos</a> by Ali Waseem and is not affiliated with Foqos.<br>
    Questions or bugs? <a href="{GITHUB}/issues">Open an issue on GitHub</a>.
  </footer>
</body>
</html>
"""

index = f"""
    <section class="hero">
      <img src="/assets/app-icon-1024.png" alt="The Offline Key app icon">
      <h1>The Offline Key</h1>
      <p class="tagline">A physical key for your phone. Tap a tag to lock away distracting apps. Tap it again to get them back.</p>
      <a class="button" href="{APPSTORE}">Download on the App Store</a>
    </section>

    <div class="grid">
      <div class="card"><h3>Tap to focus</h3><p>Stick a cheap NFC tag on your desk, by your bed or at the door. Tap your iPhone on it to block the apps and websites you choose.</p></div>
      <div class="card"><h3>Walk away to unlock</h3><p>To get your apps back you have to go back to the tag. That small walk is enough to break the reflex of opening your phone.</p></div>
      <div class="card"><h3>No tag? Use a QR code</h3><p>Print a QR code or use any barcode you already own. Timers, schedules, breaks and Siri work too.</p></div>
      <div class="card"><h3>Free forever</h3><p>No subscription, no ads, no account and no tracking. Everything stays on your iPhone. The code is public on GitHub.</p></div>
    </div>

    <h2>How it works</h2>
    <ol>
      <li>Give The Offline Key Screen Time access. It uses Apple's own Screen Time system to block apps.</li>
      <li>Create a profile, such as "Work" or "Bedtime", and choose the apps, categories and websites to block.</li>
      <li>Choose how it starts and stops: an NFC tag, a QR code, a timer, a schedule or a button.</li>
      <li>Start your session. Blocked apps show a shield screen until you stop the session the way you chose.</li>
    </ol>

    <h2>What you need</h2>
    <ul>
      <li>An iPhone running iOS 18.5 or later.</li>
      <li>For NFC: an iPhone XS or newer, plus any NTAG213 or NTAG215 sticker (about $0.30 each online).</li>
      <li>For QR codes: just the camera.</li>
    </ul>
"""

support = f"""
    <h1>Help Center</h1>
    <p>Setup guides and answers to common questions. Can't find what you need? <a href="{GITHUB}/issues">Ask on GitHub</a>.</p>

    <h2>Getting started</h2>
    <ol>
      <li>Open The Offline Key and grant <strong>Screen Time access</strong> when asked. This lets the app block apps; it does not let anyone see your usage.</li>
      <li>Tap <strong>Create profile</strong>, name it, and pick the apps, categories and websites to block.</li>
      <li>Choose a <strong>blocking strategy</strong> (see below), then start the profile.</li>
    </ol>

    <h2>NFC tags</h2>
    <p>Any NTAG213, NTAG215 or NTAG216 sticker works. You can also use some cards you already have, such as transit cards. In a profile you can write the profile's link onto a blank tag, or simply scan an existing tag to use its built-in ID.</p>
    <p class="note">If a tag is configured as an <strong>approved unlock tag</strong>, only that tag can stop the profile. Scanning other tags, or opening the profile's link from elsewhere, will not stop it.</p>

    <h2>QR codes and barcodes</h2>
    <p>Each profile can show its own QR code. Print it, or scan any barcode you own (a book, a product box). Scan the same code again to stop.</p>

    <h2>Blocking strategies</h2>
    <table>
      <tr><th>Strategy</th><th>How it works</th></tr>
      <tr><td>NFC</td><td>Tap a tag to start; tap the same tag to stop.</td></tr>
      <tr><td>QR code</td><td>Scan a code to start; scan the same code to stop.</td></tr>
      <tr><td>Manual + NFC / QR</td><td>Start in the app; stop only with a tag or code.</td></tr>
      <tr><td>Timer + NFC / QR</td><td>Blocks for a set time; a tag or code ends it early.</td></tr>
      <tr><td>Pause timer</td><td>One scan pauses blocking briefly; a second scan during the pause stops it.</td></tr>
      <tr><td>Temporary access</td><td>Keeps blocking but allows a few short opens; stop with a tag or code.</td></tr>
      <tr><td>Manual / Timer</td><td>Start and stop with buttons, or let a timer end it.</td></tr>
    </table>

    <h2>Breaks, Hard Mode and emergency unblocks</h2>
    <ul>
      <li><strong>Breaks</strong> pause blocking for a set time and resume automatically.</li>
      <li><strong>Hard Mode</strong> stops you ending a session for a minimum number of minutes.</li>
      <li><strong>Emergency unblock</strong> ends a session without your tag. You get a limited number every four weeks.</li>
    </ul>

    <h2>Siri and Shortcuts</h2>
    <p>Open the app once, then say things like "Start Work in Offline Key" or "Stop my session in Offline Key". In the Shortcuts app you can build an NFC automation: <em>Automation → New → NFC</em>, scan the tag, choose <em>Run Immediately</em>, and add the "Check if Offline Key Session is Active", "Start Offline Key Profile" and "Stop Offline Key Profile" actions inside an If block.</p>
    <p class="note">Want sessions to stop <em>only</em> inside the app? Turn on <strong>Require The Offline Key to Stop</strong> in the profile. Shortcuts, widgets and Control Center can then no longer stop it.</p>

    <h2>Troubleshooting</h2>
    <ul>
      <li><strong>Apps stay blocked after a session ends:</strong> open Settings in the app and use <em>Fix Stuck Blocking</em>.</li>
      <li><strong>A schedule didn't start:</strong> iOS sometimes skips background schedules, especially if other blocking apps are installed. Open the app to resync, and avoid running several blockers at once.</li>
      <li><strong>Timers end at midnight:</strong> this is a known limitation of Apple's timer system. Use a schedule for sessions that cross midnight.</li>
      <li><strong>The NFC scanner won't read a tag:</strong> hold the top edge of the iPhone against the tag for a second. Phone cases with metal or magnets can interfere.</li>
      <li><strong>I can't block Settings:</strong> see <a href="/blocking-native-apps.html">Blocking Safari &amp; Settings</a>.</li>
    </ul>

    <h2>Is it really free?</h2>
    <p>Yes. The Offline Key has no subscription, ads, in-app purchases, analytics or account. It is open source under the MIT License, so anyone can check the code.</p>
"""

native = """
    <h1>Blocking Safari &amp; Settings</h1>
    <p>Apple's Screen Time system lets apps block most apps and websites, but it has limits.</p>

    <h2>Safari and websites</h2>
    <ul>
      <li>Add Safari in the app picker to block the whole browser, or keep Safari and add specific websites to the profile.</li>
      <li>Website blocking works in Safari and in apps that use Apple's web views. Other browsers, such as Chrome, should be blocked as apps.</li>
    </ul>

    <h2>Settings and other system apps</h2>
    <p>Apple does not allow third-party apps to block Settings, Phone or a few other system apps. That means a determined person can always turn off The Offline Key's Screen Time access in Settings.</p>
    <p>To make that harder:</p>
    <ol>
      <li>Turn on <strong>Prevent App Deletion</strong> in your profile so the app can't be deleted during a session.</li>
      <li>In iOS Settings → Screen Time, set a <strong>Screen Time passcode</strong> and ask a friend to type it so you don't know it. On iOS 26.4 and later, this passcode can be required before an app's Screen Time access is removed.</li>
      <li>Block the App Store and Shortcuts during sessions if you use them to get around blocks.</li>
    </ol>
    <p class="note">No self-imposed blocker is impossible to bypass. The Offline Key works by adding friction, not by locking you out completely.</p>
"""

privacy = f"""
    <h1>Privacy Policy</h1>
    <p><em>Effective 19 December 2026</em></p>
    <p>The Offline Key is built to work without collecting anything about you. This policy explains what the app stores and where.</p>

    <h2>The short version</h2>
    <ul>
      <li>We do not collect, sell or share any personal data.</li>
      <li>There is no account, no analytics, no advertising and no tracking.</li>
      <li>Everything the app stores stays on your iPhone.</li>
    </ul>

    <h2>What stays on your device</h2>
    <ul>
      <li><strong>Profiles and settings</strong>: names, chosen strategies, timers, schedules and website lists.</li>
      <li><strong>Session history</strong>: when sessions and breaks started and ended, used for your streaks and insights.</li>
      <li><strong>App selections</strong>: Apple's Screen Time system gives the app anonymous tokens for the apps you choose. The app cannot see which apps they are, and the tokens only work on your device.</li>
      <li><strong>Tags and codes</strong>: the ID or link of NFC tags and the text of QR codes or barcodes you register, so the app can recognise them.</li>
    </ul>
    <p>This data is stored in the app's private storage on your iPhone and is shared only with the app's own widgets and extensions. Deleting the app deletes it.</p>

    <h2>Camera and NFC</h2>
    <p>The camera is used only to scan QR codes and barcodes while the scanner is open. NFC is used only to read or write tags when you start a scan. Images and scans are processed on your device and are not saved or sent anywhere.</p>

    <h2>Screen Time</h2>
    <p>The app uses Apple's Screen Time frameworks (Family Controls, Managed Settings and Device Activity) only to block the apps and websites you choose and to run timers and schedules. Usage information never leaves your device.</p>

    <h2>iCloud</h2>
    <p>The app includes code for a future Mac companion that syncs website blocks through your own private iCloud key-value storage. In this version that feature is switched off; at most the app writes an empty status record there, containing no profile data. We cannot access your iCloud.</p>

    <h2>Exports</h2>
    <p>If you use the app's data export, the file is created on your device and goes only where you choose to share it.</p>

    <h2>Crash reports</h2>
    <p>If you have chosen to share analytics with app developers in iOS Settings, Apple may send us anonymous crash reports. These help fix bugs and contain no personal data from the app.</p>

    <h2>Children</h2>
    <p>The app does not collect data from anyone, including children.</p>

    <h2>Changes</h2>
    <p>If this policy changes, the new version will be posted on this page and in the public source code repository.</p>

    <h2>Contact</h2>
    <p>Questions? <a href="{GITHUB}/issues">Open an issue on GitHub</a>.</p>
"""

notfound = f"""
    <section class="hero">
      <img src="/assets/logo-sticker.png" alt="">
      <h1 id="title">Page not found</h1>
      <p class="tagline" id="message">This page doesn't exist.</p>
      <a class="button" id="action" href="/">Go to the home page</a>
    </section>
    <script>
      // NFC tags and QR codes hold links like /profile/<id>. If the app is installed, iOS opens it
      // directly and this page never shows. If not, explain what the link is for.
      if (location.pathname.startsWith("/profile/") || location.pathname.startsWith("/navigate/")) {{
        document.getElementById("title").textContent = "This is an Offline Key tag";
        document.getElementById("message").textContent =
          "Install The Offline Key on your iPhone, then scan this tag or code from inside the app.";
        var a = document.getElementById("action");
        a.textContent = "Get The Offline Key";
        a.href = "{APPSTORE}";
      }}
    </script>
"""

for name, title, body, desc in [
    ("index.html", "The Offline Key: tap a tag to block distracting apps", index, "Free, open-source iPhone app blocker. Tap an NFC tag or scan a QR code to lock away distracting apps."),
    ("support.html", "Help Center · The Offline Key", support, "Setup guides and answers for The Offline Key."),
    ("blocking-native-apps.html", "Blocking Safari & Settings · The Offline Key", native, "What The Offline Key can and cannot block on iPhone."),
    ("privacy.html", "Privacy Policy · The Offline Key", privacy, "The Offline Key collects no personal data."),
    ("404.html", "The Offline Key", notfound, "The Offline Key"),
]:
    (out / name).write_text(page(title, body, desc))
    print("wrote", name)
