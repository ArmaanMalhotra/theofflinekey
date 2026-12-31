// Compile-only stand-ins for app types that tests mention but that can't be built without Xcode
// (Live Activities need ActivityKit). Tests that call these are listed in skip.txt, so the
// fatalError below is never reached.
import Foundation

@testable import foqos

enum LiveActivityManager {
  struct Timer { var endTime: Date? }
  struct ContentState { var timer: Timer }
  static func makeContentState(for session: BlockedProfileSession) -> ContentState {
    fatalError("LiveActivityManager is not available in check-logic.sh")
  }
}
