import { useState } from "preact/hooks";
import { blockerBehind, blockerOutdated, blockerVersion, version } from "../platform/device";
import { copy } from "../clipboard";
import { isTouch } from "../store";
import { Icon } from "./icons";
import { t } from "../core/words";
import { tx } from "./tx";

const repo = "https://github.com/ArmaanMalhotra/theofflinekey";

export function About() {
  return (
    <main class="prose">
      <h1>{t`What it can and can't do`}</h1>
      <h2>{t`It can't block your other apps`}</h2>
      <p>{t`No website can. Your phone only lets installed apps with special permission do that. If you open Instagram during a session, this page can't stop you.`}</p>
      <h2>{t`What it does instead`}</h2>
      <ul>
        <li>{t`Keeps a full-screen timer in front of you, with the screen kept on where your browser allows it.`}</li>
        <li>{t`On phones, notices when you leave the page and asks what happened. It can't tell a locked screen from another app, which is why it asks.`}</li>
        <li>{t`Makes stopping slower: a wait, or a real key in another room.`}</li>
        <li>{tx`On a computer, the free ${<a href="#/blocker">browser extension</a>} does block websites while a session runs.`}</li>
      </ul>
      <h2>{t`Ways around it`}</h2>
      <p>{t`You can close the page, clear your browser data, change the clock or photograph your key. It's a promise with some friction, not a prison.`}</p>
      <h2>{t`Want real app blocking on iPhone?`}</h2>
      <p>{tx`This project includes an iPhone app that uses Apple's Screen Time, but it isn't released. ${<a href="https://github.com/foqos-community/foqos">Foqos</a>}, the project it's built on, is on the App Store.`}</p>
      <h2>{t`Privacy`}</h2>
      <p>{t`No account, no tracking and no ads. Your sessions, keys and settings are stored in this browser only. Your key's code is stored scrambled (as a one-way hash), and it's never sent to a server, even when you open it as a link. GitHub hosts the page and can see that it was loaded, like any web host. If you choose Google Calendar for a reminder, that opens Google with the profile's name and time. If you share a profile or an invitation, everything in it is inside the link you send, and it goes only where you send it.`}</p>
      <h2>{t`Credits`}</h2>
      <p>{tx`The Offline Key is free and open source under the MIT License. It's an independent fork of ${<a href="https://github.com/foqos-community/foqos">Foqos</a>} by Ali Waseem, and isn't affiliated with it. The web app is new code. It uses ${<a href="https://preactjs.com">Preact</a>}, ${<a href="https://github.com/cozmo/jsQR">jsQR</a>} and ${<a href="https://github.com/kazuhikoarase/qrcode-generator">qrcode-generator</a>}.`}</p>
      <p><a href={`${repo}/releases`}>{t`Version ${version}`}</a> · <a href={repo}>{t`Source code`}</a> · <a href={`${repo}/issues`}>{t`Report a problem`}</a> · <a href="licenses.txt">{t`Licenses`}</a></p>
    </main>
  );
}

/** The page where extensions are managed. Browsers don't let a web page link to it. */
const extensionsPage = /\bEdg\//.test(navigator.userAgent) ? "edge://extensions" : "chrome://extensions";

export function Blocker() {
  const connected = blockerVersion.value !== null && !blockerOutdated.value;
  const [copied, setCopied] = useState(false);
  return (
    <main class="prose">
      <h1>{t`Block websites on your computer`}</h1>
      {connected
        ? <p class="notice good"><Icon name="check" size={20} />{" "}{t`Connected. Start a session and it takes effect in this browser until it ends.`}</p>
        : blockerOutdated.value
          ? <p class="notice">{t`You have an old version. Download the new one, replace the files in your folder with it, then press the reload arrow on the extension's card.`}</p>
          : <p>{t`A free browser extension blocks the sites on your profile's list during a session, or everything except the ones you allow. For Chrome, Edge, Brave and similar browsers. Not for phones, Safari or Firefox.`}</p>}
      {connected && blockerBehind.value && (
        <>
          <p>{t`Version ${version} is out, and you have ${blockerVersion.value!}. To update, download it, replace the files in your folder with it, then press the reload arrow on the extension's card.`}</p>
          <a class="button quiet" href="offline-key-blocker.zip" download>{t`Download`}</a>
        </>
      )}
      {!connected && !isTouch() && (
        <ol class="steps">
          <li>{tx`${<strong>Download it</strong>}, then double-click the file to unzip it. You get a folder called offline-key-blocker. Keep it: the browser uses it from there.`}
            <a class="button" href="offline-key-blocker.zip" download>{t`Download`}</a></li>
          <li>{tx`${<strong>Open the extensions page.</strong>} Paste ${[<code>{extensionsPage}</code>]} into a new tab. Turn on ${<strong>Developer mode</strong>}, at the top right in Chrome.`}
            <button class="button quiet" onClick={() => void copy(extensionsPage).then(setCopied)}>{copied ? t`Copied` : t`Copy the address`}</button></li>
          <li>{tx`${<strong>Choose Load unpacked</strong>} and pick the folder. A welcome page opens, and this one says “Connected”.`}</li>
        </ol>
      )}
      {!connected && isTouch() && <p class="notice">{t`Open this page on your computer to add it.`}</p>}
      {!connected && <p class="muted">{t`It isn't in the Chrome Web Store yet, which is why you add it by hand.`}</p>}
      <h2>{t`At a planned time`}</h2>
      <p>{t`Under More on the Focus page, choose Plan a time and turn on “Start by itself”. The websites are blocked at that time while this browser is running, even with this page closed. Open this page during the session to count it in Insights, or to end it early.`}</p>
      <h2>{t`Daily limits`}</h2>
      <p>{t`Press the key in your browser's toolbar and choose Daily limits. Set how many minutes or times a day you want a website, and after that it's blocked until midnight, with or without a session.`}</p>
      <h2>{t`When you need a site after all`}</h2>
      <p>{t`Say what for, and the extension opens it for five minutes, up to three times a session. A session locked with a key doesn't offer this.`}</p>
      <h2>{t`What it can see`}</h2>
      <p>{t`It reads your current session and planned times from this page. It has no server and keeps no record of where you go. For websites with a daily limit, it counts today's minutes and visits, in this browser only. What you type when opening a site stays on this computer until your next session. If you allow it access to websites, it can also show a reminder page and cover tabs that are already open.`}</p>
      <h2>{t`What it can't do`}</h2>
      <p>{t`It covers this browser only. Another browser, a private window (unless you allow it there) or removing the extension gets around it.`}</p>
    </main>
  );
}
