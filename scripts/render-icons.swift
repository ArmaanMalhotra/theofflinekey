// Renders The Offline Key's icon artwork (key glyph, icon previews, Live Activity icons and the
// in-app "sticker" logo) with CoreGraphics, so the artwork is reproducible and needs no design
// tools. Run from the repo root:  swift scripts/render-icons.swift
//
// The key shape is original artwork for The Offline Key (no SF Symbols: Apple's licence forbids
// using them in app icons).

import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

struct RGB {
  let r: CGFloat, g: CGFloat, b: CGFloat
  init(_ hex: UInt32) {
    r = CGFloat((hex >> 16) & 0xFF) / 255
    g = CGFloat((hex >> 8) & 0xFF) / 255
    b = CGFloat(hex & 0xFF) / 255
  }
  var cg: CGColor { CGColor(srgbRed: r, green: g, blue: b, alpha: 1) }
  var p3String: String { String(format: "srgb:%.5f,%.5f,%.5f,1.00000", r, g, b) }
}

struct Variant {
  let iconDir: String  // .icon bundle (Icon Composer format) in Foqos/
  let background: RGB
  let key: RGB
  let preview: String?  // preview imageset PNG path (icon picker)
  let liveActivity: String?  // Live Activity imageset PNG path
}

let navy = RGB(0x14213D)
let gold = RGB(0xFCA311)
let cream = RGB(0xF4F1E8)
let white = RGB(0xFFFFFF)

let variants: [Variant] = [
  Variant(
    iconDir: "Foqos/foqos-icon.icon", background: navy, key: gold,
    preview: "Foqos/Assets.xcassets/AppIconDefaultPreview.imageset/app-icon-default-preview.png",
    liveActivity: nil),
  Variant(
    iconDir: "Foqos/foqos-icon-blue.icon", background: RGB(0x2F6BFF), key: white,
    preview: "Foqos/Assets.xcassets/AppIconBluePreview.imageset/app-icon-blue-preview.png",
    liveActivity: "Foqos/LiveActivityAssets.xcassets/LiveActivityAppIconBlue.imageset/app-icon-blue.png"),
  Variant(
    iconDir: "Foqos/foqos-icon-cat.icon", background: RGB(0x2E7D5B), key: cream,
    preview: "Foqos/Assets.xcassets/AppIconCatPreview.imageset/app-icon-cat-preview.png",
    liveActivity: "Foqos/LiveActivityAssets.xcassets/LiveActivityAppIconCat.imageset/app-icon-cat.png"),
  Variant(
    iconDir: "Foqos/foqos-icon-pop.icon", background: RGB(0xFF7A3D), key: white,
    preview: "Foqos/Assets.xcassets/AppIconPopPreview.imageset/app-icon-pop-preview.png",
    liveActivity: "Foqos/LiveActivityAssets.xcassets/LiveActivityAppIconPop.imageset/app-icon-pop.png"),
  Variant(
    iconDir: "Foqos/foqos-icon-original.icon", background: cream, key: navy,
    preview: "Foqos/Assets.xcassets/AppIconOriginalPreview.imageset/app-icon-original-preview.png",
    liveActivity:
      "Foqos/LiveActivityAssets.xcassets/LiveActivityAppIconOriginal.imageset/app-icon-original.png"),
]

/// Key outline in a 1024-point design space, pointing right, centred on the origin.
/// The bow (ring) has a hole, so it is filled even-odd; the shaft and teeth overlap each other,
/// so they are filled non-zero. Keeping them as separate paths avoids overlaps turning into holes.
func bowPath() -> CGPath {
  let path = CGMutablePath()
  let bowCenter = CGPoint(x: -185, y: 0)
  path.addEllipse(in: CGRect(x: bowCenter.x - 190, y: -190, width: 380, height: 380))
  path.addEllipse(in: CGRect(x: bowCenter.x - 82, y: -82, width: 164, height: 164))
  return path
}

func bodyPath() -> CGPath {
  let path = CGMutablePath()
  // Shaft.
  path.addRoundedRect(
    in: CGRect(x: -15, y: -46, width: 405, height: 92), cornerWidth: 46, cornerHeight: 46)
  // Teeth (hanging below the shaft; y grows upward in CoreGraphics).
  path.addRoundedRect(
    in: CGRect(x: 225, y: -165, width: 62, height: 150), cornerWidth: 18, cornerHeight: 18)
  path.addRoundedRect(
    in: CGRect(x: 318, y: -130, width: 62, height: 115), cornerWidth: 18, cornerHeight: 18)
  return path
}

func fillKey(_ ctx: CGContext, color: CGColor) {
  ctx.setFillColor(color)
  ctx.addPath(bowPath())
  ctx.fillPath(using: .evenOdd)
  ctx.addPath(bodyPath())
  ctx.fillPath(using: .winding)
}

