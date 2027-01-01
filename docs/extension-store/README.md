# Chrome Web Store package

Everything needed to list the [website blocker](../../extension/) in the Chrome Web Store. **It hasn't been submitted.** Publishing needs a developer account, which costs a one-time registration fee.

**The package:** [offline-key-blocker.zip](https://armaanmalhotra.github.io/theofflinekey/offline-key-blocker.zip), built from `extension/` on every deploy. Each [release](https://github.com/ArmaanMalhotra/theofflinekey/releases) has the same file.

**Pictures:** [1](1-start.png), [2](2-choose-sites.png) and [3](3-reminder.png) are screenshots at 1280 × 800. The [small tile](tile-440x280.png) is 440 × 280. The store icon is `extension/icons/128.png`.

## Listing

**Name:** The Offline Key: website blocker

**Summary:** Blocks the websites on your profile while a session runs in The Offline Key.

**Category:** Workflow & Planning

**Language:** English

**Description:**

> Block distracting websites while you focus, and get them back when you're done.
>
> The Offline Key is a free focus timer that runs at https://armaanmalhotra.github.io/theofflinekey/. This extension adds website blocking to it. Start a session there, and the sites on your list are blocked in this browser until the timer ends.
>
> • Block a list of sites, or everything except the sites you allow
> • Plan a time, and blocking starts by itself, even with the timer's tab closed
> • Sites open again on breaks, and between rounds
> • Set daily limits: so many minutes or visits a day, then blocked until midnight
> • Need one after all? Say what for, and it opens for five minutes, up to three times a session
> • Lock a session with a real key, like a card in another room, and there are no exceptions
> • Blocking stops on time even if you close the timer's tab
>
> No account, no ads, no tracking. The extension makes no network requests and keeps no record of where you go. For websites with a daily limit it counts today's minutes and visits, on your computer.
>
> It covers this browser only. It can't block other browsers or apps on your computer.
>
> Open source under the MIT License. An independent fork of Foqos by Ali Waseem, not affiliated with it.

## Privacy form

**Single purpose:** Block distracting websites during a focus session started in The Offline Key.

| Permission | Justification |
|---|---|
| `declarativeNetRequest` | Blocks the websites on the user's list during a session, and those past a daily limit, without the extension seeing network traffic. |
| `storage` | Remembers the current session, planned times, website lists, daily limits and today's minutes and visits on this device, so blocking survives a browser restart. |
| `alarms` | Turns blocking on and off at planned times, when a session ends or a break starts, and at midnight for daily limits, even if the timer's tab is closed. |
| `scripting` | Connects to the timer's open tab after installing. On websites the user has allowed, covers a tab that's already open. |
| Host access to the timer's own page | Reads the current session and planned times, which the page keeps in its local storage. |
| Optional host access | Off until the user turns it on. Asked for only on the websites on the user's own lists, or the one website a daily limit is for. Shows a reminder page instead of the browser's error, covers tabs that were already open, and counts time on websites with a limit. All websites are asked for only if a profile blocks everything except a list. The user picks the websites, so they can't be named in advance. |

**Not asked for:** `tabs`, `history`, `webNavigation`, `webRequest`, `cookies` and `idle`. Everything works without them.

### What people see

Chrome writes these sentences, and the welcome page quotes the one that's coming. Checked with `chrome.management.getPermissionWarningsByManifest` in Chromium.

| When | Chrome says |
|---|---|
| Installing | "Read and change your data on armaanmalhotra.github.io" and "Block content on any page" |
| Allowing the eight starting websites | "Read and change your data on a number of websites" |
| Setting a daily limit | "Read and change your data on all youtube.com sites" |
| Allowing everything, for a profile that opens only a list | "Read and change all your data on all websites" |

**Remote code:** None.

**Data collected:** None. The session, website lists, today's minutes and visits for websites with a daily limit, and any reasons typed stay on the device.

**Privacy policy:** https://armaanmalhotra.github.io/theofflinekey/#/about

## Other browsers

- **Edge** accepts the same kind of package through its own add-ons site, with its own developer account.
- **Firefox** isn't supported. It runs background code differently and only keeps add-ons that Mozilla has signed, so it needs a separate build and a Mozilla account.
