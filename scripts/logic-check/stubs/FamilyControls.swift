// Stand-in for Apple's FamilyControls framework, used only by scripts/check-logic.sh.
import Foundation
@_exported import ManagedSettings

public struct FamilyActivitySelection: Codable, Hashable {
  public var includeEntireCategory: Bool
  public var applicationTokens: Set<ApplicationToken> = []
  public var categoryTokens: Set<ActivityCategoryToken> = []
  public var webDomainTokens: Set<WebDomainToken> = []
  public var applications: Set<Application> = []
  public var categories: Set<ActivityCategory> = []
  public var webDomains: Set<WebDomain> = []
  public init() { self.includeEntireCategory = false }
  public init(includeEntireCategory: Bool) { self.includeEntireCategory = includeEntireCategory }
}

public enum FamilyControlsMember { case individual, child }
public enum AuthorizationStatus { case notDetermined, denied, approved }
