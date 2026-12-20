#!/bin/bash
# Compile and test the app's core logic on a Mac WITHOUT Xcode (Command Line Tools only).
#
#   scripts/check-logic.sh          build and run the ported tests
#   scripts/check-logic.sh --list   print which app files and tests are covered
#
# How it works:
# - scripts/logic-check/stubs/ holds small stand-ins for the iPhone-only frameworks
#   (FamilyControls, ManagedSettings, DeviceActivity, WidgetKit, SwiftData) and for XCTest.
# - The app files listed in scripts/logic-check/app-sources.txt are copied to a build folder,
#   lightly rewritten (SwiftData's @Model/#Predicate macros need Swift 5.9; the Command Line
#   Tools here have 5.8) and compiled as the module `foqos`, exactly as the real tests expect.
# - The test files listed in scripts/logic-check/tests.txt are compiled unchanged against it.
#   Individual tests that can't run on the stand-ins are listed in scripts/logic-check/skip.txt.
#
# A pass here means the logic compiles with Swift 5.8 against stand-ins and the tests pass.
# It does NOT prove the app builds in Xcode, and says nothing about Screen Time or NFC on a phone.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LC="$ROOT/scripts/logic-check"
BUILD="${LOGIC_CHECK_BUILD:-${TMPDIR:-/tmp}/offlinekey-logic-check}"
SDK="$(xcrun --show-sdk-path)"
TARGET="$(uname -m)-apple-macos13.0"
SWIFTC=(xcrun swiftc -sdk "$SDK" -target "$TARGET" -swift-version 5 -suppress-warnings -wmo)

read_list() { { /usr/bin/grep -vE "^\s*(#|$)" "$1" || true; } | sed -E "s/[[:space:]]+#.*$//"; }

if [[ "${1:-}" == "--list" ]]; then
  echo "App files compiled:"; read_list "$LC/app-sources.txt" | sed 's/^/  /'
  echo "Test files run:"; read_list "$LC/tests.txt" | sed 's/^/  /'
  echo "Skipped tests:"; read_list "$LC/skip.txt" | sed 's/^/  /'
  exit 0
fi

rm -rf "$BUILD"
mkdir -p "$BUILD/src" "$BUILD/tests" "$BUILD/mods"

echo "==> Building framework stand-ins"
# SwiftData's stand-in is built as SwiftDataStub because macOS 15 ships a real SwiftData.
for mod in ManagedSettings FamilyControls DeviceActivity WidgetKit SwiftDataStub XCTest; do
  "${SWIFTC[@]}" -parse-as-library -emit-library -static -module-name "$mod" \
    -I "$BUILD/mods" -emit-module -emit-module-path "$BUILD/mods/$mod.swiftmodule" \
    -o "$BUILD/mods/lib$mod.a" "$LC/stubs/$mod.swift"
done

# Rewrite SwiftData macro syntax into plain Swift that the stand-in understands.
rewrite() {
  perl -0pe '
    s/\@Model\s*\n(\s*(?:final\s+)?class\s+\w+)\s*\{/$1: PersistentModel {/g;
    s/\@Attribute\([^)]*\)\s*//g;
    s/\@Relationship(\([^)]*\))?\s*//g;
    s/\@Transient\s*//g;
    s/#Predicate/Predicate/g;
    s/^import SwiftData$/import SwiftDataStub/mg;
    s/\bSortDescriptor\b/SDSortDescriptor/g;
    s/,(\s*\n\s*\))/$1/g;  # trailing commas in calls need Swift 6.1
  ' "$1" > "$2"
}

echo "==> Compiling app logic"
app_files=()
while read -r f; do
  out="$BUILD/src/$(echo "$f" | tr '/' '_')"
  rewrite "$ROOT/$f" "$out"
  app_files+=("$out")
done < <(read_list "$LC/app-sources.txt")
app_files+=("$LC/app-shims.swift")
"${SWIFTC[@]}" -parse-as-library -emit-library -static -enable-testing -module-name foqos \
  -I "$BUILD/mods" -emit-module -emit-module-path "$BUILD/mods/foqos.swiftmodule" \
  -o "$BUILD/mods/libfoqos.a" "${app_files[@]}"

echo "==> Compiling tests"
test_files=()
while read -r f; do
  out="$BUILD/tests/$(basename "$f")"
  rewrite "$ROOT/$f" "$out"
  test_files+=("$out")
done < <(read_list "$LC/tests.txt")

# Remove skipped test methods from the copies, so code they need doesn't have to compile.
skips="$(read_list "$LC/skip.txt" | tr '\n' ' ')"
removed=0
for entry in $skips; do
  method="${entry#*.}"
  for f in "${test_files[@]}"; do
    if /usr/bin/grep -qE "^  (@MainActor )?func $method\(" "$f"; then
      M="$method" perl -0pi -e 's/\n  (?:\@MainActor )?func \Q$ENV{M}\E\(.*?\n  \}\n/\n/s' "$f"
      removed=$((removed + 1))
    fi
  done
done

# Generate a runner that calls every `func test...()` in the listed files.
runner="$BUILD/tests/_Runner.swift"
{
  echo 'import Foundation'
  echo 'import XCTest'
  echo '@main enum LogicCheckRunner {'
  echo '  @MainActor static func main() async {'
  echo "    var passed = 0, failed = 0, skipped = $removed"
  echo '    func record(_ name: String, _ before: Int) {'
  echo '      if xctFailures.count == before { passed += 1 } else { failed += 1; print("FAIL \(name)") }'
  echo '    }'
  for f in "${test_files[@]}"; do
    awk '
      /^(final )?class [A-Za-z0-9_]+[ :]/ { match($0, /class [A-Za-z0-9_]+/); cls = substr($0, RSTART+6, RLENGTH-6) }
      /^  (@MainActor )?func test[A-Za-z0-9_]*\(\)/ { match($0, /func test[A-Za-z0-9_]*/); print cls "." substr($0, RSTART+5, RLENGTH-5) }
    ' "$f"
  done | while IFS=. read -r cls method; do
    if [[ " $skips " == *" $cls.$method "* ]]; then
      echo "    skipped += 1"
      continue
    fi
    cat <<EOF
    do {
      let before = xctFailures.count
      xctCurrentTest = "$cls.$method"
      let t = $cls()
      do {
        try t.setUpWithError()
        try await t.$method()
        try t.tearDownWithError()
      } catch is XCTSkip {
        skipped += 1; xctFailures.removeLast(xctFailures.count - before)
      } catch {
        XCTFail("threw \\(error)")
      }
      record("$cls.$method", before)
    }
EOF
  done
  echo '    for f in xctFailures { print("  " + f) }'
  echo '    print("check-logic: \(passed) passed, \(failed) failed, \(skipped) skipped")'
  echo '    exit(failed == 0 ? 0 : 1)'
  echo '  }'
  echo '}'
} > "$runner"

"${SWIFTC[@]}" -parse-as-library -I "$BUILD/mods" -L "$BUILD/mods" \
  -lfoqos -lXCTest -lSwiftDataStub -lWidgetKit -lDeviceActivity -lFamilyControls -lManagedSettings \
  -o "$BUILD/run-tests" "${test_files[@]}" "$LC/test-shims.swift" "$runner"

echo "==> Running tests"
"$BUILD/run-tests"
