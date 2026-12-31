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

  func testTimedShortcutStartIsRefusedForStrategiesWithTheirOwnSettings() {
    for id in [
      NFCSoftUnblockBlockingStrategy.id, QRSoftUnblockBlockingStrategy.id,
      NFCPauseTimerBlockingStrategy.id, QRPauseTimerBlockingStrategy.id,
    ] {
      XCTAssertNotNil(BackgroundActionPolicy.timedStartRefusal(strategyId: id, profileName: "W"))
    }
    for id in [NFCTimerBlockingStrategy.id, ManualBlockingStrategy.id, NFCBlockingStrategy.id] {
      XCTAssertNil(BackgroundActionPolicy.timedStartRefusal(strategyId: id, profileName: "W"))
    }
    XCTAssertNil(BackgroundActionPolicy.timedStartRefusal(strategyId: nil, profileName: "W"))
  }

  func testTimedShortcutStartKeepsTheHiddenStopButton() {
    let hidden = StrategyTimerData.toData(
      from: StrategyTimerData(durationInMinutes: 90, hideStopButton: true))
    let started = StrategyTimerData.forShortcutStart(durationInMinutes: 30, existing: hidden)
    XCTAssertEqual(started.durationInMinutes, 30)
    XCTAssertTrue(started.hideStopButton)
    XCTAssertFalse(
      StrategyTimerData.forShortcutStart(durationInMinutes: 30, existing: nil).hideStopButton)
    XCTAssertFalse(
      StrategyTimerData.forShortcutStart(durationInMinutes: 30, existing: Data("x".utf8))
        .hideStopButton)
  }
}
