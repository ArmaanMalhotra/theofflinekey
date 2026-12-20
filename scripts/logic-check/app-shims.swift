// Minimal stand-ins for app types whose real files can't be compiled without Xcode
// (they import SwiftUI views, CodeScanner or iPhone-only frameworks).
// Only the members the compiled logic and tests need are here. Keep IDs identical to the real files.
import Foundation

enum ManualBlockingStrategy { static var id: String = "ManualBlockingStrategy" }
enum NFCBlockingStrategy { static var id: String = "NFCBlockingStrategy" }
enum NFCManualBlockingStrategy { static var id: String = "NFCManualBlockingStrategy" }
enum NFCTimerBlockingStrategy { static var id: String = "NFCTimerBlockingStrategy" }
enum NFCPauseTimerBlockingStrategy { static var id: String = "NFCPauseTimerBlockingStrategy" }
enum NFCSoftUnblockBlockingStrategy {
  static var id: String = SoftUnblockSessionLifecycleHandler.nfcStrategyId
}
enum QRCodeBlockingStrategy { static var id: String = "QRCodeBlockingStrategy" }
enum QRManualBlockingStrategy { static var id: String = "QRManualBlockingStrategy" }
enum QRTimerBlockingStrategy { static var id: String = "QRTimerBlockingStrategy" }
enum QRPauseTimerBlockingStrategy { static var id: String = "QRPauseTimerBlockingStrategy" }
enum QRSoftUnblockBlockingStrategy {
  static var id: String = SoftUnblockSessionLifecycleHandler.qrStrategyId
}
enum ShortcutTimerBlockingStrategy { static var id: String = "ShortcutTimerBlockingStrategy" }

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
