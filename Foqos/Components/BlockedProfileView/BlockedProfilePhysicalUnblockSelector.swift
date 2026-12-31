import SwiftUI

struct BlockedProfilePhysicalUnblockSelector: View {
  @EnvironmentObject private var themeManager: ThemeManager

  @ScaledMetric(relativeTo: .body) private var columnHeaderMinHeight: CGFloat = 40
  @ScaledMetric(relativeTo: .caption2) private var columnDescriptionMinHeight: CGFloat = 50

  @Binding var physicalUnblockItems: [PhysicalUnblockItem]
  var disabled: Bool = false
  var disabledText: String?
  var profileName: String = ""

  @State private var showingQRCodeScanner = false
  @State private var showingAddCodeOptions = false
  @State private var printedKeyFile: PrintedKeyFile?
  @State private var showingRenamePrompt = false
  @State private var showingError = false
  @State private var errorMessage = ""
  @State private var renameItemName = ""
  @State private var renameItemID: UUID?

  private let physicalReader = PhysicalReader()

  private var nfcItems: [PhysicalUnblockItem] {
    physicalUnblockItems.filter { $0.type == .nfc }
  }

  private var qrItems: [PhysicalUnblockItem] {
    physicalUnblockItems.filter { $0.type == .qrCode }
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      HStack(alignment: .top, spacing: 12) {
        physicalUnblockColumn(
          title: "NFC Tags",
          description: "Add NFC tags that can unlock this profile while a session is active.",
          systemImage: "wave.3.right.circle.fill",
          assetImage: "NFCStickerLogo",
          items: nfcItems,
          emptyButtonTitle: "Set",
          addButtonTitle: "Add Tag",
          onAdd: addNFCTag
        )

        physicalUnblockColumn(
          title: "QR/Barcode",
          description:
            "Add QR codes or barcodes that can unlock this profile while a session is active.",
          systemImage: "qrcode.viewfinder",
          assetImage: "QRStickerLogo",
          items: qrItems,
          emptyButtonTitle: "Set",
          addButtonTitle: "Add Code",
          onAdd: { showingAddCodeOptions = true }
        )
      }.padding(0)

      if let disabledText = disabledText, disabled {
        Text(disabledText)
          .foregroundStyle(.red)
          .font(.caption)
      }
    }
    .background(
      TextFieldAlert(
        isPresented: $showingRenamePrompt,
        title: "Rename Item",
        message: nil,
        text: $renameItemName,
        placeholder: "Item Name",
        confirmTitle: "Save",
        cancelTitle: "Cancel",
        onConfirm: { _ in
          applyRename()
        }
      )
    )
    .alert("Error", isPresented: $showingError) {
      Button("OK") {}
    } message: {
      Text(errorMessage)
    }
    .confirmationDialog("Add a code", isPresented: $showingAddCodeOptions) {
      Button("Scan a Code") { showingQRCodeScanner = true }
      Button("Print a New Key") { addPrintedKey() }
      Button("Cancel", role: .cancel) {}
    } message: {
      Text("Scan a QR code or barcode you already have, or make a new key to print on paper.")
    }
    .sheet(item: $printedKeyFile) { file in
      PrintedKeyShareView(file: file)
    }
    .sheet(isPresented: $showingQRCodeScanner) {
      BlockingStrategyActionView(
        customView: physicalReader.readQRCode(
          onSuccess: { codeValue in
            showingQRCodeScanner = false
            addItem(codeValue: codeValue, type: .qrCode)
          },
          onFailure: { _ in
            showingQRCodeScanner = false
            showError("Failed to read QR code, please try again or use a different code.")
          }
        )
      )
    }
  }

  @ViewBuilder
  private func physicalUnblockColumn(
    title: String,
    description: String,
    systemImage: String,
    assetImage: String? = nil,
    items: [PhysicalUnblockItem],
    emptyButtonTitle: String,
    addButtonTitle: String,
    onAdd: @escaping () -> Void
  ) -> some View {
    VStack(spacing: 16) {
      VStack(spacing: 10) {
        if let assetImage = assetImage {
          Image(assetImage)
            .resizable()
            .scaledToFit()
            .frame(width: 34, height: 34)
        } else {
          Image(systemName: systemImage)
            .font(.title2)
            .foregroundColor(.gray)
        }

        HStack(spacing: 6) {
          Text(title)
            .font(.subheadline)
            .fontWeight(.medium)
            .foregroundColor(.primary)

          if !items.isEmpty {
            Image(systemName: "checkmark.circle.fill")
              .foregroundColor(themeManager.themeColor)
              .font(.caption)
          }
        }
      }
      .frame(minHeight: columnHeaderMinHeight)

      VStack(spacing: 8) {
        Text(description)
          .font(.caption2)
          .foregroundColor(.secondary)
          .multilineTextAlignment(.center)
          .fixedSize(horizontal: false, vertical: true)
      }
      .frame(minHeight: columnDescriptionMinHeight, alignment: .center)

      VStack(spacing: 10) {
        if items.isEmpty {
          addButton(title: emptyButtonTitle, action: onAdd)
        } else {
          ForEach(items) { item in
            physicalUnblockItemRow(item: item)
          }

          addButton(title: addButtonTitle, action: onAdd)
        }
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
    .padding(.top, 12)
    .padding(.bottom, 8)
    .opacity(disabled ? 0.5 : 1)
  }

  @ViewBuilder
  private func physicalUnblockItemRow(item: PhysicalUnblockItem) -> some View {
    HStack(spacing: 10) {
      VStack(alignment: .leading, spacing: 2) {
        Text(item.name)
          .font(.subheadline)
          .foregroundStyle(.primary)
          .lineLimit(1)

        Text(shortCodeValue(item.codeValue))
          .font(.caption2)
          .foregroundStyle(.secondary)
          .lineLimit(1)
      }

      Spacer(minLength: 8)

      Menu {
        Button {
          renameItemName = item.name
          renameItemID = item.id
          showingRenamePrompt = true
        } label: {
          Label("Rename", systemImage: "pencil")
        }

        Button(role: .destructive) {
          removeItem(item.id)
        } label: {
          Label("Delete", systemImage: "trash")
        }
      } label: {
        Image(systemName: "ellipsis.circle")
          .font(.title3)
          .foregroundStyle(themeManager.themeColor)
      }
      .disabled(disabled)
    }
    .padding(.horizontal, 14)
    .padding(.vertical, 10)
    .frame(maxWidth: .infinity)
    .background(
      RoundedRectangle(cornerRadius: 16)
        .fill(.thinMaterial)
        .overlay(
          RoundedRectangle(cornerRadius: 16)
            .stroke(Color.primary.opacity(0.2), lineWidth: 1)
        )
    )
  }

  @ViewBuilder
  private func addButton(title: String, action: @escaping () -> Void) -> some View {
    Button(action: action) {
      HStack(spacing: 8) {
        Image(systemName: "plus")
          .font(.system(size: 16, weight: .medium))
        Text(title)
          .fontWeight(.semibold)
          .font(.subheadline)
      }
      .frame(maxWidth: .infinity)
      .padding(.vertical, 12)
      .background(
        RoundedRectangle(cornerRadius: 16)
          .fill(.thinMaterial)
          .overlay(
            RoundedRectangle(cornerRadius: 16)
              .stroke(Color.primary.opacity(0.2), lineWidth: 1)
          )
      )
    }
    .buttonStyle(.plain)
    .foregroundStyle(disabled ? .secondary : .primary)
    .disabled(disabled)
  }

  private func addNFCTag() {
    physicalReader.readNFCTag(
      onSuccess: { codeValue in
        addItem(codeValue: codeValue, type: .nfc)
      }
    )
  }

  private func addItem(codeValue: String, type: PhysicalUnblockItem.PhysicalUnblockType) {
    let normalizedCodeValue = PhysicalUnblockItem.normalizedCodeValue(codeValue, type: type)

    guard !normalizedCodeValue.isEmpty else {
      showError("The scanned code was empty.")
      return
    }

    guard
      !physicalUnblockItems.contains(where: {
        $0.type == type && $0.codeValue == normalizedCodeValue
      })
    else {
      showError("That \(type.displayName.lowercased()) is already in this list.")
      return
    }

    physicalUnblockItems.append(
      PhysicalUnblockItem(
        name: defaultName(for: type),
        type: type,
        codeValue: normalizedCodeValue
      )
    )
  }

  private func addPrintedKey() {
    let code = KeySheet.makeKeyCode()
    let name = profileName.trimmingCharacters(in: .whitespacesAndNewlines)
    let title = name.isEmpty ? "This profile" : name
    guard let pdf = KeySheet.pdf(profileName: title, code: code) else {
      showError("Couldn't make the key sheet. Please try again.")
      return
    }

    let safeName = title.components(separatedBy: CharacterSet(charactersIn: "/\\:")).joined()
    let url = FileManager.default.temporaryDirectory
      .appendingPathComponent("Offline Key - \(safeName).pdf")
    do {
      try pdf.write(to: url, options: .atomic)
    } catch {
      showError("Couldn't save the key sheet. Please try again.")
      return
    }

    let printedCount = qrItems.filter { KeySheet.isKeySheetCode($0.codeValue) }.count
    physicalUnblockItems.append(
      PhysicalUnblockItem(name: "Printed key \(printedCount + 1)", type: .qrCode, codeValue: code)
    )
    printedKeyFile = PrintedKeyFile(url: url, profileName: title)
  }

  private func removeItem(_ id: UUID) {
    physicalUnblockItems.removeAll { $0.id == id }
  }

  private func applyRename() {
    guard let renameItemID,
      let itemIndex = physicalUnblockItems.firstIndex(where: { $0.id == renameItemID })
    else {
      return
    }

    let trimmedName = renameItemName.trimmingCharacters(in: .whitespacesAndNewlines)
    physicalUnblockItems[itemIndex].name =
      trimmedName.isEmpty ? physicalUnblockItems[itemIndex].type.displayName : trimmedName

    self.renameItemID = nil
  }

  private func defaultName(for type: PhysicalUnblockItem.PhysicalUnblockType) -> String {
    let nextIndex = physicalUnblockItems.filter { $0.type == type }.count + 1
    return "\(type.displayName) \(nextIndex)"
  }

  private func shortCodeValue(_ codeValue: String) -> String {
    guard codeValue.count > 28 else { return codeValue }

    let prefix = codeValue.prefix(12)
    let suffix = codeValue.suffix(8)
    return "\(prefix)...\(suffix)"
  }

  private func showError(_ message: String) {
    errorMessage = message
    showingError = true
  }
}

private struct PrintedKeyFile: Identifiable {
  let id = UUID()
  let url: URL
  let profileName: String
}

private struct PrintedKeyShareView: View {
  @Environment(\.dismiss) private var dismiss
  @EnvironmentObject private var themeManager: ThemeManager

  let file: PrintedKeyFile

  var body: some View {
    NavigationStack {
      VStack(spacing: 20) {
        Image(systemName: "printer")
          .font(.system(size: 44))
          .foregroundStyle(themeManager.themeColor)
          .accessibilityHidden(true)

        Text("Your new key is ready")
          .font(.title2)
          .fontWeight(.semibold)

        Text(
          "The sheet has four copies of the same code. Print it, cut out the cards and keep them "
            + "out of reach. Save the profile to start using this key."
        )
        .font(.body)
        .multilineTextAlignment(.center)
        .foregroundStyle(.secondary)
        .fixedSize(horizontal: false, vertical: true)

        ShareLink(item: file.url, preview: SharePreview("Offline Key – \(file.profileName)")) {
          Label("Print or Share Key Sheet", systemImage: "square.and.arrow.up")
            .frame(maxWidth: .infinity)
            .padding()
            .background(themeManager.themeColor)
            .foregroundStyle(.white)
            .clipShape(RoundedRectangle(cornerRadius: 10))
        }
      }
      .padding()
      .toolbar {
        ToolbarItem(placement: .confirmationAction) {
          Button("Done") { dismiss() }
        }
      }
    }
    .presentationDetents([.medium])
  }
}

#Preview {
  @Previewable @State var physicalUnblockItems: [PhysicalUnblockItem] = [
    PhysicalUnblockItem(name: "Tag 1", type: .nfc, codeValue: "04AABBCC11223344"),
    PhysicalUnblockItem(
      name: "Tag 2", type: .nfc, codeValue: "https://theofflinekey.com/profile/tag-2"),
    PhysicalUnblockItem(
      name: "Office QR", type: .qrCode, codeValue: "https://theofflinekey.com/profile/office"),
  ]

  NavigationStack {
    Form {
      BlockedProfilePhysicalUnblockSelector(
        physicalUnblockItems: $physicalUnblockItems
      )
    }
  }
  .environmentObject(ThemeManager())
}
