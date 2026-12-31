import XCTest

@testable import foqos

/// Reset Session stops a session without a key once its countdown looks finished. Profiles with
/// approved unlock tags or codes must not offer it, or moving the clock forward would stop them
/// (BYPASS_AUDIT.md H3).
final class ResetSessionTests: XCTestCase {
  private let start = Date(timeIntervalSinceReferenceDate: 1_000)

  private func timerSession(approvedItems: [PhysicalUnblockItem]? = nil) -> BlockedProfileSession {
    let profile = BlockedProfiles(
      name: "Focus",
      blockingStrategyId: NFCTimerBlockingStrategy.id,
      strategyData: StrategyTimerData.toData(
        from: StrategyTimerData(durationInMinutes: 60, hideStopButton: false)))
    profile.physicalUnblockItems = approvedItems
    let session = BlockedProfileSession(tag: NFCTimerBlockingStrategy.id, blockedProfile: profile)
    session.startTime = start
    return session
  }

  func testFinishedTimerCanBeResetWhenNoKeyIsConfigured() {
    let session = timerSession()
    XCTAssertFalse(session.resetNeedsApprovedKey)
    XCTAssertFalse(session.canResetExpiredCountdown(at: start.addingTimeInterval(30 * 60)))
    XCTAssertTrue(session.canResetExpiredCountdown(at: start.addingTimeInterval(65 * 60)))
  }

  func testFinishedTimerCanNotBeResetWhenAnApprovedKeyIsConfigured() {
    let session = timerSession(approvedItems: [
      PhysicalUnblockItem(name: "Desk", type: .qrCode, codeValue: "desk")
    ])
    XCTAssertTrue(session.resetNeedsApprovedKey)
    XCTAssertFalse(session.canResetExpiredCountdown(at: start.addingTimeInterval(65 * 60)))
    XCTAssertFalse(session.canResetExpiredCountdown(at: start.addingTimeInterval(48 * 60 * 60)))
  }
}
