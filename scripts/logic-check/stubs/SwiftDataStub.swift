// Stand-in for Apple's SwiftData, used only by scripts/check-logic.sh. It is built as the module
// SwiftDataStub (check-logic.sh rewrites `import SwiftData`) because macOS 15 has a real SwiftData.
// A tiny in-memory object store: enough to run the model logic and most model tests on a Mac.
// Differences from real SwiftData (tests relying on these are skipped):
// - contexts on one container share objects immediately (no per-context isolation)
// - no change tracking for property edits; `hasChanges` only tracks insert/delete/save
// - delete never cascades
import Foundation

public protocol PersistentModel: AnyObject {}

var deletedModels = Set<ObjectIdentifier>()
extension PersistentModel {
  public var isDeleted: Bool { deletedModels.contains(ObjectIdentifier(self)) }
}

public struct Predicate<T> {
  public let evaluate: (T) -> Bool
  public init(_ evaluate: @escaping (T) -> Bool) { self.evaluate = evaluate }
}

/// Renamed from SortDescriptor by check-logic.sh so it doesn't clash with Foundation's.
public struct SDSortDescriptor<T> {
  let areInIncreasingOrder: (T, T) -> Bool
  public init<V: Comparable>(_ keyPath: KeyPath<T, V>, order: SortOrder = .forward) {
    areInIncreasingOrder = { a, b in
      order == .forward ? a[keyPath: keyPath] < b[keyPath: keyPath] : a[keyPath: keyPath] > b[keyPath: keyPath]
    }
  }
  public init<V: Comparable>(_ keyPath: KeyPath<T, V?>, order: SortOrder = .forward) {
    areInIncreasingOrder = { a, b in
      let x = a[keyPath: keyPath]
      let y = b[keyPath: keyPath]
      switch (x, y) {
      case let (x?, y?): return order == .forward ? x < y : x > y
      case (nil, _?): return order == .forward
      case (_?, nil): return order != .forward
      default: return false
      }
    }
  }
}

public struct FetchDescriptor<T> {
  public var predicate: Predicate<T>?
  public var sortBy: [SDSortDescriptor<T>]
  public var fetchLimit: Int?
  public var fetchOffset: Int?
  public init(predicate: Predicate<T>? = nil, sortBy: [SDSortDescriptor<T>] = []) {
    self.predicate = predicate
    self.sortBy = sortBy
  }
}

public struct ModelConfiguration {
  public init(isStoredInMemoryOnly: Bool = false) {}
  public init(_ name: String? = nil, isStoredInMemoryOnly: Bool = false) {}
}

public final class ModelContainer {
  var objects: [ObjectIdentifier: AnyObject] = [:]
  var order: [ObjectIdentifier] = []
  public init(for types: Any.Type..., configurations: ModelConfiguration...) throws {}
  public var mainContext: ModelContext { ModelContext(self) }
}

public final class ModelContext {
  public let container: ModelContainer
  public var autosaveEnabled = true
  public private(set) var hasChanges = false
  public init(_ container: ModelContainer) { self.container = container }

  public func insert<T: PersistentModel>(_ model: T) { insertGraph(model) }

  private func insertGraph(_ object: AnyObject) {
    let id = ObjectIdentifier(object)
    guard container.objects[id] == nil else { return }
    container.objects[id] = object
    container.order.append(id)
    hasChanges = true
    // Follow relationships, like SwiftData inserting a related graph.
    for child in Mirror(reflecting: object).children {
      if let model = child.value as? PersistentModel { insertGraph(model) }
      if let models = child.value as? [PersistentModel] { models.forEach { insertGraph($0) } }
    }
  }

  public func delete<T: PersistentModel>(_ model: T) {
    let id = ObjectIdentifier(model)
    container.objects[id] = nil
    container.order.removeAll { $0 == id }
    deletedModels.insert(id)
    hasChanges = true
  }

  public func save() throws { hasChanges = false }
  public func rollback() { hasChanges = false }

  public func fetch<T>(_ descriptor: FetchDescriptor<T>) throws -> [T] {
    var items = container.order.compactMap { container.objects[$0] as? T }
    if let predicate = descriptor.predicate { items = items.filter(predicate.evaluate) }
    for sort in descriptor.sortBy.reversed() {
      items = items.enumerated().sorted { lhs, rhs in
        if sort.areInIncreasingOrder(lhs.element, rhs.element) { return true }
        if sort.areInIncreasingOrder(rhs.element, lhs.element) { return false }
        return lhs.offset < rhs.offset
      }.map(\.element)
    }
    if let offset = descriptor.fetchOffset { items = Array(items.dropFirst(offset)) }
    if let limit = descriptor.fetchLimit { items = Array(items.prefix(limit)) }
    return items
  }

  public func fetchCount<T>(_ descriptor: FetchDescriptor<T>) throws -> Int {
    try fetch(descriptor).count
  }
}
