import { blockerVersion } from "../platform/device";
import { Icon } from "./icons";

const repo = "https://github.com/ArmaanMalhotra/theofflinekey";

export function About() {
  return (
    <main class="prose">
      <h1>What it can and can't do</h1>
      <h2>It can't block your other apps</h2>
      <p>No website can. Your phone only lets installed apps with special permission do that. If you open Instagram during a session, this page can't stop you.</p>
      <h2>What it does instead</h2>
      <ul>
        <li>Keeps a full-screen timer in front of you, with the screen kept on where your browser allows it.</li>
        <li>On phones, notices when you leave the page and asks what happened. It can't tell a locked screen from another app, which is why it asks.</li>
        <li>Makes stopping slower: a wait, or a real key in another room.</li>
        <li>On a computer, the free <a href="#/blocker">browser extension</a> does block websites while a session runs.</li>
      </ul>
      <h2>Ways around it</h2>
      <p>You can close the page, clear your browser data, change the clock or photograph your key. It's a promise with some friction, not a prison.</p>
      <h2>Want real app blocking on iPhone?</h2>
      <p>This project includes an iPhone app that uses Apple's Screen Time, but it isn't released. <a href="https://github.com/foqos-community/foqos">Foqos</a>, the project it's built on, is on the App Store.</p>
      <h2>Privacy</h2>
      <p>No account, no tracking and no ads. Your sessions, keys and settings are stored in this browser only. Your key's code is stored scrambled (as a one-way hash), and it's never sent to a server, even when you open it as a link. GitHub hosts the page and can see that it was loaded, like any web host.</p>
      <h2>Credits</h2>
      <p>The Offline Key is free and open source under the MIT License. It's an independent fork of <a href="https://github.com/foqos-community/foqos">Foqos</a> by Ali Waseem, and isn't affiliated with it. The web app is new code. It uses <a href="https://preactjs.com">Preact</a>, <a href="https://github.com/cozmo/jsQR">jsQR</a> and <a href="https://github.com/kazuhikoarase/qrcode-generator">qrcode-generator</a>.</p>
      <p><a href={repo}>Source code</a> · <a href={`${repo}/issues`}>Report a problem</a> · <a href="licenses.txt">Licenses</a></p>
    </main>
  );
}

export function Blocker() {
  return (
    <main class="prose">
      <h1>Block websites on your computer</h1>
      {blockerVersion.value
        ? <p class="notice good"><Icon name="check" size={20} /> Connected. Start a session and its websites are blocked in this browser until it ends.</p>
        : <p>A small browser extension blocks the sites on your profile's list while a session runs, and unblocks them on breaks and when it ends.</p>}
      <a class="button" href="offline-key-blocker.zip" download>Download the extension</a>
      <p class="muted">Works in Chrome, Edge, Brave and other Chromium browsers on a computer. Not on phones. It isn't in the Chrome Web Store yet, so you add it by hand:</p>
      <ol class="steps">
        <li>Unzip the download. Keep the folder: the browser loads the extension from it.</li>
        <li>Open <code>chrome://extensions</code> (or <code>edge://extensions</code>) and turn on <strong>Developer mode</strong>.</li>
        <li>Choose <strong>Load unpacked</strong> and pick the unzipped folder.</li>
        <li>Come back here and reload this page.</li>
      </ol>
      <h2>What it can see</h2>
      <p>It reads your current session from this page and nothing else. It has no server and never records which sites you visit. If you allow access to websites, it can also show a reminder page and cover tabs that are already open.</p>
      <h2>What it can't do</h2>
      <p>It covers this browser only. Another browser, a private window (unless you allow it there) or removing the extension gets around it.</p>
    </main>
  );
}
