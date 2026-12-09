# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Run details show the workflows version, step turn caps, declared agent image, and shortened observed image digest when available. The run detail API returns the full observed image ID. ([#110](https://github.com/flok-ai/platform-services/issues/110))

### Changed

- Step reports accept an optional Goose stop signal for exhausted credits, authentication failures, turn limits, and context limits. The step and run APIs now return `precondition_failed` and `timed_out` for the former `precondition` and `time-limit` causes. Existing records are migrated to the new names. ([#81](https://github.com/flok-ai/platform-services/issues/81))

## [0.3.1] - 2026-12-08

### Changed

- Protected API routes share one authentication check. Requests with an `Authorization` header use Kubernetes token verification. Requests without one use the signed-in session. Run and transcript reads require a user session, and workflow operations require a verified pod. ([#102](https://github.com/flok-ai/platform-services/pull/102))
- Plans and transcripts are stored as `plan.md` and `transcript.json` in Azure Blob Storage. Existing extensionless blobs must be moved to the new names to remain readable. ([#101](https://github.com/flok-ai/platform-services/pull/101))

### Fixed

- Log the blob path when Azure reports a missing artifact. ([#101](https://github.com/flok-ai/platform-services/pull/101))

### Security

- Upgrade the transitive `tar` dependency used by Nuxt’s file tracer to 8.1.4 to address high-severity audit findings. ([#100](https://github.com/flok-ai/platform-services/pull/100))

## [0.3.0] - 2026-12-07

### Added

- Agents can report step outcomes and token usage and upload transcripts. Argo records the final workflow outcome, and reported step costs contribute to the run total. ([#72](https://github.com/flok-ai/platform-services/pull/72), [#73](https://github.com/flok-ai/platform-services/pull/73))
- GitHub sign-in for allowlisted viewers, with authenticated APIs for listing runs, reading run details and steps, and retrieving uploaded transcripts. ([#78](https://github.com/flok-ai/platform-services/pull/78), [#90](https://github.com/flok-ai/platform-services/pull/90), [#92](https://github.com/flok-ai/platform-services/pull/92))
- A signed-in viewer with a run history, run and step metrics, and on-demand transcript views that pair tool calls with results and provide syntax-highlighted raw JSON. ([#96](https://github.com/flok-ai/platform-services/pull/96), [#97](https://github.com/flok-ai/platform-services/pull/97), [#99](https://github.com/flok-ai/platform-services/pull/99))
- Git version tags publish a release image to Azure Container Registry using the image already built for the tagged commit.
- Pricing for Anthropic Claude Sonnet 5. ([#79](https://github.com/flok-ai/platform-services/pull/79))

### Changed

- **Breaking for workflow callers.** Artifact API authentication now uses projected Kubernetes ServiceAccount tokens in place of HMAC step tokens. Foreman registers runs, and agent pods establish their step identity through the API. ([#70](https://github.com/flok-ai/platform-services/pull/70))
- The docs site moved to the flok-ai organization and now generates its HTTP reference from the OpenAPI contract. The code reference includes frontend transcript utilities, and server reference URLs now include a `server/` segment. ([#54](https://github.com/flok-ai/platform-services/pull/54), [#88](https://github.com/flok-ai/platform-services/pull/88), [#97](https://github.com/flok-ai/platform-services/pull/97))
- CI coverage now includes PostgreSQL integration tests. ([#61](https://github.com/flok-ai/platform-services/pull/61), [#63](https://github.com/flok-ai/platform-services/pull/63))

### Fixed

- Count cache writes as part of input tokens when estimating run costs. ([#75](https://github.com/flok-ai/platform-services/pull/75))

## [0.2.0] - 2026-11-20

Relicensed for the move to [flok](https://github.com/flok-ai).

### Changed

- License changed from MIT to the GNU Affero General Public License v3.0 only (AGPL-3.0-only). Copies, modified versions and network deployments must keep the attribution in `NOTICE`. Versions up to and including 0.1.0 remain MIT.

### Added

- `NOTICE` with the attribution term, `REUSE.toml` and `CONTRIBUTING.md`.

## [0.1.0] - 2026-11-20

Initial release: the trusted platform API for runs and artifacts, deployed on AKS.

### Added

- CI with lint, dependency audit and verification ([#4](https://github.com/julie-ng/ai-native-sdlc-platform-services/pull/4), [#50](https://github.com/julie-ng/ai-native-sdlc-platform-services/pull/50)).
- Artifact API: register, upload and download artifacts through short-lived user delegation SAS URLs, backed by PostgreSQL ([#14](https://github.com/julie-ng/ai-native-sdlc-platform-services/pull/14), [#18](https://github.com/julie-ng/ai-native-sdlc-platform-services/pull/18), [#32](https://github.com/julie-ng/ai-native-sdlc-platform-services/pull/32)).
- Structured logging and a `/readyz` endpoint ([#26](https://github.com/julie-ng/ai-native-sdlc-platform-services/pull/26)).
- API documentation: JSDoc/TypeDoc and a docs site on GitHub Pages ([#23](https://github.com/julie-ng/ai-native-sdlc-platform-services/pull/23), [#25](https://github.com/julie-ng/ai-native-sdlc-platform-services/pull/25), [#30](https://github.com/julie-ng/ai-native-sdlc-platform-services/pull/30)).
- HMAC step tokens for callers, expiring after 15 minutes as a cost cap ([#43](https://github.com/julie-ng/ai-native-sdlc-platform-services/pull/43)).
- Static tests that every route requires its authentication guard ([#46](https://github.com/julie-ng/ai-native-sdlc-platform-services/pull/46)).
- Entra authentication to PostgreSQL with a workload identity token; migrations at startup ([#47](https://github.com/julie-ng/ai-native-sdlc-platform-services/pull/47)).
- Kubernetes deployment and CI publishing to the registry ([#49](https://github.com/julie-ng/ai-native-sdlc-platform-services/pull/49)).

### Changed

- Tests run on Vitest ([#17](https://github.com/julie-ng/ai-native-sdlc-platform-services/pull/17)).
- Removed the service layer in favor of explicit guards and plain functions ([#34](https://github.com/julie-ng/ai-native-sdlc-platform-services/pull/34)).

[0.3.1]: https://github.com/flok-ai/platform-services/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/flok-ai/platform-services/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/julie-ng/ai-native-sdlc-platform-services/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/julie-ng/ai-native-sdlc-platform-services/releases/tag/v0.1.0
