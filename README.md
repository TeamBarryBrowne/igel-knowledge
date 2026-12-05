# 🦔 IGEL Knowledge

[IGEL Knowledge](https://igel.graa.dev/) helps admins find what changed in an IGEL release, which builds document a problem, and what to check before upgrading. It draws on official notes for IGEL OS 12, Universal Management Suite (UMS) 12 and Cloud Gateway.

| [Release highlights](https://igel.graa.dev/) | [Issue search](https://igel.graa.dev/issues.html) |
| --- | --- |
| [![Latest OS, OS LTS and UMS builds above the featured release picker](docs/highlights.webp)](https://igel.graa.dev/) | [![Issue search filtered to Citrix, with documented builds and matching fixes](docs/issue-search.webp)](https://igel.graa.dev/issues.html?query=Citrix) |

## Find an answer

- **Which builds mention this problem?** [Search issues](https://igel.graa.dev/issues.html) by symptom, component or CVE. Open a result for exact builds, original wording, sources and any documented workaround. Enable **Include security fixes** to search patches.
- **What changed?** [Browse features](https://igel.graa.dev/features.html) or [compare documented CVE counts by release](https://igel.graa.dev/timeline.html#cve-chart). The timeline counts all indexed CVE IDs; security highlights focus on High and Critical NVD ratings.
- **What should I check before upgrading?** Read [upgrade and rollback precautions](https://igel.graa.dev/upgrades.html) or [compare UMS environments](https://igel.graa.dev/support.html) by server OS, client OS, database and browser.
- **Can I use the data elsewhere?** The [API reference](https://igel.graa.dev/api.html) includes curl and PowerShell examples. Subscribe to OS and UMS releases via [RSS](https://igel.graa.dev/feed.xml) or [JSON Feed](https://igel.graa.dev/feed.json).

Coverage is not exhaustive. A build listed in a result is one where IGEL **documented** the entry. Its disappearance from later notes does not establish a fix, and an unlisted platform is not necessarily unsupported.

## Run locally

Serve the checked-in snapshot with Python 3.10+ (no dependencies), then open <http://localhost:8000>:

```sh
python -m http.server 8000 --directory site
```

For Docker, run `docker run --rm -p 8080:8080 ghcr.io/erikgraa/igel-knowledge:stable` and open <http://localhost:8080>. `stable` tracks tagged releases; `latest` tracks `main`.

## Data and maintenance

The [refresh workflow](.github/workflows/pages.yml) checks OS and UMS releases and [IGEL lifecycle policy](https://kb.igel.com/en/igel-product-information/current/igel-product-lifecycle) daily. Release-line support statuses are derived from that policy, not vendor-published 12.x end dates.

On Mondays at 05:17 UTC, the workflow revisits version-specific [OS](https://app.igel.com/), [UMS](https://kb.igel.com/en/universal-management-suite/current/ums-release-notes) and [Gateway](https://kb.igel.com/en/igel-cloud-gateway/current/icg-release-notes) notes. It reuses unchanged enrichment, retains earlier observations and refreshes CVE ratings and UMS compatibility. **First seen** means first observed by the index, not when a bug began. The separate [slide workflow](.github/workflows/draft-slides.yml) requests drafts for review at 06:00 UTC on Mondays.

<details>
<summary>Maintainer setup and releases</summary>

Use **GitHub Actions** as the Pages source and allow workflows to write contents and issues. Point the custom domain at `erikgraa.github.io` and enable HTTPS. For another host, set `SITE_URL` when building. Make the GHCR package public after its first push.

To enable automated slide assignments, enable Copilot coding agent and configure `COPILOT_ASSIGN_TOKEN`; without it, draft requests remain available for human contributors. To publish a release, update [`VERSION`](VERSION) and the [changelog](CHANGELOG.md), then push the matching `vX.Y.Z` tag.

</details>

[MIT license](LICENSE). Unofficial community project; not affiliated with IGEL Technology.
