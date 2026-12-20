import SwiftUI

/// The "About" sheet opened from the home screen header.
///
/// Upstream Foqos shows a tip jar here. The Offline Key is free with no in-app purchases,
/// so this screen explains the project, credits Foqos, and links to help and privacy pages.
struct SupportView: View {
  /// Kept for call-site compatibility with the upstream tip jar; not used.
  let isAppInstallationBlocked: Bool

  @Environment(\.dismiss) private var dismiss
  @EnvironmentObject var themeManager: ThemeManager

  var body: some View {
    NavigationStack {
      ScrollView {
        VStack(alignment: .leading, spacing: 24) {
          Image("FoqosStickerLogo")
            .resizable()
            .aspectRatio(contentMode: .fit)
            .frame(width: 120, height: 120)
            .frame(maxWidth: .infinity, alignment: .center)
            .accessibilityHidden(true)
            .fadeInSlide(delay: 0.1)

          VStack(alignment: .leading, spacing: 16) {
            Text("Free forever. No account. No tracking.")
              .font(.headline)

            Text(
              "The Offline Key puts a physical step between you and the apps that pull you in. Tap an NFC tag or scan a code to lock them, and tap it again to get them back."
            )

            Text(
              "Everything stays on your iPhone. There are no ads, no analytics and no subscriptions, and the full source code is public, so anyone can check how it works."
            )
          }
          .font(.callout)
          .foregroundColor(.secondary)
          .fadeInSlide(delay: 0.2)

          VStack(alignment: .leading, spacing: 12) {
            aboutLink(
              "Help Center", systemImage: "questionmark.circle", url: OfflineKeyLinks.helpCenter)
            aboutLink(
              "Privacy Policy", systemImage: "hand.raised", url: OfflineKeyLinks.privacyPolicy)
            aboutLink(
              "Source Code on GitHub", systemImage: "chevron.left.forwardslash.chevron.right",
              url: OfflineKeyLinks.sourceCode)
          }
          .fadeInSlide(delay: 0.3)

          VStack(alignment: .leading, spacing: 8) {
            Text("Built on Foqos")
              .font(.subheadline)
              .fontWeight(.semibold)

            Text(
              "The Offline Key is an independent fork of [Foqos](https://github.com/foqos-community/foqos), the open-source app blocker created by Ali Waseem and released under the MIT License. It isn't affiliated with or endorsed by Foqos."
            )
            .font(.footnote)
            .foregroundColor(.secondary)
            .tint(themeManager.themeColor)
          }
          .fadeInSlide(delay: 0.4)

          Text("Version \(appVersion)")
            .font(.footnote)
            .foregroundColor(.secondary)
            .frame(maxWidth: .infinity, alignment: .center)
        }
        .frame(maxWidth: 600, alignment: .leading)
        .frame(maxWidth: .infinity)
        .padding(20)
      }
      .navigationTitle("About")
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .topBarLeading) {
          Button("Close", systemImage: "xmark") { dismiss() }
        }
      }
    }
  }

  private var appVersion: String {
    let version = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "–"
    let build = Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? "–"
    return "\(version) (\(build))"
  }

  private func aboutLink(_ title: String, systemImage: String, url: URL) -> some View {
    Link(destination: url) {
      HStack {
        Label(title, systemImage: systemImage)
        Spacer()
        Image(systemName: "arrow.up.right")
          .font(.footnote)
          .foregroundColor(.secondary)
      }
      .padding(14)
      .background(
        RoundedRectangle(cornerRadius: 12, style: .continuous)
          .fill(Color(.secondarySystemBackground))
      )
    }
    .tint(themeManager.themeColor)
  }
}

#Preview {
  SupportView(isAppInstallationBlocked: false)
    .environmentObject(ThemeManager.shared)
}
