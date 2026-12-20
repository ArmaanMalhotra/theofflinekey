import XCTest

@testable import foqos

final class BackgroundActionPolicyTests: XCTestCase {
  private let tag = PhysicalUnblockItem(
    name: "Desk", type: .nfc, codeValue: "https://theofflinekey.com/profile/abc")

  func testProfileWithoutStrictSettingsAllowsBackgroundActions() {
    XCTAssertNil(
      BackgroundActionPolicy.refusal(disableBackgroundStops: false, approvedItems: nil))
    XCTAssertNil(BackgroundActionPolicy.refusal(disableBackgroundStops: false, approvedItems: []))
  }

  func testApprovedUnlockItemsRefuseBackgroundActions() {
    XCTAssertEqual(
      BackgroundActionPolicy.refusal(disableBackgroundStops: false, approvedItems: [tag]),
      .approvedKeyRequired)
  }

  func testDisabledBackgroundStopsWinsOverApprovedItems() {
    XCTAssertEqual(
      BackgroundActionPolicy.refusal(disableBackgroundStops: true, approvedItems: [tag]),
      .backgroundStopsDisabled)
    XCTAssertEqual(
      BackgroundActionPolicy.refusal(disableBackgroundStops: true, approvedItems: nil),
      .backgroundStopsDisabled)
  }

  func testRefusalMessagesNameTheProfile() {
    XCTAssertEqual(
      BackgroundActionPolicy.stopMessage(for: .approvedKeyRequired, profileName: "Work"),
      "Work can only be stopped with one of its approved unlock tags or codes.")
    XCTAssertTrue(
      BackgroundActionPolicy.stopMessage(for: .backgroundStopsDisabled, profileName: "Work")
        .hasPrefix("Work "))
  }

  func testPauseErrorsExplainTheRefusal() {
    XCTAssertEqual(
      PauseActiveSessionError.approvedKeyRequired(profileName: "Work").errorDescription,
      "Work can only be paused with one of its approved unlock tags or codes.")
    XCTAssertEqual(
      PauseActiveSessionError.backgroundStopsDisabled(profileName: "Work").errorDescription,
      "Work can't be paused from Shortcuts, Siri or Control Center.")
  }
}
