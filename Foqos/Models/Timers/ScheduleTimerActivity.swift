import DeviceActivity
import Foundation
import OSLog

private let log: Logger = Logger(subsystem: "com.foqos.monitor", category: ScheduleTimerActivity.id)

class ScheduleTimerActivity: TimerActivity {
  static var id: String = "ScheduleTimerActivity"

  // Device Activity callbacks can overlap on different handler instances.
  private static let transitionLock = NSLock()

  private let appBlocker = AppBlockerUtil()

  func getDeviceActivityName(from profileId: String) -> DeviceActivityName {
    // Since schedules were implemented before the timer activities, the profile id is used as the device activity name for
    // backward compatibility
    return DeviceActivityName(rawValue: profileId)
  }

  func getAllScheduleTimerActivities(from activities: [DeviceActivityName]) -> [DeviceActivityName]
  {
    // Schedule timer activities use just the profile UUID as the rawValue (no prefix)
    // Other activities use prefixes like "BreakScheduleActivity:" or "StrategyTimerActivity:"
    return activities.filter { activity in
      let rawValue = activity.rawValue
      // If it contains ":", it's a prefixed activity (break or strategy timer), not a schedule
      guard !rawValue.contains(":") else { return false }
      // Must be a valid UUID
      return UUID(uuidString: rawValue) != nil
    }
  }

  func start(for profile: SharedData.ProfileSnapshot) {
    Self.transitionLock.lock()
    defer { Self.transitionLock.unlock() }

    let profileId = profile.id.uuidString

    guard let schedule = profile.schedule
    else {
      log.info("Start schedule timer activity for \(profileId), no schedule for profile found")
      return
    }

    if !schedule.isTodayScheduled() {
      log.info(
        "Start schedule timer activity for \(profileId), schedule is not scheduled for today")
      return
    }

    if !schedule.olderThan15Minutes() {
      log.info("Start schedule timer activity for \(profileId), schedule is too new")
      return
    }

    log.info("Start schedule timer activity for \(profileId), profile: \(profileId)")

    if let existingSession = SharedData.getActiveSharedSession() {
      if existingSession.blockedProfileId == profile.id {
        log.info(
          "Start schedule timer activity for \(profileId), existing session profile matches device activity profile, continuing active session"
        )
        return
      } else if !Self.scheduledStartMayReplace(
        existingProfile: SharedData.snapshot(for: existingSession.blockedProfileId.uuidString))
      {
        log.info(
          "Start schedule timer activity for \(profileId), existing session belongs to a protected profile, leaving it running"
        )
        return
      } else {
        log.info(
          "Start schedule timer activity for \(profileId), existing session profile does not match device activity profile, ending active session"
        )
        SharedData.endActiveSharedSession()
      }
    }

    // Create a new active scheduled session for the profile
    let session = SharedData.createSessionForSchedular(for: profile.id)
    BlockingSessionLifecycleRegistry.sessionDidStart(
      BlockingSessionLifecycleContext(
        profile: profile,
        session: session
      )
    )

    // Start restrictions
    appBlocker.activateRestrictions(for: profile)
  }

  /// Whether another profile's schedule may end the session that's running now and take over.
  ///
  /// It may only replace a session that could already be stopped from Shortcuts or Control
  /// Center. Otherwise a harmless scheduled profile could be used to escape a profile that needs
  /// an approved tag, has background stops turned off, or uses Hard Mode. A session whose profile
  /// no longer exists may be replaced.
  static func scheduledStartMayReplace(existingProfile: SharedData.ProfileSnapshot?) -> Bool {
    guard let existingProfile else { return true }
    if existingProfile.disableBackgroundStops == true { return false }
    if let items = existingProfile.physicalUnblockItems, !items.isEmpty { return false }
    if existingProfile.enableHardMode == true { return false }
    return true
  }

  func stop(for profile: SharedData.ProfileSnapshot) {
    Self.transitionLock.lock()
    defer { Self.transitionLock.unlock() }

    let profileId = profile.id.uuidString

    guard let activeSession = SharedData.getActiveSharedSession() else {
      log.info("Stop schedule timer activity for \(profileId), no active session found")
      return
    }

    // Check to make sure the active session is the same as the profile before disabling restrictions
    if activeSession.blockedProfileId != profile.id {
      log.info(
        "Stop schedule timer activity for \(profileId), active session profile does not match device activity profile"
      )
      return
    }

    // A session the user started by hand (not by this schedule) keeps running past the
    // schedule's end if its profile is protected; it must be stopped the protected way.
    if activeSession.tag != profileId && !Self.scheduledStartMayReplace(existingProfile: profile) {
      log.info(
        "Stop schedule timer activity for \(profileId), session was started by hand on a protected profile, leaving it running"
      )
      return
    }

    BlockingSessionLifecycleRegistry.sessionDidEnd(
      BlockingSessionLifecycleContext(
        profile: profile,
        session: activeSession
      )
    )

    // End restrictions
    appBlocker.deactivateRestrictions()

    // End the active scheduled session
    SharedData.endActiveSharedSession()
  }

  func getScheduleInterval(from schedule: BlockedProfileSchedule) -> (
    intervalStart: DateComponents, intervalEnd: DateComponents
  ) {
    let intervalStart = DateComponents(hour: schedule.startHour, minute: schedule.startMinute)
    let intervalEnd = DateComponents(hour: schedule.endHour, minute: schedule.endMinute)
    return (intervalStart: intervalStart, intervalEnd: intervalEnd)
  }
}
