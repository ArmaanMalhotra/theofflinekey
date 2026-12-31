import CoreGraphics
import CoreImage
import CoreImage.CIFilterBuiltins
import CoreText
import Foundation

/// A printable sheet of identical QR "key cards" for one profile.
///
/// The code is random and isn't a link, so it can't be guessed or typed in from the profile's ID.
/// Added as an approved unlock code, it makes the printout the only way (besides emergency
/// unblocks) to stop the profile. It's a physical key with no NFC tags and nothing to buy.
///
/// Uses only CoreGraphics, CoreImage and CoreText, so `scripts/check-logic.sh` can render and
/// test it on a Mac.
enum KeySheet {
  static let codePrefix = "OFFLINEKEY-"
  static let cardsPerSheet = 4

  /// A new random key code, for example `OFFLINEKEY-6F1C0E52-…`.
  static func makeKeyCode() -> String {
    codePrefix + UUID().uuidString
  }

  static func isKeySheetCode(_ code: String) -> Bool {
    code.hasPrefix(codePrefix)
  }

  /// A crisp black-on-white QR code, `size` points square.
  static func qrImage(for code: String, size: CGFloat) -> CGImage? {
    let filter = CIFilter.qrCodeGenerator()
    filter.message = Data(code.utf8)
    filter.correctionLevel = "M"
    guard let output = filter.outputImage, output.extent.width > 0 else { return nil }
    let scale = max(1, (size / output.extent.width).rounded(.down))
    let scaled = output.transformed(by: CGAffineTransform(scaleX: scale, y: scale))
    return CIContext(options: [.useSoftwareRenderer: true])
      .createCGImage(scaled, from: scaled.extent)
  }

  /// A one-page US Letter PDF with four identical key cards and instructions.
  static func pdf(profileName: String, code: String) -> Data? {
    let page = CGRect(x: 0, y: 0, width: 612, height: 792)
    let data = NSMutableData()
    var mediaBox = page
    guard let consumer = CGDataConsumer(data: data as CFMutableData),
      let context = CGContext(consumer: consumer, mediaBox: &mediaBox, nil),
      let qr = qrImage(for: code, size: 170)
    else { return nil }

    context.beginPDFPage(nil)
    let margin: CGFloat = 36
    let ink = CGColor(red: 0.08, green: 0.13, blue: 0.24, alpha: 1)

    drawText(
      "Your Offline Key for \u{201C}\(profileName)\u{201D}", size: 22, bold: true, color: ink,
      in: CGRect(x: margin, y: page.height - 70, width: page.width - 2 * margin, height: 32),
      context: context)
    drawText(
      "Scan any card in The Offline Key to stop this profile. All four cards are the same key. "
        + "Cut along the lines.",
      size: 11, bold: false, color: ink,
      in: CGRect(x: margin, y: page.height - 108, width: page.width - 2 * margin, height: 34),
      context: context)

    let gridTop = page.height - 120
    let gridBottom: CGFloat = 110
    let cardWidth = (page.width - 2 * margin) / 2
    let cardHeight = (gridTop - gridBottom) / 2

    context.setStrokeColor(CGColor(gray: 0.6, alpha: 1))
    context.setLineWidth(0.75)
    context.setLineDash(phase: 0, lengths: [4, 4])
    for row in 0..<2 {
      for column in 0..<2 {
        let card = CGRect(
          x: margin + CGFloat(column) * cardWidth,
          y: gridBottom + CGFloat(1 - row) * cardHeight,
          width: cardWidth, height: cardHeight)
        context.stroke(card)
        let qrRect = CGRect(
          x: card.midX - 85, y: card.maxY - 30 - 170, width: 170, height: 170)
        context.interpolationQuality = .none
        context.draw(qr, in: qrRect)
        drawText(
          profileName, size: 14, bold: true, color: ink,
          in: CGRect(x: card.minX + 12, y: qrRect.minY - 28, width: card.width - 24, height: 20),
          context: context, centered: true)
        drawText(
          "The Offline Key \u{00B7} scan in the app to stop", size: 9, bold: false, color: ink,
          in: CGRect(x: card.minX + 12, y: qrRect.minY - 44, width: card.width - 24, height: 14),
          context: context, centered: true)
      }
    }

    drawText(
      "Keep one card somewhere inconvenient (another room, by the front door), give one to a "
        + "friend, and keep a spare somewhere safe. A photo of this code also works as the key, "
        + "so keep it out of sight. To retire a sheet, delete its \u{201C}Printed key\u{201D} entry from the "
        + "profile's Physical Unlocks.",
      size: 9.5, bold: false, color: ink,
      in: CGRect(x: margin, y: 36, width: page.width - 2 * margin, height: 60),
      context: context)

    context.endPDFPage()
    context.closePDF()
    return data as Data
  }

  private static func drawText(
    _ text: String, size: CGFloat, bold: Bool, color: CGColor, in rect: CGRect,
    context: CGContext, centered: Bool = false
  ) {
    let font = CTFontCreateUIFontForLanguage(bold ? .emphasizedSystem : .system, size, nil)
      ?? CTFontCreateWithName("Helvetica" as CFString, size, nil)
    var alignment: CTTextAlignment = centered ? .center : .left
    let paragraph = withUnsafeBytes(of: &alignment) { bytes -> CTParagraphStyle in
      var setting = CTParagraphStyleSetting(
        spec: .alignment, valueSize: bytes.count, value: bytes.baseAddress!)
      return CTParagraphStyleCreate(&setting, 1)
    }
    let attributes: [NSAttributedString.Key: Any] = [
      NSAttributedString.Key(kCTFontAttributeName as String): font,
      NSAttributedString.Key(kCTForegroundColorAttributeName as String): color,
      NSAttributedString.Key(kCTParagraphStyleAttributeName as String): paragraph,
    ]
    let string = NSAttributedString(string: text, attributes: attributes)
    let framesetter = CTFramesetterCreateWithAttributedString(string)
    let path = CGPath(rect: rect, transform: nil)
    let frame = CTFramesetterCreateFrame(framesetter, CFRange(location: 0, length: 0), path, nil)
    context.saveGState()
    context.textMatrix = .identity
    CTFrameDraw(frame, context)
    context.restoreGState()
  }
}
