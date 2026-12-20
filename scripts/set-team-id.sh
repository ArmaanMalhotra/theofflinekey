#!/usr/bin/env bash
# Sets your Apple Developer Team ID everywhere it's needed:
#   - every target's DEVELOPMENT_TEAM in the Xcode project (for code signing)
#   - the website's apple-app-site-association file (so NFC tags / QR links open the app)
#
# Find your Team ID at https://developer.apple.com/account -> Membership details.
# Usage: scripts/set-team-id.sh ABCDE12345
set -euo pipefail

team_id="${1:-}"
if [[ ! "$team_id" =~ ^[A-Z0-9]{10}$ ]]; then
  echo "Usage: $0 TEAMID   (10 characters, capital letters and digits, e.g. ABCDE12345)" >&2
  exit 1
fi

repo_root="$(cd "$(dirname "$0")/.." && pwd)"
pbxproj="$repo_root/foqos.xcodeproj/project.pbxproj"
aasa="$repo_root/website/.well-known/apple-app-site-association"

# Replace an empty team or any previous 10-character team ID.
sed -i '' -E "s/DEVELOPMENT_TEAM = (\"\"|[A-Z0-9]{10});/DEVELOPMENT_TEAM = $team_id;/g" "$pbxproj"
sed -i '' -E "s/\"(YOUR_TEAM_ID|[A-Z0-9]{10})\.com\.theofflinekey\.app\"/\"$team_id.com.theofflinekey.app\"/g" "$aasa"

plutil -lint "$pbxproj" >/dev/null
echo "Team ID set to $team_id in:"
echo "  - $(grep -c "DEVELOPMENT_TEAM = $team_id;" "$pbxproj") build configurations in foqos.xcodeproj"
echo "  - website/.well-known/apple-app-site-association"
