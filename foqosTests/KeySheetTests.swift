import CoreGraphics
import CoreImage
import XCTest

@testable import foqos

final class KeySheetTests: XCTestCase {
  func testKeyCodesAreRandomAndNotLinks() {
    let first = KeySheet.makeKeyCode()
    let second = KeySheet.makeKeyCode()
    XCTAssertNotEqual(first, second)
    XCTAssertTrue(KeySheet.isKeySheetCode(first))
    XCTAssertFalse(KeySheet.isKeySheetCode("https://theofflinekey.com/profile/abc"))
    // Stored as an approved QR code exactly as generated (it isn't a URL, so nothing changes).
    XCTAssertEqual(PhysicalUnblockItem.normalizedCodeValue(first, type: .qrCode), first)
  }

  func testPrintedKeyUnlocksOnlyItsProfile() {
    let code = KeySheet.makeKeyCode()
    let profile = BlockedProfiles(
      name: "Work",
      physicalUnblockItems: [PhysicalUnblockItem(name: "Printed key", type: .qrCode, codeValue: code)])
    XCTAssertTrue(profile.canUnblock(withCode: code, type: .qrCode))
    XCTAssertFalse(profile.canUnblock(withCode: KeySheet.makeKeyCode(), type: .qrCode))
  }

  func testSheetIsAOnePagePDFWhoseCodesScanBackToTheKey() throws {
    let code = KeySheet.makeKeyCode()
    let data = try XCTUnwrap(KeySheet.pdf(profileName: "Deep work", code: code))
    XCTAssertTrue(data.starts(with: Data("%PDF".utf8)))

    let provider = try XCTUnwrap(CGDataProvider(data: data as CFData))
    let document = try XCTUnwrap(CGPDFDocument(provider))
    XCTAssertEqual(document.numberOfPages, 1)
    let page = try XCTUnwrap(document.page(at: 1))

    // Render the page at 2x and scan it like a camera would.
    let box = page.getBoxRect(.mediaBox)
    let width = Int(box.width * 2)
    let height = Int(box.height * 2)
    let bitmap = try XCTUnwrap(
      CGContext(
        data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
        space: CGColorSpaceCreateDeviceRGB(),
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
    bitmap.setFillColor(CGColor(gray: 1, alpha: 1))
    bitmap.fill(CGRect(x: 0, y: 0, width: width, height: height))
    bitmap.scaleBy(x: 2, y: 2)
    bitmap.drawPDFPage(page)
    let image = try XCTUnwrap(bitmap.makeImage())

    let detector = try XCTUnwrap(
      CIDetector(
        ofType: CIDetectorTypeQRCode, context: nil,
        options: [CIDetectorAccuracy: CIDetectorAccuracyHigh]))
    let messages = detector.features(in: CIImage(cgImage: image))
      .compactMap { ($0 as? CIQRCodeFeature)?.messageString }
    XCTAssertFalse(messages.isEmpty)
    XCTAssertTrue(messages.allSatisfy { $0 == code })
  }
}
