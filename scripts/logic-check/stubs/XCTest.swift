// Minimal XCTest replacement for scripts/check-logic.sh (the Command Line Tools ship without XCTest).
// Supports the assertions used in foqosTests. Failures are counted, not thrown.
@_exported import Foundation

public var xctFailures: [String] = []
public var xctCurrentTest = ""

@MainActor open class XCTestCase {
  public required nonisolated init() {}
  open func setUp() {}
  open func tearDown() {}
  open func setUpWithError() throws { setUp() }
  open func tearDownWithError() throws { tearDown() }
}

public struct XCTSkip: Error {
  public let message: String
  public init(_ message: String = "") { self.message = message }
}

public func XCTFail(_ message: String = "", file: StaticString = #filePath, line: UInt = #line) {
  xctFailures.append("\(xctCurrentTest): \(message) (\(file):\(line))")
}

public func XCTAssert(_ expression: @autoclosure () throws -> Bool, _ message: @autoclosure () -> String = "", file: StaticString = #filePath, line: UInt = #line) {
  XCTAssertTrue(try expression(), message(), file: file, line: line)
}

public func XCTAssertTrue(_ expression: @autoclosure () throws -> Bool, _ message: @autoclosure () -> String = "", file: StaticString = #filePath, line: UInt = #line) {
  do { if try !expression() { XCTFail("XCTAssertTrue failed. \(message())", file: file, line: line) } }
  catch { XCTFail("threw \(error). \(message())", file: file, line: line) }
}

public func XCTAssertFalse(_ expression: @autoclosure () throws -> Bool, _ message: @autoclosure () -> String = "", file: StaticString = #filePath, line: UInt = #line) {
  do { if try expression() { XCTFail("XCTAssertFalse failed. \(message())", file: file, line: line) } }
  catch { XCTFail("threw \(error). \(message())", file: file, line: line) }
}

public func XCTAssertEqual<T: Equatable>(_ a: @autoclosure () throws -> T, _ b: @autoclosure () throws -> T, _ message: @autoclosure () -> String = "", file: StaticString = #filePath, line: UInt = #line) {
  do {
    let x = try a(), y = try b()
    if x != y { XCTFail("XCTAssertEqual failed: (\(x)) is not equal to (\(y)). \(message())", file: file, line: line) }
  } catch { XCTFail("threw \(error). \(message())", file: file, line: line) }
}

public func XCTAssertEqual<T: FloatingPoint>(_ a: @autoclosure () throws -> T, _ b: @autoclosure () throws -> T, accuracy: T, _ message: @autoclosure () -> String = "", file: StaticString = #filePath, line: UInt = #line) {
  do {
    let x = try a(), y = try b()
    if abs(x - y) > accuracy { XCTFail("XCTAssertEqual failed: (\(x)) is not within \(accuracy) of (\(y)). \(message())", file: file, line: line) }
  } catch { XCTFail("threw \(error). \(message())", file: file, line: line) }
}

public func XCTAssertNotEqual<T: Equatable>(_ a: @autoclosure () throws -> T, _ b: @autoclosure () throws -> T, _ message: @autoclosure () -> String = "", file: StaticString = #filePath, line: UInt = #line) {
  do {
    let x = try a(), y = try b()
    if x == y { XCTFail("XCTAssertNotEqual failed: (\(x)) is equal to (\(y)). \(message())", file: file, line: line) }
  } catch { XCTFail("threw \(error). \(message())", file: file, line: line) }
}

public func XCTAssertNil(_ a: @autoclosure () throws -> Any?, _ message: @autoclosure () -> String = "", file: StaticString = #filePath, line: UInt = #line) {
  do { if let v = try a() { XCTFail("XCTAssertNil failed: \"\(v)\". \(message())", file: file, line: line) } }
  catch { XCTFail("threw \(error). \(message())", file: file, line: line) }
}

public func XCTAssertNotNil(_ a: @autoclosure () throws -> Any?, _ message: @autoclosure () -> String = "", file: StaticString = #filePath, line: UInt = #line) {
  do { if try a() == nil { XCTFail("XCTAssertNotNil failed. \(message())", file: file, line: line) } }
  catch { XCTFail("threw \(error). \(message())", file: file, line: line) }
}

public func XCTAssertGreaterThan<T: Comparable>(_ a: @autoclosure () throws -> T, _ b: @autoclosure () throws -> T, _ message: @autoclosure () -> String = "", file: StaticString = #filePath, line: UInt = #line) {
  do { let x = try a(), y = try b(); if !(x > y) { XCTFail("XCTAssertGreaterThan failed: (\(x)) <= (\(y)). \(message())", file: file, line: line) } }
  catch { XCTFail("threw \(error). \(message())", file: file, line: line) }
}

public func XCTAssertGreaterThanOrEqual<T: Comparable>(_ a: @autoclosure () throws -> T, _ b: @autoclosure () throws -> T, _ message: @autoclosure () -> String = "", file: StaticString = #filePath, line: UInt = #line) {
  do { let x = try a(), y = try b(); if !(x >= y) { XCTFail("XCTAssertGreaterThanOrEqual failed: (\(x)) < (\(y)). \(message())", file: file, line: line) } }
  catch { XCTFail("threw \(error). \(message())", file: file, line: line) }
}

public func XCTAssertLessThan<T: Comparable>(_ a: @autoclosure () throws -> T, _ b: @autoclosure () throws -> T, _ message: @autoclosure () -> String = "", file: StaticString = #filePath, line: UInt = #line) {
  do { let x = try a(), y = try b(); if !(x < y) { XCTFail("XCTAssertLessThan failed: (\(x)) >= (\(y)). \(message())", file: file, line: line) } }
  catch { XCTFail("threw \(error). \(message())", file: file, line: line) }
}

public func XCTAssertLessThanOrEqual<T: Comparable>(_ a: @autoclosure () throws -> T, _ b: @autoclosure () throws -> T, _ message: @autoclosure () -> String = "", file: StaticString = #filePath, line: UInt = #line) {
  do { let x = try a(), y = try b(); if !(x <= y) { XCTFail("XCTAssertLessThanOrEqual failed: (\(x)) > (\(y)). \(message())", file: file, line: line) } }
  catch { XCTFail("threw \(error). \(message())", file: file, line: line) }
}

public func XCTUnwrap<T>(_ a: @autoclosure () throws -> T?, _ message: @autoclosure () -> String = "", file: StaticString = #filePath, line: UInt = #line) throws -> T {
  guard let v = try a() else {
    XCTFail("XCTUnwrap failed: expected non-nil value. \(message())", file: file, line: line)
    throw XCTSkip("unwrap failed")
  }
  return v
}

public func XCTAssertThrowsError<T>(_ expression: @autoclosure () throws -> T, _ message: @autoclosure () -> String = "", file: StaticString = #filePath, line: UInt = #line, _ handler: (Error) -> Void = { _ in }) {
  do { _ = try expression(); XCTFail("XCTAssertThrowsError failed: did not throw. \(message())", file: file, line: line) }
  catch { handler(error) }
}

public func XCTAssertNoThrow<T>(_ expression: @autoclosure () throws -> T, _ message: @autoclosure () -> String = "", file: StaticString = #filePath, line: UInt = #line) {
  do { _ = try expression() } catch { XCTFail("XCTAssertNoThrow failed: threw \(error). \(message())", file: file, line: line) }
}
