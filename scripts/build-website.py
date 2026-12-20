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
      <li>For QR codes: just the camera, and a printer or any barcode you own. See <a href="/keys-without-nfc.html">Make a key without NFC</a>.</li>
    </ul>

    <h2>Why The Offline Key</h2>
    <ul>
      <li><strong>No gadget to buy.</strong> Physical-key blockers sell their key for $39–59. Here the key is a 30-cent sticker or a sheet of paper.</li>
      <li><strong>No subscription, ever.</strong> No premium tier and no in-app purchases.</li>
      <li><strong>Nothing leaves your phone.</strong> No account, no analytics, no ad tracking. The App Store label is "Data Not Collected".</li>
      <li><strong>Hard to wriggle out of.</strong> A profile locked to your key can't be stopped from Siri, Shortcuts, Control Center or a copied link. See <a href="/lock-it-down.html">Make it hard to cheat</a>.</li>
      <li><strong>Open source.</strong> Every feature is in the public code, which anyone can check.</li>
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
    <p class="note">If a tag is configured as an <strong>approved unlock tag</strong>, only that tag can stop the profile. Other tags, the profile's link opened from elsewhere, Siri, Shortcuts, Control Center and "Reset Session" can't stop or pause it.</p>
    <p><strong>The strongest key is a blank tag.</strong> If you scan a tag that has nothing written on it, the app remembers the tag's built-in hardware ID, which can't be copied into a link or a photo. A tag with the profile's link written on it, or a QR code, still works, but anyone who copies that link or photographs the code has a copy of your key.</p>

    <h2>QR codes and barcodes</h2>
    <p>Each profile can show its own QR code. Print it, or scan any barcode you own (a book, a product box). Scan the same code again to stop. No NFC tags? See <a href="/keys-without-nfc.html">Make a key without NFC</a>.</p>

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

    <h2 id="stuck">I'm stuck</h2>
    <p><strong>Lost your key, or can't stop a session?</strong> Try these in order.</p>
    <ol>
      <li><strong>Use a spare key.</strong> Any tag or code listed under the profile's <em>Physical Unlocks</em> works: another card from your printed key sheet, a copy a friend holds, or a second sticker. Without approved items, NFC and QR profiles stop with the same tag or code that started them.</li>
      <li><strong>Wait it out.</strong> Timer and schedule sessions end on their own. The session screen shows when.</li>
      <li><strong>Emergency unblock.</strong> On the session screen, tap <em>Emergency</em>. You get three every four weeks. It's hidden on profiles where you turned emergency unblocks off.</li>
      <li><strong>Last resort, outside the app.</strong> iOS lets you remove an app's Screen Time access in iOS Settings → Screen Time. If a Screen Time passcode is set, iOS may ask for it first (this is why a friend should agree how to give it back in a real emergency). What happens to the blocks after that is up to iOS, so check that your apps open again.</li>
    </ol>
    <p><strong>Apps are blocked but no session is running:</strong> open Settings in the app and tap <em>Fix Stuck Blocking</em>. It only appears when no session is active, and it keeps your profiles and history.</p>
    <p><strong>A timer finished but the session is still running:</strong> open the app. If the session screen shows <em>Reset Session</em>, tap it to end the session. It isn't offered on profiles with approved unlock items (one of those keys always stops the session) or while Hard Mode still has time to run.</p>

    <h2>Troubleshooting</h2>
    <ul>
      <li><strong>Apps stay blocked after a session ends:</strong> open Settings in the app and use <em>Fix Stuck Blocking</em>.</li>
      <li><strong>A schedule didn't start:</strong> iOS sometimes skips background schedules, especially if other blocking apps are installed. Open the app to resync, and avoid running several blockers at once.</li>
      <li><strong>Timers that cross midnight:</strong> The Offline Key schedules them with the full date, so an evening timer keeps running past midnight. (Foqos, which this app is based on, cut them off at 23:59.) If one still ends early, please report it on GitHub.</li>
      <li><strong>The NFC scanner won't read a tag:</strong> hold the top edge of the iPhone against the tag for a second. Phone cases with metal or magnets can interfere.</li>
      <li><strong>I can't block Settings:</strong> see <a href="/blocking-native-apps.html">Blocking Safari &amp; Settings</a>.</li>
    </ul>

    <h2>Making it hard to cheat</h2>
    <p>See <a href="/lock-it-down.html">Make it hard to cheat</a>. It covers giving a friend your Screen Time passcode, preventing app deletion and what no blocker can stop.</p>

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
    <p>More steps are in <a href="/lock-it-down.html">Make it hard to cheat</a>.</p>
    <p class="note">No self-imposed blocker is impossible to bypass. The Offline Key works by adding friction, not by locking you out completely.</p>
