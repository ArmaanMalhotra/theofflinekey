import Foundation

/// Public URLs used by The Offline Key's in-app screens.
///
/// The deep-link domain (`theofflinekey.com`) also appears in `foqos.entitlements`
/// (`applinks:`), `NFCScannerUtil.swift`, `BlockedProfiles+App.swift` and the widget.
/// Change those together if the domain ever changes.
enum OfflineKeyLinks {
  static let website = URL(string: "https://theofflinekey.com")!
  static let helpCenter = URL(string: "https://theofflinekey.com/support.html")!
  /// The "I'm stuck" section of the help page: spare keys, emergency unblocks, last resorts.
  static let stuckHelp = URL(string: "https://theofflinekey.com/support.html#stuck")!
  static let privacyPolicy = URL(string: "https://theofflinekey.com/privacy.html")!
  static let sourceCode = URL(string: "https://github.com/ArmaanMalhotra/theofflinekey")!
  static let upstreamFoqos = URL(string: "https://github.com/foqos-community/foqos")!
}
