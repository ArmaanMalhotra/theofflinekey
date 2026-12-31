// Stand-in for Apple's ManagedSettings framework, used only by scripts/check-logic.sh.
// Tokens are opaque on iOS and encode as {"data": <base64>}; these match that shape.
import Foundation

public struct ApplicationToken: Hashable, Codable { public let data: Data; public init(_ raw: String) { self.data = Data(raw.utf8) } }
public struct ActivityCategoryToken: Hashable, Codable { public let data: Data; public init(_ raw: String) { self.data = Data(raw.utf8) } }
public struct WebDomainToken: Hashable, Codable { public let data: Data; public init(_ raw: String) { self.data = Data(raw.utf8) } }

public struct Application: Hashable, Codable {
  public var token: ApplicationToken?
  public var bundleIdentifier: String?
  public var localizedDisplayName: String?
  public init(token: ApplicationToken? = nil, bundleIdentifier: String? = nil) {
    self.token = token
    self.bundleIdentifier = bundleIdentifier
  }
}
public struct ActivityCategory: Hashable, Codable {
  public var token: ActivityCategoryToken?
  public var localizedDisplayName: String?
  public init(token: ActivityCategoryToken? = nil) { self.token = token }
}
public struct WebDomain: Hashable, Codable {
  public var token: WebDomainToken?
  public var domain: String?
  public init(domain: String? = nil, token: WebDomainToken? = nil) {
    self.domain = domain
    self.token = token
  }
}

// A recording ManagedSettingsStore: stores with the same name share state, as on iOS,
// so tests can check what would be shielded. Nothing is actually blocked.
public enum ShieldSettings {
  public enum ActivityCategoryPolicy<Token: Hashable>: Equatable {
    case all(except: Set<Token> = [])
    case specific(Set<ActivityCategoryToken>, except: Set<Token> = [])
    case none
  }
}

public enum WebContentSettings {
  public enum FilterPolicy: Equatable {
    case none
    case auto(Set<WebDomain> = [], except: Set<WebDomain> = [])
    case specific(Set<WebDomain>)
    case all(except: Set<WebDomain> = [])
  }
}

public struct ShieldStoreSettings: Equatable {
  public var applications: Set<ApplicationToken>?
  public var applicationCategories: ShieldSettings.ActivityCategoryPolicy<ApplicationToken>?
  public var webDomains: Set<WebDomainToken>?
  public var webDomainCategories: ShieldSettings.ActivityCategoryPolicy<WebDomainToken>?
}
public struct WebContentStoreSettings: Equatable {
  public var blockedByFilter: WebContentSettings.FilterPolicy?
}
public struct ApplicationStoreSettings: Equatable {
  public var denyAppRemoval: Bool?
  public var denyAppInstallation: Bool?
  public var blockedApplications: Set<Application>?
}

public struct ManagedSettingsStoreState: Equatable {
  public var shield = ShieldStoreSettings()
  public var webContent = WebContentStoreSettings()
  public var application = ApplicationStoreSettings()
}

public final class ManagedSettingsStore {
  public struct Name: Hashable, RawRepresentable {
    public var rawValue: String
    public init(rawValue: String) { self.rawValue = rawValue }
    public init(_ rawValue: String) { self.rawValue = rawValue }
  }

  public static var states: [String: ManagedSettingsStoreState] = [:]
  public let name: String

  public init(named name: Name) { self.name = name.rawValue }
  public init() { self.name = "default" }

  public var state: ManagedSettingsStoreState {
    get { Self.states[name] ?? ManagedSettingsStoreState() }
    set { Self.states[name] = newValue }
  }
  public var shield: ShieldStoreSettings {
    get { state.shield }
    set { state.shield = newValue }
  }
  public var webContent: WebContentStoreSettings {
    get { state.webContent }
    set { state.webContent = newValue }
  }
  public var application: ApplicationStoreSettings {
    get { state.application }
    set { state.application = newValue }
  }
  public func clearAllSettings() { Self.states[name] = ManagedSettingsStoreState() }
}
