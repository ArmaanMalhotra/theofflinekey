import XCTest

@testable import foqos

/// Timers, breaks and pauses that cross midnight must end at the right time
/// (BYPASS_AUDIT.md M5; upstream clamped them to 23:59:59).
final class OneShotIntervalTests: XCTestCase {
  private var calendar: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "Europe/London")!
    return calendar
  }()

  private func date(_ day: Int, _ hour: Int, _ minute: Int = 0) -> Date {
    calendar.date(from: DateComponents(year: 2026, month: 12, day: day, hour: hour, minute: minute))!
  }

  func testEightHourTimerStartedInTheEveningEndsTheNextMorning() {
    let now = date(21, 20)
    let interval = DeviceActivityCenterUtil.oneShotInterval(
      durationInSeconds: 8 * 60 * 60, now: now, calendar: calendar)

    XCTAssertEqual(calendar.date(from: interval.intervalEnd), date(22, 4))
    XCTAssertEqual(calendar.date(from: interval.intervalStart), date(21, 0))
  }

  func testShortTimerJustAfterMidnightStillMeetsTheFifteenMinuteMinimum() {
    let now = date(21, 0, 3)
    let interval = DeviceActivityCenterUtil.oneShotInterval(
      durationInSeconds: 5 * 60, now: now, calendar: calendar)
    let start = calendar.date(from: interval.intervalStart)!
    let end = calendar.date(from: interval.intervalEnd)!

    XCTAssertEqual(end, date(21, 0, 8))
    XCTAssertLessThanOrEqual(start, now)
    XCTAssertGreaterThanOrEqual(end.timeIntervalSince(start), 15 * 60)
  }

  func testDaytimeTimerKeepsTheUpstreamStartOfDay() {
    let interval = DeviceActivityCenterUtil.oneShotInterval(
      durationInSeconds: 30 * 60, now: date(21, 14), calendar: calendar)

    XCTAssertEqual(calendar.date(from: interval.intervalStart), date(21, 0))
    XCTAssertEqual(calendar.date(from: interval.intervalEnd), date(21, 14, 30))
  }

  func testWarningLeadTimeReadsAnEndOnTheNextDay() {
    let now = date(21, 23, 50)
    let interval = DeviceActivityCenterUtil.oneShotInterval(
      durationInSeconds: 30 * 60, now: now, calendar: calendar)

    XCTAssertEqual(
      BlockingWarning.leadTime(
        for: 30 * 60, intervalEnd: interval.intervalEnd, now: now, calendar: calendar)?.minute,
      5)
  }
}
