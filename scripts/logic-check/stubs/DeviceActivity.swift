// Stand-in for Apple's DeviceActivity framework, used only by scripts/check-logic.sh.
// The center records what was scheduled so tests can inspect it; nothing runs.
import Foundation

public struct DeviceActivityName: Hashable, Codable, RawRepresentable {
  public var rawValue: String
  public init(rawValue: String) { self.rawValue = rawValue }
  public init(_ rawValue: String) { self.rawValue = rawValue }
}

public struct DeviceActivityEvent {
  public struct Name: Hashable, RawRepresentable {
    public var rawValue: String
    public init(rawValue: String) { self.rawValue = rawValue }
    public init(_ rawValue: String) { self.rawValue = rawValue }
  }
}

public struct DeviceActivitySchedule: Hashable {
  public var intervalStart: DateComponents
  public var intervalEnd: DateComponents
  public var repeats: Bool
  public var warningTime: DateComponents?
  public init(
    intervalStart: DateComponents, intervalEnd: DateComponents, repeats: Bool,
    warningTime: DateComponents? = nil
  ) {
    self.intervalStart = intervalStart
    self.intervalEnd = intervalEnd
    self.repeats = repeats
    self.warningTime = warningTime
  }
}

public final class DeviceActivityCenter {
  public static var scheduled: [DeviceActivityName: DeviceActivitySchedule] = [:]
  public init() {}
  public var activities: [DeviceActivityName] { Array(Self.scheduled.keys) }
  public func startMonitoring(
    _ name: DeviceActivityName, during schedule: DeviceActivitySchedule,
    events: [DeviceActivityEvent.Name: Any] = [:]
  ) throws { Self.scheduled[name] = schedule }
  public func stopMonitoring(_ names: [DeviceActivityName] = []) {
    if names.isEmpty { Self.scheduled.removeAll() } else { names.forEach { Self.scheduled[$0] = nil } }
  }
  public func schedule(for name: DeviceActivityName) -> DeviceActivitySchedule? { Self.scheduled[name] }
}
