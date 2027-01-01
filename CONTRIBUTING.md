# Contributing to The Offline Key

For setup help or troubleshooting, start with [SUPPORT.md](SUPPORT.md). To correct or add a language, see
[docs/TRANSLATING.md](docs/TRANSLATING.md).

## Before opening an issue or pull request

- Search open and closed issues and pull requests. Add useful new evidence to an existing report
  instead of opening a duplicate.
- For a substantial feature or refactor, describe the problem and proposed scope in an issue before
  investing in an implementation. Maintainer review time is limited, and proposals may be declined.
- If a fix also applies to upstream [Foqos](https://github.com/foqos-community/foqos), consider
  offering it there too, following that project's contribution rules.
- Keep each contribution focused on one verified problem or agreed feature.

## Verify your contribution

You are responsible for understanding and checking everything you submit, including AI-assisted work.
Do not publish unverified automated audits, speculative optimization batches, or agent experiments.
Keep experiments local until you have reviewed and verified their results.

Bug reports should include observed behavior and steps to reproduce. Performance or memory reports
should include measurements, the device/build used, and a reproducible workload. Explain the user
impact; a code pattern alone does not demonstrate a performance problem. Pull requests should explain
what changed and how you verified the behavior, including any checks you could not run.

## Development checks

**Web app and extension** (`web/`, `extension/`): run `npm test` and `npm run build && npm run e2e` in `web/`. Look at
the change at phone and desktop width, and with the keyboard only. [AGENTS.md](AGENTS.md) has the rules about saved data,
privacy and accessibility.

**iPhone app** (the other folders): follow the repository's Swift conventions, and run `make lint` (or `make lint-fix`)
and `make build`. Without Xcode, `scripts/check-logic.sh` compiles and tests the session logic.

Update documentation when behavior changes, and say what you couldn't check.

Unverified reports, duplicate proposals, and contributions outside the project's scope may be closed
without a detailed review. Contributions do not guarantee a response or acceptance.
