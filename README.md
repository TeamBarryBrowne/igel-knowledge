# 🦔 IGEL Notes

What's new in **IGEL OS 12** and **IGEL UMS 12**: feature slideshows, a release timeline, feeds and a JSON API.

🌐 **https://igel.graa.dev**

## ✨ Features

- 🏷️ **Latest**: cards for the newest IGEL OS, IGEL OS LTS and UMS release. These releases are also marked LATEST on the timeline and in search.
- 🎞️ **Highlights**: a slideshow per feature release that covers what changed, why it matters, and how to enable it (UMS profile paths, IMI REST API, PowerShell, IGEL OS shell). Each slide links to its source.
- 🗓️ **Timeline**: every OS and UMS 12 release, with stats, a year-by-year list and a support-status toggle.
- 🛟 **Support**: end-of-support status for each generation and release line, with alerts on the home page when a generation is nearing or past its end of maintenance.
- 🔎 **Search**: press <kbd>/</kbd> or <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>K</kbd>, then <kbd>↑</kbd>/<kbd>↓</kbd> and <kbd>Enter</kbd>. <kbd>Esc</kbd> closes it. It searches releases, slides and registry keys.
- 🔌 **API**: static JSON plus RSS and JSON Feed. See [the API page](https://igel.graa.dev/api.html) for curl and PowerShell examples.
- 🌗 Dark and light themes.
- 🤖 **Auto-refresh**: a daily workflow picks up new releases and redeploys the site.

## 🔌 API

| Endpoint | Contents |
| --- | --- |
| `/api/releases.json` | All releases (OS + UMS) |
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
docker run -d -p 8080:8080 ghcr.io/erikgraa/igel-releases:stable
```

```yaml
services:
  igel-notes:
    image: ghcr.io/erikgraa/igel-releases:stable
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
python -m http.server -d site     # http://localhost:8000
```

The base URL used for feed links defaults to `https://igel.graa.dev/`. Override it with `--base-url` or the `SITE_URL` env var or repository variable.

## 🔄 How it stays up to date

`.github/workflows/pages.yml` runs daily and on demand. It refreshes `json/os-dates.json` and `json/ums-dates.json`, rebuilds, commits only when something changed, deploys Pages and publishes `:latest`.

New feature releases appear on the timeline and in the feeds automatically. The workflow also opens a **"Curate slides for …"** issue, so someone can add the release's slides to `json/featured.json`, which is hand-curated.

Every run also re-reads IGEL's lifecycle page, recomputes latest and support statuses, and redeploys even when no data changed, because statuses depend on today's date. If the lifecycle page changes or can't be parsed, the workflow opens or updates an **"IGEL lifecycle page changed"** issue (label `lifecycle`).

It needs only the built-in `GITHUB_TOKEN`. No Copilot or personal token is required.

**Data sources**
- IGEL OS: [IGEL App Portal](https://app.igel.com/) (`base_system`). Dates are build dates.
- UMS: [UMS release notes](https://kb.igel.com/en/universal-management-suite/current/ums-release-notes).

## 🚀 Setup (one-time)

1. **Settings → Pages → Source: GitHub Actions**.
2. **Custom domain**: create a DNS `CNAME` record pointing `igel.graa.dev` to `erikgraa.github.io`. `site/CNAME` is already included. Enable **Enforce HTTPS** once the certificate has been issued.
3. **Settings → Actions → General → Workflow permissions: Read and write**. This lets the daily refresh commit data and open issues.
4. After the first image push, set the GHCR package visibility to **Public**.
5. Release: bump `VERSION`, update `CHANGELOG.md`, then `git tag v0.6.0 && git push --tags`.

## 📜 License

[MIT](LICENSE). IGEL is a trademark of IGEL Technology. This is an unofficial community project.
