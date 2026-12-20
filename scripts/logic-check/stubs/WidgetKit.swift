// Stand-in for Apple's WidgetKit framework, used only by scripts/check-logic.sh.
public final class WidgetCenter {
  public static let shared = WidgetCenter()
  public func reloadAllTimelines() {}
  public func reloadTimelines(ofKind kind: String) {}
}
