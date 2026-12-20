# Phone test checklist

Screen Time shields, NFC, widgets and Live Activities only work on a real iPhone, so none of this has been tested yet. Work through it once the app is installed (LAUNCH_GUIDE.md step 14). Tick each box. If something fails, tell Claude which number failed and what you saw.

You'll need:
- 2 NFC stickers (NTAG213/215);
- a printed QR code, or one shown on another screen;
- about 2 hours, plus two checks that run overnight (marked 🌙).

## A. Basics (from upstream Foqos)
- [ ] **A1.** The app opens, the intro screens show "The Offline Key", and Screen Time access can be granted.
- [ ] **A2.** Create a profile with the **NFC** strategy that blocks Instagram (or any app).
  - Write tag 1 from the app.
  - Tap tag 1: the app is blocked, and the shield shows the key icon.
  - Tap tag 1 again: the block lifts.
- [ ] **A3.** Repeat A2 with a **QR Code** profile using the printed code.
- [ ] **A4.** **Timer** profile (NFC + Timer, 15 min): it starts and ends by itself after 15 minutes.
- [ ] **A5.** **Schedule:**
  1. Set a profile to start 20 minutes from now and end 15 minutes after that.
  2. Leave it alone; schedules ignore changes made less than 15 minutes before they start.
  3. It should start and stop on time.
- [ ] **A6.** **Breaks:** turn breaks on (5 min). Take a break: the shields lift and come back after 5 minutes.
- [ ] **A7.** **Widget and Live Activity:** add the widget; start a session; the Live Activity shows on the Lock Screen and Dynamic Island.
- [ ] **A8.** **Siri / Shortcuts:**
  1. In the Shortcuts app, run "Start" for a profile with no approved tags: it starts.
  2. Run "Stop": it stops.
- [ ] **A9.** **Safari:** add a domain to a profile and start it. The site is blocked in Safari.
- [ ] **A10.** **Emergency unblock:** "Emergency" on the active session ends it, and the counter drops by one.
- [ ] **A11.** **Settings → About** shows the new About screen. Settings → Privacy Policy opens the website.

## B. Anti-bypass fixes from the overnight run
For B1–B7, give the profile **approved unlock tags**: edit profile → **Physical Unlocks** section (called "Strict Unlocks" in the strategy descriptions) → add tag 1.

- [ ] **B1. Shortcuts can't stop it (H1).**
  - Start the profile. Run the "Stop" shortcut, say "Stop my session in The Offline Key" to Siri, and try the Control Center control.
  - Expected: each one refuses with "…can only be stopped with one of its approved unlock tags or codes", and the shields stay up.
- [ ] **B2. Shortcuts can't pause it (H2).**
  - Use a Pause strategy profile (NFC + Pause) with an approved tag. Run the "Pause" shortcut.
  - Expected: an error, and the shields stay up.
  - Then remove the approved tag and run it again. Expected: it pauses, which is the upstream behaviour for unprotected profiles.
- [ ] **B3. A link can't stop it (fork fix).**
  - Copy the profile's link (`https://theofflinekey.com/profile/…`, shown in Debug Mode), paste it into Notes and tap it.
  - Expected: refused.
  - Tapping the real tag still works.
- [ ] **B4. Another schedule can't replace it (H4).**
  1. Make a second profile "Escape" (Manual strategy) and schedule it to start 20 minutes from now.
  2. Wait at least 15 minutes after saving it.
  3. Start the protected profile by tapping tag 1.
  4. When Escape's start time arrives, the protected profile should still be active.
- [ ] **B5. A schedule's end can't stop a hand-started session (L2).**
  - Give the protected profile itself a schedule ending in 20 minutes.
  - Start it by hand with tag 1 *before* the schedule starts.
  - At the schedule's end it should stay active.
- [ ] **B6. No Reset Session (H3).**
  1. Start an NFC + Timer (15 min) session on the protected profile.
  2. In iPhone Settings → General → Date & Time, turn off "Set Automatically" and move the clock 20 minutes ahead.
  3. Open the app. Expected: no "Reset Session" button, only the normal Stop, which needs the tag.
  4. Put the clock back to automatic.
- [ ] **B7. Fix Stuck Blocking refuses during a session (M7).**
  1. Open Settings in the app and leave it open while a schedule starts (as in A5).
  2. Then tap "Fix Stuck Blocking" if it's still showing.
  3. Expected: it refuses ("A session is active…") and the shields stay up.
- [ ] **B8. Break refund (M6).**
  1. Use a profile with multiple breaks allowed (5 min).
  2. Start a break.
  3. Move the clock back an hour, then end the break.
  4. Expected: no break time left.
  5. Put the clock back to automatic.
- [ ] **B9. Temporary access and the clock (H5).**
  1. Use a Temporary Access profile.
  2. Move the clock 10 hours ahead and tap the open button on a shield.
  3. Put the clock back to automatic and open the app.
  4. Expected: the app is shielded again straight away (or within a minute).
- [ ] **B10. Timed shortcut start (L1).**
  - Run "Start Temporary Access profile for 30 minutes" from Shortcuts.
  - Expected: refused with "has its own timing settings…".
  - On a Timer profile with "hide stop button" on, a timed start keeps the stop button hidden.
- [ ] **B11. 🌙 Midnight timer (M5).**
  - Start an 8-hour NFC + Timer session after 20:00.
  - Expected: still active after midnight, and it ends 8 hours after starting, not at 23:59:59.
- [ ] **B12. 🌙 Break or pause just after midnight (M5).** Take a 5-minute break between 00:00 and 00:10. Expected: it starts and ends normally.
- [ ] **B13. Emergency setting (M2).** On a profile with emergency unblocks turned off, there's no Emergency button.

## D. New features from the overnight run
- [ ] **D1. Printed key sheet.**
  1. Make a "Manual + QR" profile. In Physical Unlocks → QR/Barcode, tap **Set** and choose **Print a New Key**.
  2. Expected: "Printed key 1" appears in the list, and a sheet opens with **Print or Share Key Sheet**.
  3. Share it to Files or print it. Expected: one page with four identical QR cards that show the profile name.
  4. Save the profile, start it, and scan a card from paper. Expected: the session stops.
  5. Start again and scan a different QR code or barcode. Expected: refused.
  6. Also try with an empty profile name. Expected: the sheet says "This profile".
- [ ] **D2. "I'm stuck" link.** During a session, open Emergency. Expected: a "Lost your key? See other ways out" link that opens the help page at the "I'm stuck" section. It also shows when no emergency unblocks are left.

## C. Things nobody can promise (platform behaviour)
These depend on iOS itself. Note what you see.
- [ ] **C1.** Turn on "Prevent App Deletion" in a profile and start it. Try to delete The Offline Key from the Home Screen. Expected: iOS won't allow it.
- [ ] **C2.** Settings → Screen Time → turn off Screen Time access for The Offline Key during a session. Does the block end? From iOS 26.4, if a Screen Time passcode is set, iOS asks for it. This is why the help pages suggest a friend sets that passcode.
- [ ] **C3.** Change the time zone during a scheduled session. Does Screen Time end it early or late?
