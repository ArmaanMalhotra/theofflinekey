# Device verification and release checklist

This fork is archived. These steps remain unverified. The website and App Store materials are drafts.

## Build prerequisites

1. Install Xcode and select the iOS toolchain. Review the [build instructions](../README.md#building) and targets in `foqos.xcodeproj`.
2. Configure a development team and provisioning profiles with Family Controls for the app and its extensions. Use `scripts/set-team-id.sh` to update the team ID consistently.
3. Review bundle IDs, App Groups, associated domains and entitlements together. The domain in the source is a placeholder. Use a domain under the developer’s control before writing persistent links to tags.
4. Run `make lint`, `make build` and `make test`. Install the **foqos** scheme on a physical iPhone for NFC and Screen Time checks.

## Test matrix

| Workflow | Expected behaviour |
|---|---|
| NFC or QR session | The chosen apps are shielded after the first scan. An approved item ends the session. |
| Restricted profile | A link that fails the approved-item check leaves the session active. |
| Timer and schedule | The shield changes at the intended time and survives a relaunch. |
| Pause and resume | The shield returns when the break ends. The session record includes the break. |
| Widget and Shortcuts | The state agrees with the main app after each action. |

Record device, build, OS version and observed results for each case. Verify permissions and recovery separately. See [testing notes](testing/).

## Distribution dependencies

- Verify the identity, name and App Store listing. Preserve upstream licence notices and review the [changes since Foqos](../README.md#differences-from-upstream-foqos).
- Confirm distribution entitlements for every target. Prepare the privacy answers, review notes, screenshots and demonstration recording in [appstore/](../appstore/).
- Replace placeholder team, domain and App Store values. Rebuild the [website](../website/) with `scripts/build-website.py` and check HTTPS and associated-domain routing.
- After hardware checks, validate the signed archive through TestFlight before considering a public release.

## Upstream changes

Review upstream changes on a separate branch and repeat the device test matrix. Keep target names stable so future code comparisons stay readable.
