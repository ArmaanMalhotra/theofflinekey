import SwiftUI

struct HomeHeaderView: View {
  let onSupportTapped: () -> Void
  let onSettingsTapped: () -> Void
  var showsSupportTitle = true
  var titleFont: Font = .largeTitle

  var body: some View {
    HStack(alignment: .center) {
      AppTitle(font: titleFont)
        .lineLimit(1)
        .minimumScaleFactor(0.6)
      Spacer()
      HStack(spacing: 8) {
        RoundedButton(
          showsSupportTitle ? "About" : "",
          action: onSupportTapped,
          imageName: "SupportStickerLogo"
        )
        .accessibilityLabel("About")
        RoundedButton("", action: onSettingsTapped, iconName: "gear")
          .accessibilityLabel("Settings")
      }
    }
    .padding(.trailing, 16)
    .padding(.top, 16)
  }
}

#Preview {
  HomeHeaderView(onSupportTapped: {}, onSettingsTapped: {})
}

#Preview("Sidebar") {
  HomeHeaderView(
    onSupportTapped: {}, onSettingsTapped: {}, showsSupportTitle: false, titleFont: .title2
  )
  .frame(width: 280)
}
