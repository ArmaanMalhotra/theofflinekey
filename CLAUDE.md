# CLAUDE.md

Read [AGENTS.md](AGENTS.md) first. It covers code style, the fork rules and identifiers.

The project owner is not a programmer. When finishing work:
- Explain in plain language what changed and what they need to do (if anything).
- Say whether you actually built or tested the change. If Xcode wasn't available, or something
  needs a real iPhone (Screen Time, NFC), say so explicitly.
- Shipping steps live in docs/ios/LAUNCH_GUIDE.md and appstore/. Keep them in sync with code changes:
  new extensions need new Family Controls requests, and new data collection changes the privacy label.
