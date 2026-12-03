# Changelog

All notable changes to IGEL Notes are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.6.0] - 2026-12-03

### Added

- Feature slideshows for IGEL OS 12.10.0 and 12.9.0 and for UMS 12.15.100 and 12.14.100.
  - Each deck opens with a headlines slide, and each slide covers what changed, why it matters, enablement snippets (UMS paths, IMI REST API, PowerShell, IGEL OS shell), tidbits and source links.
  - Slides can be deep-linked with `#release/slide`.
- Two-lane OS/UMS timeline with stats, filters and a year-by-year list covering every IGEL OS 12 and UMS 12 release.
- Search on every page. <kbd>/</kbd> or <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>K</kbd> opens it, <kbd>↑</kbd>/<kbd>↓</kbd> moves, <kbd>Enter</kbd> opens a result and <kbd>Esc</kbd> closes it. It covers releases, slide titles, areas and registry keys.
- API page with curl and PowerShell examples and copy buttons for `releases`, `os`, `ums`, `latest` and `featured`, `feed.xml` and `feed.json`.
- RSS 2.0 and JSON Feed 1.1 feeds, plus static JSON API under `/api/`.
- Daily GitHub Actions refresh of OS and UMS release dates.
  - It commits only when something changed and then redeploys Pages.
  - It opens "Curate slides for …" issues for new feature releases.
  - It uses only `GITHUB_TOKEN`.
- Docker image (`ghcr.io/erikgraa/igel-releases`) built on unprivileged nginx-alpine. It is tagged `latest` from `main`, and `X.Y.Z`, `X.Y` and `stable` from release tags.
- Custom domain `igel.graa.dev`, and a configurable base URL (`--base-url` / `SITE_URL`).
- Version shown in the footer, dark/light theme, a themed 404 page, and a logo that links home.
- Explicit "latest" releases.
  - A "Latest releases" strip on the home page shows IGEL OS, IGEL OS LTS and UMS cards.
  - The timeline adds LATEST / LATEST LTS badges and a ringed dot, and search results show the same badges.
  - The API adds `latest` / `latestLts` fields on every release, and `data.js` gains a `latest` map.
- New release-notes-reader hedgehog icon.
- Support and end-of-support data.
  - A new Support page shows generation cards (OS 12, UMS 12, OS 11, UMS 6), release-line statuses (current, LTS, maintained, superseded), activity bars, the estimated LTS end and the lifecycle policy with its source.
  - The home page shows end-of-maintenance alerts, status pills on featured releases and a Support panel per deck.
  - The timeline gains a support-status toggle, and search covers support lines and generations.
  - New `/api/support.json`, and every release gains a `support` field.
  - The daily workflow re-reads IGEL's lifecycle page, redeploys daily so date-based statuses stay current, and opens a deduplicated "IGEL lifecycle page changed" issue when the page changes or can't be parsed.

### Changed

- `latest.os` is now the newest non-LTS IGEL OS build. The LTS build stays in `osLts`.
- The footer version is a single link, "IGEL Notes v0.6.0", that opens the changelog.

[Unreleased]: https://github.com/erikgraa/igel-releases/compare/v0.6.0...HEAD
[0.6.0]: https://github.com/erikgraa/igel-releases/releases/tag/v0.6.0
