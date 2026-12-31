# Session reliability notes

Plain-English summary: the app already has safety nets for most ways a session can go wrong. The December 2026 fixes covered the clock and midnight problems. What's left is mostly iOS behaviour that only a phone test can show.

## Safety nets that already exist (upstream Foqos, kept)
| Problem | What the app does | Where |
|---|---|---|
| Screen Time access was switched off in iOS Settings | Home shows a "Screen Time access needed" alert every time the app opens | `AlertsManager.refreshAlerts`, `HomeView.onAppearApp` |
| iOS stopped monitoring a schedule | Home shows "Schedule needs repair" with a Fix Schedule button | `BlockedProfiles.scheduleIsOutOfSync`, `AlertsManager` |
| A deleted profile left a schedule running | Removed every time the app opens | `StrategyManager.cleanUpGhostSchedules` |
| A session ended in the Screen Time extension while the app was closed | The extension queues the ended session in the App Group; the app replays it into its history before every lookup | `SharedData.endActiveSharedSession`, `StrategyManager.syncScheduleSessions` |
| Shields stayed up with no session | Settings → Fix Stuck Blocking (now: refuses if a session is actually active, M7) | `StrategyManager.resetBlockingState` |
| A timer finished but the session didn't end | Session screen → Reset Session (now: not offered on profiles with approved keys, H3) | `BlockedProfileSession.canResetExpiredCountdown` |

## Fixed (see BYPASS_AUDIT.md)
- Timers, breaks and pauses that cross midnight (M5).
- Clock rewinds during breaks (M6) and for soft-unblock grants (H5).
- A schedule replacing or ending a protected session it didn't start (H4, L2).
- New: an "I'm stuck" section on the help page (`support.html#stuck`), linked from the Emergency screen.

## Risks still open (not changed)
1. **Small race on the ended-session queue.** The app and the extension both read, change and write the same list in shared UserDefaults (`completedScheduleSessions`). If the extension appends an ended session in the moment between the app reading the list and clearing it, that one entry is lost. Effect: the app shows a session as active after the extension already removed the shields. The user can still stop it normally. A fix needs a lock or per-entry keys across processes; that should be built and tested on a device, so I didn't attempt it.
2. **`StrategyTimerActivity.start` turns shields on even when no session is recorded.** It only skips when a *different* profile's session is active. In normal use the session is written before monitoring starts, so this is harmless. If iOS ever delivered a late start after the user stopped the session, shields would come back with no session, and Fix Stuck Blocking clears them. Worth watching in phone tests.
3. **iOS can skip background schedules**, especially with other blockers installed (Apple's behaviour). The help page says so, and the "Schedule needs repair" alert catches the most common case.
4. **Moving the clock forward refills emergency unblocks** (part of M2). There's no trusted clock offline, so this stays documented, not fixed.

## Phone tests that cover this
`PHONE_TEST_CHECKLIST.md` B6–B12 (reset, stuck blocking, clock and midnight), D2 (I'm stuck link) and C3 (time zones).
