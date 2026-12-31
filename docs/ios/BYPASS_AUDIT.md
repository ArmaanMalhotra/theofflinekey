# Bypass audit: ways to stop or weaken a block

This is a read-through of every code path that can stop, pause, shorten or weaken an active session, done on 2026-12-21. Line numbers refer to the code before the December 2026 fixes.

**Status key**
- **FIXED**: the logic is changed and a test covers it.
- **OPEN**: not fixed; the reason is given.
- **PHONE**: needs a real iPhone to confirm.

"Strict profile" below means a profile with any of these: approved unlock tags or codes ("Strict Unlocks"), "disable background stops", Hard Mode, or a profile password.

The fork had already fixed one hole before this audit: a `https://theofflinekey.com/profile/<id>` link could stop a profile that required a specific tag (`StrategyManager.toggleSessionFromDeeplink`, rule in `BlockedProfiles.allowsDeepLinkStop`).

## High

### H1. The Shortcuts/Siri stop actions and the Control Center control ignore approved unlock items. Status: **FIXED** (rule tested; the call site compiles but needs a phone to confirm)
- **Path:**
  - `StrategyManager.stopSessionFromBackground` (StrategyManager.swift ~414-467) checks only three things: that the profile matches, `disableBackgroundStops`, and Hard Mode.
  - It's called from `StopProfileIntent`, from `StopActiveSessionIntent` (an App Shortcut phrase), and from `ProfileControlIntent` via `setProfileActiveFromControl` (the Control Center toggle).
- **Exploit:**
  1. Set up an NFC + Manual profile with one approved tag, and leave "disable background stops" off (the default).
  2. During a session, say "Stop my session in The Offline Key", or tap the Control Center control.
  3. The session ends without the tag.
- **Fix:** if a profile has approved unlock items, background stops are refused. The tag must be scanned in the app.
- **Phone check:**
  1. Make a profile with one approved tag and start it.
  2. Run the "Stop" shortcut. Expected: it fails with "…can only be stopped with one of its approved unlock tags or codes".
  3. Try the Control Center control. Expected: the same refusal.

### H2. The "Pause Session" shortcut gives unlimited pauses with no tag. Status: **FIXED** (rule tested; the call site compiles but needs a phone to confirm)
- **Path:**
  - `StrategyManager.pauseActiveSessionFromBackground` (~375-412) checks only three things: that the strategy has a pause mode, that the session isn't already paused, and that no break is running.
  - It ignores `disableBackgroundStops` and approved items.
  - A pause lifts every shield.
- **Exploit:** create a Personal Automation: "When Instagram is opened → Pause Offline Key session". The profile is then never enforced.
- **Fix:** background pauses are refused when "disable background stops" is on or the profile has approved unlock items. Shortcut pauses on non-strict profiles still work, as upstream intended (`PauseActiveSessionTests.testShortcutStartedNFCPauseStrategySchedulesPause`).
- **Phone check:** on a strict Pause-Timer profile, run the Pause shortcut. Expected: an error, and the shields stay up.

### H3. "Reset Session" ends timer or scheduled sessions after a clock or time-zone change. Status: **PARTIAL**. Profiles with approved keys no longer get Reset Session (tested). Profiles without keys can still use it, but they can be stopped keylessly anyway. Time-zone behaviour also matches Screen Time itself: **PHONE**.
- **Path:**
  - `StrategyManager.resetExpiredCountdown` (~124-158) ends every unfinished session and removes all restrictions once two conditions hold:
    - `SessionTimeCalculator.isCountdownExpired`, which compares against wall-clock `Date()`;
    - `canResetExpiredCountdown`.
- **Exploits:**
  - (a) Start a 4-hour NFC + Timer session. Set the clock 4 h 2 min ahead and tap Reset Session.
  - (b) A 22:00–06:00 schedule is recomputed in the *current* time zone (`Schedule.endDate(forSessionStartingAt:calendar: .current)`). Switching time zones makes the end fall before the start, so the session counts as expired immediately. This even beats Hard Mode.
  - (c) If a break or pause runs late, Reset ends the whole session, not just the break.