"""

keys = """
    <h1>Make a key without NFC</h1>
    <p>You don't need NFC stickers. Anything with a QR code or barcode can be your key, and paper is free.</p>

    <h2>Option 1: print a key sheet</h2>
    <ol>
      <li>Open the profile, go to <strong>Physical Unlocks</strong>, and under QR/Barcode tap <strong>Set</strong> (or <strong>Add Code</strong>).</li>
      <li>Choose <strong>Print a New Key</strong>. The app makes a random code, adds it to the profile as "Printed key 1", and opens a one-page sheet with four copies of the code.</li>
      <li>Tap <strong>Print or Share Key Sheet</strong>. Choose a <strong>QR code</strong> strategy for the profile, such as "Manual + QR", then save it.</li>
      <li>Cut out the cards. Keep one somewhere inconvenient, give one to a friend, and keep a spare somewhere safe.</li>
    </ol>
    <p>With a QR strategy, only codes from that sheet (and any other approved QR codes) can stop the profile by scanning. To retire a sheet, delete its "Printed key" entry from Physical Unlocks.</p>

    <h2>Option 2: print the profile's QR code</h2>
    <ol>
      <li>Open the profile in The Offline Key and tap the QR code button.</li>
      <li>Tap <strong>Share QR code</strong> and print it, or save it and print it later.</li>
      <li>Choose a <strong>QR code</strong> strategy for the profile, such as "Manual + QR" (start in the app, stop only by scanning).</li>
      <li>Put the printout somewhere inconvenient: another room, the hallway, your car.</li>
    </ol>

    <h2>Option 3: use a barcode you already own</h2>
    <p>A cereal box, a book's ISBN or a loyalty card all work. Choose a QR strategy, start the profile, and scan the barcode. To lock it to that one barcode, add it as an <strong>approved unlock code</strong> in the profile's Physical Unlocks section, so other codes won't stop it.</p>

    <h2>Tips that make a paper key work</h2>
    <ul>
      <li><strong>Distance beats willpower.</strong> A key in another room works better than any countdown or breathing screen, because getting up breaks the reflex.</li>
      <li><strong>Give a copy to a friend</strong> for real accountability: they hold the only key, and you ask them for it.</li>
      <li><strong>Laminate it</strong>, or tape it inside a cupboard door, so it lasts.</li>
      <li><strong>Keep a spare somewhere safe.</strong> If you lose every key, an emergency unblock (if the profile allows it) is the only way out.</li>
      <li><strong>Remember: a photo of the code is a copy of the key.</strong> For a key that can't be copied, use a blank NFC sticker (about $0.30).</li>
    </ul>
"""

lockdown = """
    <h1>Make it hard to cheat</h1>
    <p>Every Screen Time blocker, including this one, can be got around by someone determined enough. These steps close the common gaps.</p>

    <h2>1. Ask a friend to set your Screen Time passcode</h2>
    <p>The most common way around any blocker is to turn off its Screen Time access in iOS Settings. On iOS 26.4 and later, iOS can require the <strong>Screen Time passcode</strong> before that access is removed. If a friend sets that passcode and doesn't tell you, you can't switch the blocker off on impulse.</p>
    <ol>
      <li>On your iPhone, open <strong>Settings → Screen Time</strong>.</li>
      <li>Tap <strong>Lock Screen Time Settings</strong> (or <em>Use Screen Time Passcode</em> on older versions).</li>
      <li>Hand your phone to a friend and ask them to type a passcode you don't know. They'll be asked for it twice.</li>
      <li>If iOS asks for an Apple Account for passcode recovery, let your friend decide whether to enter theirs or skip it.</li>
      <li>Ask your friend to keep the passcode somewhere safe. You'll need it to change Screen Time settings, add apps to "Always Allowed", or remove The Offline Key's access.</li>
    </ol>
    <p class="note">Only do this with someone you trust, and agree how you'll get the passcode back in a real emergency. Apple's own steps are in its Screen Time support pages.</p>

    <h2>2. Turn on the profile's protections</h2>
    <ul>
      <li><strong>Prevent App Deletion</strong>: The Offline Key can't be deleted during a session.</li>
      <li><strong>Approved unlock tags or codes</strong> (Physical Unlocks): only your key stops the session. Siri, Shortcuts, Control Center, links and "Reset Session" can't.</li>
      <li><strong>Require The Offline Key to Stop</strong>: Shortcuts and Control Center can't stop or pause the profile.</li>
      <li><strong>Hard Mode</strong>: no stopping at all for a set number of minutes.</li>
      <li><strong>Emergency unblock</strong>: turn it off for a profile if you don't want an escape hatch.</li>
    </ul>

    <h2>3. Block your escape routes</h2>
    <ul>
      <li>Add the <strong>App Store</strong> to the profile if you reinstall apps to get around blocks, or turn on <strong>Prevent App Installation</strong>.</li>
      <li>Add other browsers (Chrome, Firefox) as apps, and block the websites of the apps you're avoiding.</li>
      <li>Keep <strong>Set Automatically</strong> on in Settings → General → Date &amp; Time. The Offline Key detects some clock tricks, but not all.</li>
    </ul>

    <h2>What no blocker can stop</h2>
    <ul>
      <li>Another device: an iPad, a laptop or a friend's phone.</li>
      <li>Someone who knows the Screen Time passcode.</li>
      <li>Wiping or restoring the iPhone.</li>
    </ul>
    <p>The Offline Key adds friction: enough that the impulse passes. It doesn't promise to make bypassing impossible, and nothing honestly can.</p>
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
    ("keys-without-nfc.html", "Make a key without NFC · The Offline Key", keys, "Use a printed QR code or any barcode as your Offline Key."),
    ("lock-it-down.html", "Make it hard to cheat · The Offline Key", lockdown, "Screen Time passcode, app deletion and other ways to make blocks stick."),
    ("404.html", "The Offline Key", notfound, "The Offline Key"),
]:
    (out / name).write_text(page(title, body, desc))
    print("wrote", name)
