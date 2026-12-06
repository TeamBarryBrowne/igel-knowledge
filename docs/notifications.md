# Notifications

`scripts/notify.py` sends an alert when the catalog gains:

| Event        | When                                                                     |
|--------------|--------------------------------------------------------------------------|
| `release`    | a new IGEL OS (stable or LTS), UMS or Cloud Gateway build                |
| `app`        | a new app build: Managed Hypervisor, Managed Containers, OS Dual Boot    |
| `isn`        | a new IGEL Security Notice                                               |
| `isn-update` | a notice IGEL has updated since it was last seen (new date)              |

It compares the built catalog (`site/api/releases.json`, the `cloudReleases` in
`site/api/issues.json`, `site/api/advisories.json`) with the last snapshot in
`json/notify-state.json`. The notifier runs after `scripts/build.py`, so anything the
scrapers add triggers it. It uses only the Python standard library.

## Channels

| `type`     | Service                                   | Required settings                                    |
|------------|-------------------------------------------|------------------------------------------------------|
| `email`    | any SMTP server (STARTTLS, or SSL on 465) | `host`, `from`, `to[]`; optional `username`, `password`, `port` |
| `sms`      | Twilio Messaging                          | `accountSid`, `authToken`, `from` or `messagingServiceSid`, `to[]` |
| `whatsapp` | Twilio (default) or Meta Cloud API        | Twilio: `accountSid`, `authToken`, `from`, `to[]`. Meta: `provider: "meta"`, `phoneNumberId`, `token`, `to[]`, and a `template` for broadcast |
| `slack`    | Slack incoming webhook                    | `webhook`                                            |
| `teams`    | Teams Workflows webhook (Adaptive Card)   | `webhook`                                            |
| `discord`  | Discord webhook                           | `webhook`                                            |
| `telegram` | Telegram bot                              | `botToken`, `chatIds[]`                              |
| `ntfy`     | ntfy.sh or self-hosted ntfy               | `topic`; optional `server`, `token`, `priority`      |
| `pushover` | Pushover                                  | `appToken`, `userKey`                                |
| `gotify`   | self-hosted Gotify                        | `server`, `token`                                    |
| `webhook`  | any HTTPS endpoint (ITSM, SIEM, n8n, Power Automate) | `url`; optional `secret` (HMAC-SHA256 in `X-IGEL-Signature`), `headers` |

WhatsApp through Meta only delivers free-form text inside a 24-hour customer-service
window. For alerts to people who have not messaged first, create and approve a message
template with one body variable and set `template`.

## Configuration

Copy `notify.example.json` to `notify.json` (git-ignored) or put the whole JSON in the
`NOTIFY_CONFIG_JSON` environment variable or repository secret. Any `"${NAME}"` value is
read from the environment, so secrets stay out of the file.

A subscription sends matching events to one or more channels. Every filter key is optional:

```json
{ "name": "Critical notices to phones",
  "filter": { "events": ["isn"], "products": ["os", "lts"], "minSeverity": "high", "minScore": 7.0, "kinds": ["major"] },
  "channels": ["oncall-sms", "team-whatsapp"] }
```

- `events`: `release`, `app`, `isn`, `isn-update`
- `products`: `os`, `lts`, `ums`, `icg`, `imh`, `imc`, `dualboot`
- `kinds` (releases): `major` (feature), `patch` (maintenance), `hotfix`
- `minSeverity` / `minScore` (notices): `low`, `medium`, `high`, `critical` / CVSS score

A channel used by several subscriptions gets one message containing every matching event.

## Running it

```bash
python3 scripts/notify.py                  # dry run: prints events and writes notify-outbox.json
python3 scripts/notify.py --test slack     # one sample message through a channel
python3 scripts/notify.py --send           # deliver and advance json/notify-state.json
python3 scripts/notify.py --baseline       # mark the current catalog as seen, send nothing
```

Safeguards:

- With no state file, the first run only records a baseline.
- `--send` refuses more than 25 events at once (`--max-events`), which catches a reset or broken data.
- A channel with a missing secret is skipped with a warning; the other channels still send.
- Each delivery is retried twice. After a real send the state advances even if one channel
  failed, so working channels never get duplicates.

## Where it runs

The `Send notifications` step in `.github/workflows/pages.yml` runs after the build on
`main`. It does nothing until the `NOTIFY_CONFIG_JSON` secret exists. The updated
`json/notify-state.json` is committed with the rest of the data.

The Unraid container only serves the static site, so it has no scheduler. To send from
Unraid instead, run the same script on a schedule (User Scripts plugin or cron) in the
source folder after the scrapers and `scripts/build.py`.

## Not built yet

- Self-service sign-up on the site. The static site has no backend, so subscriptions live
  in the config. A sign-up form would need a small API with double opt-in and unsubscribe
  links, plus consent records for SMS and WhatsApp.
- Per-user "my builds" alerts ("a notice affects the build I track"). The event already
  carries the notice's products and fix builds; matching them to a tracked build would reuse
  `noticeStatus` from `site/builds.js`, ported to Python.
- Digest mode (daily or weekly summary) and quiet hours.
