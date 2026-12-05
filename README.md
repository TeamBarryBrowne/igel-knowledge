# 🦔 IGEL Knowledge

Search **IGEL OS 12**, **IGEL UMS 12** and **IGEL Cloud Gateway** known issues and documented fixes alongside the OS/UMS release timeline, feature slideshows, feeds and JSON API.

🌐 **https://igel.graa.dev**

## ✨ Features

- **[Issue search](https://igel.graa.dev/issues.html)**: paste a symptom or component and use the filter buttons for product, release and known/fixed. Choose **Include security fixes** for package patches and CVE searches. Each entry links to IGEL’s notes for the selected release; absence from a later release is never treated as a fix.

- 🏷️ **Latest**: cards for the newest IGEL OS, IGEL OS LTS and UMS release. These releases are also marked LATEST on the timeline and in search.
- 🎞️ **Highlights**: a slideshow per feature release that covers what changed, why it matters, and how to enable it (UMS profile paths, IMI REST API, PowerShell, IGEL OS shell). Each slide links to its source.
- 🗓️ **Timeline**: every OS and UMS 12 release, one year at a time (year tabs, or all years), with hotfix (PR) builds folded under their release, stats and a support-status toggle.
- 🛟 **Support**: end-of-support status for each generation and release line, with alerts on the home page when a generation is nearing or past its end of maintenance.
- 🔎 **Search**: from the release pages press <kbd>/</kbd> or <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>K</kbd>, then <kbd>↑</kbd>/<kbd>↓</kbd> and <kbd>Enter</kbd>. <kbd>Esc</kbd> closes it. It searches issues, releases, slides and registry keys.
- 🔌 **API**: static JSON plus RSS and JSON Feed. See [the API page](https://igel.graa.dev/api.html) for curl and PowerShell examples.
- 🌗 Dark and light themes.
- 🖼️ **Link previews**: Open Graph / Twitter card tags and a preview image (`site/og.png`, rendered from `scripts/og-card.html`).
- 🤖 **Auto-refresh**: a daily workflow picks up new releases and redeploys the site.
- ✍️ **Copilot slide drafts**: a weekly workflow opens an issue per new feature release and assigns it to Copilot coding agent, which opens a PR with the slideshow.

## 🔌 API

| Endpoint | Contents |
| --- | --- |
| `/api/releases.json` | All releases (OS + UMS) |
| `/api/issues.json` | Known issues and documented fixes, release references, source URLs and search enrichment |
| `/api/os.json`, `/api/ums.json` | Per product |
| `/api/latest.json` | 🏷️ Latest IGEL OS, IGEL OS LTS and UMS (`os`, `osLts`, `ums`) |
| `/api/featured.json` | Curated slides |
| `/api/support.json` | 🛟 Lifecycle policy, generations and release-line statuses |
| `/feed.xml`, `/feed.json` | RSS 2.0 / JSON Feed |

Every release also has `latest` (newest non-LTS OS / newest UMS) and `latestLts` (newest OS LTS) booleans, plus `support: {line, status[, eos]}`.

> ℹ️ IGEL publishes per-version end dates only for whole generations (OS 11, UMS 6), not for 12.x builds. Line statuses (`current`, `lts`, `maintained`, `superseded`) and the LTS end date are **derived** from IGEL's [product lifecycle](https://kb.igel.com/en/igel-product-information/current/igel-product-lifecycle) rules and the release history.

```powershell
(Invoke-RestMethod https://igel.graa.dev/api/latest.json).os
```

## 🐳 Self-hosted (Docker)

```sh
docker run -d -p 8080:8080 ghcr.io/erikgraa/igel-knowledge:stable
```

```yaml
services:
  igel-knowledge:
    image: ghcr.io/erikgraa/igel-knowledge:stable
    ports:
      - "8080:8080"
    restart: unless-stopped
```

| Tag | Built from |
| --- | --- |
| `stable`, `0.6.0`, `0.6` | Release tags (`v*`) |
| `latest`, `sha-<commit>` | `main`; refreshed with the data |

The image is based on unprivileged nginx-alpine. It runs as non-root on port 8080 and has a `/healthz` endpoint.

## 🛠️ Local build

Requires Python 3.10+ and no packages.

```sh
python scripts/update_data.py     # fetch new OS/UMS release dates into json/
python scripts/build.py           # generate site/data.js, feeds and api/
python scripts/issues.py          # refresh issue index from official version-specific notes
python -m http.server -d site     # http://localhost:8000
```

The base URL used for feed links defaults to `https://igel.graa.dev/`. Override it with `--base-url` or the `SITE_URL` env var or repository variable.

## 🔄 How it stays up to date

`.github/workflows/pages.yml` runs daily and on demand. It refreshes `json/os-dates.json` and `json/ums-dates.json`, rebuilds, commits only when something changed, deploys Pages and publishes `:latest`.

New releases appear on the timeline and in the feeds automatically.

**Weekly knowledge refresh.** On Monday at 05:17 UTC (and on manual dispatch), the same pipeline revisits OS changelogs and version-specific UMS and Cloud Gateway notes. For Readme-only releases it checks the version and excludes cumulative history. Only documented known product problems receive search enrichment (headline, terminology aliases and identifiers); a routine Linux security update alone is not a known bug. Fixes stay searchable as original release-note text, with security fixes hidden by default. Unchanged known issues reuse their enrichment; a failed fetch does not publish a partial replacement. The checked-in snapshot is searchable offline when served locally; official source links require internet access.

In issue results, `12.10.x` means IGEL documented the entry in multiple patch versions on that line, **not** that every build was affected. Open the result for the exact builds and links to their release notes.

Every run also re-reads IGEL's lifecycle page, recomputes latest and support statuses, and redeploys even when no data changed, because statuses depend on today's date. If the lifecycle page changes or can't be parsed, the workflow opens or updates an **"IGEL lifecycle page changed"** issue (label `lifecycle`).

**Weekly slide drafts by Copilot.** `.github/workflows/draft-slides.yml` runs on Mondays at 06:00 UTC and on demand (optionally for one `release` id).
- It finds feature releases from the last 12 months without a slideshow in `json/featured.json`.
- For each, it opens a **"Curate slides for …"** issue (label `curate-slides`) that embeds IGEL's release notes (OS: App Portal changelog; UMS: the KB Readme) and the deck rules (`scripts/curate_slides.py`).
- It assigns the issue to **Copilot coding agent**, which writes the deck, runs the build (`scripts/deck.py` validates it) and opens a pull request for review. Unverified details carry ⚠ notes.
- Open issues are never duplicated; closed ones are only redone when dispatched for that release.

The daily job needs only the built-in `GITHUB_TOKEN`. The weekly job uses `GITHUB_TOKEN` to open issues and the **`COPILOT_ASSIGN_TOKEN`** secret to assign Copilot (GitHub only lets a user token do that). Without the secret, the issues are still opened for a human.

**Data sources**
- IGEL OS: [IGEL App Portal](https://app.igel.com/) (`base_system`). Dates are build dates.
- UMS: [UMS release notes](https://kb.igel.com/en/universal-management-suite/current/ums-release-notes).
- Cloud Gateway: [ICG release notes](https://kb.igel.com/en/igel-cloud-gateway/current/icg-release-notes). The weekly job checks linked issue sections and version-matched Readmes. Releases without documented issues remain available in the release filter; the OS/UMS feeds are unchanged.

## 🚀 Setup (one-time)

1. **Settings → Pages → Source: GitHub Actions**.
2. **Custom domain**: create a DNS `CNAME` record pointing `igel.graa.dev` to `erikgraa.github.io`. `site/CNAME` is already included. Enable **Enforce HTTPS** once the certificate has been issued.
3. **Settings → Actions → General → Workflow permissions: Read and write**. This lets the daily refresh commit data and open issues.
4. **Copilot drafts**: enable Copilot coding agent for the repository and add a fine-grained PAT (this repo; read/write actions, contents, issues, pull requests) as the `COPILOT_ASSIGN_TOKEN` secret. Approve the workflow runs on Copilot's PRs.
5. After the first image push, set the GHCR package visibility to **Public**.
6. Release: bump `VERSION`, update `CHANGELOG.md`, then `git tag v0.6.0 && git push --tags`.

## 📜 License

[MIT](LICENSE). IGEL is a trademark of IGEL Technology. This is an unofficial community project.
