# check-logic: testing The Offline Key without Xcode

`scripts/check-logic.sh` compiles the app's core logic with the Command Line Tools (Swift 5.8, macOS 13.3 SDK) and runs ported unit tests in about 5 seconds. It exists because the owner's Mac has no Xcode yet. When Xcode is available, `make test` is the real check and this is a quick extra.

## What a pass means (and doesn't)
- **It does mean:** the listed app files compile with Swift 5.8 against the stand-ins, and the listed tests pass.
- **It doesn't mean:**
  - that the app builds in Xcode, which uses Swift 6 and different settings;
  - anything about Screen Time shields, NFC, widgets, Live Activities or the UI.
- **It can differ from the real frameworks.** The stand-ins in `stubs/` are small imitations. The known differences are listed at the top of each stub file. In particular, the SwiftData stand-in doesn't isolate contexts or track property edits.

## Labels used in the overnight report
- **COMPILED+TESTED:** the code is in a file listed below, and a check-logic test exercises it.
- **TYPECHECKED:** the code compiles here, but no test exercises it.
- **NOT COMPILED:** the file can't be built here (see the list below), so the change has only been read and reviewed.

## Coverage map (2026-12-21)
**Compiled (see `app-sources.txt`):**
- the data models: `BlockedProfiles`, `BlockedProfileSession` and their `+App` extensions;
- `Shared` (`SharedData`), `PhysicalUnblockItem`, `Schedule`, `SessionTimer`, `SoftUnblockGrant`;
- the session lifecycle files;
- the timer activities: break, pause, schedule, soft-unblock grant and strategy timer;
- the utilities: `SessionTimeCalculator`, the weekly and monthly aggregators, `BlockingWarning`, `SoftUnblockGrantStore`/`Scheduler`, `ProfileLockUtil`, `AppBlockerUtil`, `DeviceActivityCenterUtil`, `ActiveProfileSyncStore`, `DataExporter`, and the dashboard activity helpers;
- the strategy timer data, the intent error types, the widget profile info and the shared filter rules.

**Not compiled (iPhone-only or UI):**
- `StrategyManager`;
- all 13 strategy classes (SwiftUI, CodeScanner);
- every view and component, including `BlockedProfileDraft`;
- the App Intents (except their error types);
- the NFC scanner, `LiveActivityManager` and the widget timeline provider;
- the three extensions: DeviceActivity monitor, ShieldAction and ShieldConfiguration;
- the Mac app.

`app-shims.swift` stands in for `StrategyManager.getStrategyFromId` with each strategy's behaviour flags, copied from the real files. Keep it in sync when a strategy changes.

**Tests run (see `tests.txt`):**
- `SessionTimeCalculatorTests`, `WeeklySessionAggregatorTests`, `ScheduledSessionDeadlineTests`;
- `BlockedProfilesRegressionTests`, `BlockedProfileSessionRegressionTests`;
- `BlockingWarningTests`, `SoftUnblockTests`, `BreakHistoryExportTests`, `ProfileLockTests`.

**Tests not run:**
- These need `StrategyManager` or the strategies: `FoqosControlTests`, `PauseActiveSessionTests`, `BreakSessionTests`, `BlockedProfilesQueryTests` (also AppIntents), `ProfileInsightsUtilTests` (SwiftUI) and `BlockedProfileDraftTests`.
- These need widget, Live Activity or Observation code: `SessionTimerConsistencyTests`, `LiveActivityAppearanceTests`, `ModelObservationTests`, `ModelStoreCompatibilityTests` (real SwiftData stores).
- Individual skipped methods and the reasons are in `skip.txt`.

**Rule for new logic:** put decisions in plain Foundation code in a file that's in `app-sources.txt`, and keep the call sites in `StrategyManager`, views and extensions as thin as possible. Then the decision is COMPILED+TESTED and only the call site is NOT COMPILED.

**Target membership matters.** The app uses Xcode synchronized folders: a new file under `Foqos/` belongs to the app target only. The DeviceActivity monitor and the widget compile just the files listed in their `membershipExceptions` in `foqos.xcodeproj/project.pbxproj` (for example `Models/Shared.swift`, `Models/Timers/*`, `Utils/AppBlockerUtil.swift`). If an extension needs the new logic, put it in a file that extension already compiles instead of a new file, and never reference strategy classes from files the widget compiles. This harness can't tell you about target membership, because it builds everything as one module.
