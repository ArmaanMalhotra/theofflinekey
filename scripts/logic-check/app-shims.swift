// Minimal stand-ins for app types whose real files can't be compiled without Xcode
// (they import SwiftUI views, CodeScanner or iPhone-only frameworks).
// Only the members the compiled logic and tests need are here. Keep IDs identical to the real files.
import Foundation

final class ManualBlockingStrategy { static var id: String = "ManualBlockingStrategy" }
final class NFCBlockingStrategy { static var id: String = "NFCBlockingStrategy" }
final class NFCManualBlockingStrategy { static var id: String = "NFCManualBlockingStrategy" }
final class NFCTimerBlockingStrategy { static var id: String = "NFCTimerBlockingStrategy" }
final class NFCPauseTimerBlockingStrategy { static var id: String = "NFCPauseTimerBlockingStrategy" }
final class NFCSoftUnblockBlockingStrategy {
  static var id: String = SoftUnblockSessionLifecycleHandler.nfcStrategyId
}
final class QRCodeBlockingStrategy { static var id: String = "QRCodeBlockingStrategy" }
final class QRManualBlockingStrategy { static var id: String = "QRManualBlockingStrategy" }
final class QRTimerBlockingStrategy { static var id: String = "QRTimerBlockingStrategy" }
final class QRPauseTimerBlockingStrategy { static var id: String = "QRPauseTimerBlockingStrategy" }
final class QRSoftUnblockBlockingStrategy {
  static var id: String = SoftUnblockSessionLifecycleHandler.qrStrategyId
}
final class ShortcutTimerBlockingStrategy { static var id: String = "ShortcutTimerBlockingStrategy" }

/// Behaviour flags of each strategy, copied from the real strategy files
/// (defaults come from the `BlockingStrategy` protocol extension).
struct StrategyTraits {
  var usesNFC = false
  var usesQRCode = false
  var hasTimer = false
  var hasPauseMode = false
  var startsManually = false
  var requiresSameCodeToStop = false
  var allowsTimedBreaks = true
  var supportsAllowMode = true
}

final class StrategyManager {
  static let traits: [String: StrategyTraits] = [
    ManualBlockingStrategy.id: StrategyTraits(startsManually: true),
    NFCBlockingStrategy.id: StrategyTraits(usesNFC: true, requiresSameCodeToStop: true),
    NFCManualBlockingStrategy.id: StrategyTraits(usesNFC: true, startsManually: true),
    NFCPauseTimerBlockingStrategy.id: StrategyTraits(usesNFC: true, hasPauseMode: true),
    NFCSoftUnblockBlockingStrategy.id: StrategyTraits(
      usesNFC: true, startsManually: true, allowsTimedBreaks: false, supportsAllowMode: false),
    NFCTimerBlockingStrategy.id: StrategyTraits(usesNFC: true, hasTimer: true),
    QRCodeBlockingStrategy.id: StrategyTraits(usesQRCode: true, requiresSameCodeToStop: true),
    QRManualBlockingStrategy.id: StrategyTraits(usesQRCode: true, startsManually: true),
    QRPauseTimerBlockingStrategy.id: StrategyTraits(usesQRCode: true, hasPauseMode: true),
    QRSoftUnblockBlockingStrategy.id: StrategyTraits(
      usesQRCode: true, startsManually: true, allowsTimedBreaks: false, supportsAllowMode: false),
    QRTimerBlockingStrategy.id: StrategyTraits(usesQRCode: true, hasTimer: true),
    ShortcutTimerBlockingStrategy.id: StrategyTraits(hasTimer: true, startsManually: true),
  ]

  static func getStrategyFromId(id: String) -> StrategyTraits {
    traits[id] ?? traits[NFCBlockingStrategy.id]!
  }
}
