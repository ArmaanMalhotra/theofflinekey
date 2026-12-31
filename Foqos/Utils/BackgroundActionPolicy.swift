import Foundation

/// Decides whether a session may be stopped or paused from outside the app's own scan flow:
/// Shortcuts, Siri, App Shortcuts, personal automations and the Control Center control.
///
/// A profile with approved unlock tags or codes ("Strict Unlocks") must be stopped by scanning
/// one of them, so these paths are refused for it. Without approved items, upstream behaviour is
/// unchanged: only "disable background stops" (and Hard Mode, checked separately) can refuse.
///
/// Kept in plain Foundation code so `scripts/check-logic.sh` can test it.
enum BackgroundActionPolicy {
  enum Refusal: Equatable {
    case backgroundStopsDisabled
    case approvedKeyRequired
  }

  static func refusal(
    disableBackgroundStops: Bool,
    approvedItems: [PhysicalUnblockItem]?
  ) -> Refusal? {
    if disableBackgroundStops { return .backgroundStopsDisabled }
    if let approvedItems, !approvedItems.isEmpty { return .approvedKeyRequired }
    return nil
  }

  /// A Shortcut start with a duration saves timer settings over the profile's strategy settings.
  /// Temporary-access and pause strategies keep their own settings there (allowed unblocks,
  /// pause length), so a timed start would silently replace them with looser defaults.
  static func timedStartRefusal(strategyId: String?, profileName: String) -> String? {
    let ownSettings = [
      NFCSoftUnblockBlockingStrategy.id, QRSoftUnblockBlockingStrategy.id,
      NFCPauseTimerBlockingStrategy.id, QRPauseTimerBlockingStrategy.id,
    ]
    guard let strategyId, ownSettings.contains(strategyId) else { return nil }
    return
      "\(profileName) has its own timing settings, so it can't be started with a duration. Start it without one."
  }

  static func stopMessage(for refusal: Refusal, profileName: String) -> String {
    switch refusal {
    case .backgroundStopsDisabled:
      return "\(profileName) can't be stopped from Shortcuts, Siri or Control Center."
    case .approvedKeyRequired:
      return
        "\(profileName) can only be stopped with one of its approved unlock tags or codes."
    }
  }
}
