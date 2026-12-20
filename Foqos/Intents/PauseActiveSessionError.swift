import Foundation

enum PauseActiveSessionError: LocalizedError, Equatable {
  case noActiveSession
  case unsupportedStrategy(profileName: String)
  case alreadyPaused(profileName: String)
  case breakActive(profileName: String)
  case schedulingFailed(profileName: String, reason: String)
  case backgroundStopsDisabled(profileName: String)
  case approvedKeyRequired(profileName: String)

  var errorDescription: String? {
    switch self {
    case .backgroundStopsDisabled(let profileName):
      return "\(profileName) can't be paused from Shortcuts, Siri or Control Center."
    case .approvedKeyRequired(let profileName):
      return "\(profileName) can only be paused with one of its approved unlock tags or codes."
    case .noActiveSession:
      return "No active Offline Key session to pause."
    case .unsupportedStrategy(let profileName):
      return "\(profileName) does not use a strategy that supports pausing."
    case .alreadyPaused(let profileName):
      return "\(profileName) is already paused."
    case .breakActive(let profileName):
      return "End the active break before pausing \(profileName)."
    case .schedulingFailed(let profileName, let reason):
      return "Could not pause \(profileName): \(reason)"
    }
  }
}