- **Fix ideas:**
  1. When the overdue item is a break or pause, end only the break or pause.
  2. Allow a full reset only when the Screen Time extension has already ended the shared session.
  3. Store an absolute scheduled end date when the session starts.
- **Phone check:** start a 10-minute NFC + Timer session, set the clock 15 minutes ahead, then open the app. Expected after the fix: no Reset button while the extension still considers the session active.

### H4. Another profile's schedule silently ends the current strict session. Status: **FIXED** (tested end to end through SharedData)
- **Path:** `ScheduleTimerActivity.start` (~59-71). When a *different* profile's session is active, it calls `SharedData.endActiveSharedSession()` and starts its own session. No Hard Mode, approved-item or emergency check runs.
- **Exploit:**
  1. Ahead of time, make an "Escape" profile with the Manual strategy, blocking one harmless app, scheduled for 12:00.
  2. Start the strict profile.
  3. At 12:00 Escape replaces it, and Escape can be stopped with one tap.
- **Fix:** a scheduled start no longer replaces a session from a different profile. It is skipped and logged. *This changes upstream behaviour* (schedules no longer take over), so it's listed in the decisions.
- **Phone check:** start profile A by hand. Give profile B a schedule starting 2 minutes later. Expected: A stays active and B does not start.

### H5. Temporary access (soft unblock) counts and durations trust the wall clock. Status: **PARTIAL**. Clock rewinds are caught (tested). Forward jumps alone can't be detected offline.
- **Path:**
  - The grant expiry is `now + duration` (ShieldActionExtension ~63-71).
  - The end callback re-blocks only if `grant.isExpired(at: Date()+1)` (SoftUnblockGrantTimerActivity ~43).
  - The allowance resets once `date >= nextAllowanceResetAt` (SoftUnblockGrant ~49-66).
- **Exploits:**
  - Set the clock ahead, tap "open" on the shield, then set the clock back. The grant lasts hours.
  - Jump the clock past the reset time to get the full allowance back.
- **Fix (partial):**
  - A grant whose `createdAt` is in the future counts as expired.
  - The allowance doesn't reset if the clock has gone backwards past the window start.
  - Forward jumps can't be detected without trusted time, which would need the network. That rules it out: the app makes no network requests.
- **Phone check:** needs a device.

## Medium

### M1. Hard Mode can be beaten with the clock. Status: OPEN (partial mitigation only)
- **Exploits:**
  - Set the clock forward past the unlock time and the Stop button appears.
  - Or set the clock back a day *before* starting, so `startTime` is in the past and Hard Mode never applies.
- **Mitigation idea:** keep a stored "latest date seen" and use `max(startTime, latestSeen)`. Forward jumps can't be fully stopped offline.

### M2. Emergency unblock limits. Status: **PARTIAL**. The profile setting is now enforced (compiles, needs a phone to confirm). Forward clock jumps refilling the allowance stay OPEN. Rewinds don't refill anything.
- **Path:**
  - The count refills to 3 once `Date() - lastReset >= interval` (StrategyManager ~508-526). One forward clock jump gives 3 more.
  - The counter lives in standard UserDefaults, so reinstalling resets it. That only works when app deletion isn't blocked.
  - `emergencyUnblock` never checks `profile.enableEmergencyUnblock`; only the UI hides the button.
- **Fix:**
  - Refuse an emergency unblock when the profile has it turned off.
  - Don't refill if the clock went backwards past the last reset.

### M3. Approved items are only checked per type, and force-started sessions accept any tag. Status: **OPEN**. A strict cross-type rule would lock people out: an NFC strategy can only scan NFC. The fix belongs in the profile editor (UI, needs a device).
- **Paths:**
  - NFC strategies check only `.nfc` approved items, and QR strategies only `.qrCode` items. A profile whose only approved item is a QR code can be stopped with *any* NFC sticker.
  - NFCBlockingStrategy:64 and QRCodeBlockingStrategy:75 fall back to `!session.forceStarted && session.tag != tag`. A session started by Shortcut, widget, deep link or schedule is force-started, so any tag or barcode stops it.
- **Fix:** one shared rule used by every strategy: if any approved items exist, the scanned code must match one of them, of either type.