func makeContext(_ size: Int) -> CGContext {
  let ctx = CGContext(
    data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0,
    space: CGColorSpace(name: CGColorSpace.sRGB)!,
    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  ctx.setShouldAntialias(true)
  ctx.interpolationQuality = .high
  return ctx
}

/// Draws the key centred in a square of `size` pixels. `scale` is relative to a 1024 canvas.
func drawKey(_ ctx: CGContext, size: Int, color: CGColor, scale: CGFloat) {
  ctx.saveGState()
  let s = CGFloat(size)
  ctx.translateBy(x: s / 2, y: s / 2)
  ctx.scaleBy(x: s / 1024 * scale, y: s / 1024 * scale)
  ctx.rotate(by: -.pi / 4)  // point down-right
  ctx.translateBy(x: -12, y: 0)  // optical centring
  fillKey(ctx, color: color)
  ctx.restoreGState()
}

func write(_ ctx: CGContext, to path: String) {
  let url = URL(fileURLWithPath: path)
  try? FileManager.default.createDirectory(
    at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
  let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(dest, ctx.makeImage()!, nil)
  guard CGImageDestinationFinalize(dest) else { fatalError("failed to write \(path)") }
  print("wrote \(path)")
}

/// A full square icon: solid background plus key (used for previews and Live Activities).
func renderFullIcon(_ v: Variant, size: Int, to path: String) {
  let ctx = makeContext(size)
  ctx.setFillColor(v.background.cg)
  ctx.fill(CGRect(x: 0, y: 0, width: size, height: size))
  drawKey(ctx, size: size, color: v.key.cg, scale: 0.92)
  write(ctx, to: path)
}

/// Transparent key-only layer for Icon Composer `.icon` bundles; the background is the bundle's fill.
func renderGlyph(color: RGB, to path: String) {
  let ctx = makeContext(1024)
  drawKey(ctx, size: 1024, color: color.cg, scale: 0.92)
  write(ctx, to: path)
}

/// The in-app "sticker" logo: gold key with a thick white sticker border and a soft shadow.
func renderSticker(size: Int, to path: String) {
  let ctx = makeContext(size)
  let s = CGFloat(size)
  let unit = s / 1024
  ctx.saveGState()
  ctx.setShadow(
    offset: CGSize(width: 0, height: -14 * unit), blur: 30 * unit,
    color: CGColor(srgbRed: 0, green: 0, blue: 0, alpha: 0.25))
  ctx.saveGState()
  ctx.translateBy(x: s / 2, y: s / 2)
  ctx.scaleBy(x: unit * 0.9, y: unit * 0.9)
  ctx.rotate(by: -.pi / 4)
  ctx.translateBy(x: -12, y: 0)
  // White border: stroke the outline wide, then fill. The bow's hole stays open.
  ctx.addPath(bowPath())
  ctx.addPath(bodyPath())
  ctx.setLineWidth(70)
  ctx.setLineJoin(.round)
  ctx.setStrokeColor(CGColor(srgbRed: 1, green: 1, blue: 1, alpha: 1))
  ctx.strokePath()
  ctx.restoreGState()
  ctx.restoreGState()
  drawKey(ctx, size: size, color: gold.cg, scale: 0.9)
  // Navy accent ring inside the bow so the logo reads on light and dark backgrounds.
  ctx.saveGState()
  ctx.translateBy(x: s / 2, y: s / 2)
  ctx.scaleBy(x: unit * 0.9, y: unit * 0.9)
  ctx.rotate(by: -.pi / 4)
  ctx.translateBy(x: -12, y: 0)
  ctx.setStrokeColor(navy.cg)
  ctx.setLineWidth(26)
  ctx.strokeEllipse(in: CGRect(x: -185 - 112, y: -112, width: 224, height: 224))
  ctx.restoreGState()
  write(ctx, to: path)
}

func iconJSON(fill: RGB, image: String) -> String {
  """
  {
    "fill" : {
      "solid" : "\(fill.p3String)"
    },
    "groups" : [
      {
        "layers" : [
          {
            "glass" : false,
            "image-name" : "\(image)",
            "name" : "key"
          }
        ],
        "shadow" : {
          "kind" : "neutral",
          "opacity" : 0.5
        },
        "translucency" : {
          "enabled" : true,
          "value" : 0.5
        }
      }
    ],
    "supported-platforms" : {
      "circles" : [
        "watchOS"
      ],
      "squares" : "shared"
    }
  }

  """
}

let fm = FileManager.default
for v in variants {
  let assets = "\(v.iconDir)/Assets"
  if let old = try? fm.contentsOfDirectory(atPath: assets) {
    for f in old { try? fm.removeItem(atPath: "\(assets)/\(f)") }
  }
  renderGlyph(color: v.key, to: "\(assets)/key.png")
  try! iconJSON(fill: v.background, image: "key.png")
    .write(toFile: "\(v.iconDir)/icon.json", atomically: true, encoding: .utf8)
  print("wrote \(v.iconDir)/icon.json")
  if let p = v.preview { renderFullIcon(v, size: 360, to: p) }
  if let p = v.liveActivity { renderFullIcon(v, size: 500, to: p) }
}

// Sticker logo (welcome screen, About screen, default Live Activity icon, widget).
renderSticker(size: 500, to: "Foqos/Assets.xcassets/FoqosStickerLogo.imageset/foqos-logo.png")
renderSticker(size: 30, to: "FoqosWidget/Assets.xcassets/FoqosStickerLogo.imageset/foqos-logo.png")
renderSticker(size: 60, to: "FoqosWidget/Assets.xcassets/FoqosStickerLogo.imageset/foqos-logo@2x.png")
renderSticker(size: 90, to: "FoqosWidget/Assets.xcassets/FoqosStickerLogo.imageset/foqos-logo@3x.png")

// 1024px flattened App Store / marketing icon (default variant), for the website and listings.
renderFullIcon(variants[0], size: 1024, to: "website/assets/app-icon-1024.png")
renderSticker(size: 512, to: "website/assets/logo-sticker.png")
