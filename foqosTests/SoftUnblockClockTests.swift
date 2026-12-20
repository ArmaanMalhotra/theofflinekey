import ManagedSettings
import XCTest

@testable import foqos

/// Temporary access must not be stretched or refilled by moving the clock (BYPASS_AUDIT.md H5).
final class SoftUnblockClockTests: XCTestCase {
  private let profileId = UUID()
  private let sessionId = UUID().uuidString
  private let now = Date()

  override func setUp() {
    super.setUp()
    SoftUnblockGrantStore.clearAll()
  }

  override func tearDown() {
    SoftUnblockGrantStore.clearAll()
    super.tearDown()
  }

  private func token() throws -> ApplicationToken {
    try JSONDecoder().decode(
      ApplicationToken.self, from: Data(#"{"data":"AAECAwQFBgcICQ=="}"#.utf8))
  }

  private func grant(createdAt: Date, minutes: Double = 15) throws -> SoftUnblockGrant {
    SoftUnblockGrant(
      id: UUID(), sessionId: sessionId, profileId: profileId,
      resource: .application(try token()),
      createdAt: createdAt, expiresAt: createdAt.addingTimeInterval(minutes * 60))
  }

  func testGrantMadeWithTheClockAheadExpiresOnceTheClockIsSetBack() throws {
    let tenHoursAhead = now.addingTimeInterval(10 * 60 * 60)
    let stretched = try grant(createdAt: tenHoursAhead)

    XCTAssertFalse(stretched.isExpired(at: tenHoursAhead.addingTimeInterval(60)))
    XCTAssertTrue(stretched.isExpired(at: now))
  }

  func testSmallClockCorrectionDoesNotExpireAGrant() throws {
    let normal = try grant(createdAt: now)
    XCTAssertFalse(normal.isExpired(at: now.addingTimeInterval(-30)))
    XCTAssertFalse(normal.isExpired(at: now.addingTimeInterval(14 * 60)))
    XCTAssertTrue(normal.isExpired(at: now.addingTimeInterval(15 * 60)))
  }

  func testAllowanceRefilledWithTheClockAheadCanNotBeUsedAfterSettingItBack() throws {
    SoftUnblockGrantStore.beginSession(
      sessionId: sessionId, profileId: profileId, maximumUnblockCount: 1,
      allowanceResetIntervalInHours: 1, startedAt: now)
    XCTAssertTrue(SoftUnblockGrantStore.issue(try grant(createdAt: now)))
    XCTAssertFalse(SoftUnblockGrantStore.issue(try grant(createdAt: now.addingTimeInterval(60))))

    // Clock moved two hours ahead: the allowance window resets, as designed.
    let ahead = now.addingTimeInterval(2 * 60 * 60)
    XCTAssertEqual(SoftUnblockGrantStore.currentSession(at: ahead)?.remainingUnblockCount, 1)

    // Clock set back to the real time: the refilled unblock must not be usable.
    XCTAssertFalse(SoftUnblockGrantStore.issue(try grant(createdAt: now.addingTimeInterval(120))))
  }
}