### M4. What's still open on the deep-link path. Status: **DOCUMENTED**. Any static key can be copied: a photo of a QR code, or the URL on an NFC tag. The help pages recommend blank NFC tags for the strongest key, because the app then stores the tag's hardware ID, which can't be typed into a link.
- (a) A profile with no approved items can be stopped by any link to its URL, which beats the NFC strategy's "scan the original tag" rule. Only `disableBackgroundStops` and Hard Mode block this.
- (b) An approved NFC tag written by the app contains the profile URL. Debug Mode shows and copies the profile ID even during a session, so the user can type the URL into Notes and tap it.
- **Fix ideas:**
  - Hide IDs in Debug Mode during a session.
  - Make deep-link stops follow the strategy's rules.

### M5. Timers, breaks and pauses that cross midnight end at 23:59:59. Status: **FIXED** (tested). **PHONE** to confirm Screen Time accepts full-date intervals for these, as it already does for temporary access.
- **Path:** `DeviceActivityCenterUtil.getTimeIntervalStartAndEnd` clamps the end to the end of today and uses only hour/minute/second components.
- **Effect:** an 8-hour timer started at 20:00 ends at midnight.
- **Fix:** include the full date components, as `SoftUnblockGrantScheduler` already does.

### M6. A clock change can refund the multiple-break allowance. Status: **FIXED** (tested, in the app and the extension)
- **Path:** `activeBreakElapsedTime = max(0, date - breakStart)`.
- **Exploit:** set the clock back during a break, then end the break. Nothing is used up.
- **Fix:** if the clock is earlier than the break start, charge the full remaining allowance.

### M7. Stale "is a session active?" checks. Status: **PARTIAL**. "Fix Stuck Blocking" re-checks (compiles, needs a phone to confirm). The profile editor is still OPEN.
- **Path:**
  - The profile editor and "Fix Stuck Blocking" read `strategyManager.activeSession`, which only refreshes on appear and on return to the foreground.
  - A schedule that starts while the screen is open isn't seen.
- **Exploit:** open Settings shortly before a schedule starts, then tap "Fix Stuck Blocking" and the shields clear.

## Low
- **L1. FIXED (tested):** a timed start is refused for temporary-access and pause profiles, and keeps "hide stop button". Previously: a Shortcut start with a duration overwrites `strategyData` with timer data on any strategy. Temporary Access or Pause settings then fall back to looser defaults, and the profile password isn't checked.
- **L2. FIXED for schedules (tested):** a hand-started session on a protected profile outlives the schedule end. Previously: schedule and timer end callbacks end *any* session of the same profile, including a strict one started by hand.
- **L3.** Timer sessions rely on the Screen Time callback to apply shields. If `startMonitoring` fails, nothing is blocked and the error is only printed.
- **L4.** `hideStopButton` is enforced only in the UI.
- **L5. FIXED (tested):** duplicating a profile used to drop `disableBackgroundStops`.
- **L6.** Platform limits:
  - Deleting the app removes shields unless "Prevent App Deletion" is on.
  - Revoking Screen Time access in Settings ends enforcement. iOS 26.4+ asks for the Screen Time passcode to revoke it.
- **L7.** Mac sync isn't tamper-resistant. The Mac app is dormant in this fork.

## Checked and correctly guarded
- Deep-link stop:
  - Hard Mode, `disableBackgroundStops`, and approved items (the fork's fix).
- In-app stop:
  - Hard Mode.
  - Approved items are checked, though only per type (see M3).
- Breaks:
  - stale session IDs are rejected;
  - the break allowance is enforced;
  - the auto-resume is scheduled before shields lift;
  - the break rolls back if saving fails.
- Live Activity:
  - no interactive buttons;
  - its widget URL has no path, so it's ignored.
- Shield action:
  - only the primary button does anything;
  - it requires an active soft-unblock session;
  - the count is enforced atomically, with a rollback if scheduling fails.
- Profile password:
  - checked on update, delete, clone, setting the credential, and saving a draft;
  - the comparison is constant-time.
- Editing during a session:
  - fields are disabled, saving is hidden, and the lock is checked again (subject to M7).
- Emergency:
  - three-tap break glass;
  - a confirmation before the last unblock.
