import XCTest

@testable import foqos

/// A scheduled profile must not be able to end a protected session that's already running
/// (BYPASS_AUDIT.md H4).
@MainActor
final class ScheduleTakeoverTests: ModelRegressionTestCase {
  private func scheduledProfile() -> BlockedProfiles {
    let profile = BlockedProfiles(name: "Escape")
    profile.schedule = BlockedProfileSchedule(
      days: Weekday.allCases, startHour: 12, startMinute: 0, endHour: 13, endMinute: 0,
      updatedAt: Date().addingTimeInterval(-60 * 60))
    return profile
  }

  private func startSession(for profile: BlockedProfiles) {
    SharedData.setSnapshot(
      BlockedProfiles.getSnapshot(for: profile), for: profile.id.uuidString)
    _ = SharedData.createSessionForSchedular(for: profile.id)
  }

  private func runSchedule(_ profile: BlockedProfiles) {
    let snapshot = BlockedProfiles.getSnapshot(for: profile)
    SharedData.setSnapshot(snapshot, for: profile.id.uuidString)
    ScheduleTimerActivity().start(for: snapshot)
  }

  func testScheduleDoesNotReplaceSessionThatNeedsAnApprovedTag() {
    let strict = BlockedProfiles(name: "Strict")
    strict.physicalUnblockItems = [PhysicalUnblockItem(name: "Desk", type: .nfc, codeValue: "x")]
    startSession(for: strict)

    runSchedule(scheduledProfile())

    XCTAssertEqual(SharedData.getActiveSharedSession()?.blockedProfileId, strict.id)
  }

  func testScheduleDoesNotReplaceSessionWithBackgroundStopsDisabled() {
    let strict = BlockedProfiles(name: "Strict")
    strict.disableBackgroundStops = true
    startSession(for: strict)

    runSchedule(scheduledProfile())

    XCTAssertEqual(SharedData.getActiveSharedSession()?.blockedProfileId, strict.id)
  }

  func testScheduleDoesNotReplaceHardModeSession() {
    let strict = BlockedProfiles(name: "Strict")
    strict.enableHardMode = true
    startSession(for: strict)

    runSchedule(scheduledProfile())

    XCTAssertEqual(SharedData.getActiveSharedSession()?.blockedProfileId, strict.id)
  }

  func testScheduleStillReplacesAnUnprotectedSession() {
    let relaxed = BlockedProfiles(name: "Relaxed")
    startSession(for: relaxed)
    let scheduled = scheduledProfile()

    runSchedule(scheduled)

    XCTAssertEqual(SharedData.getActiveSharedSession()?.blockedProfileId, scheduled.id)
  }

  func testSessionOfDeletedProfileCanBeReplaced() {
    XCTAssertTrue(ScheduleTimerActivity.scheduledStartMayReplace(existingProfile: nil))
  }
}
