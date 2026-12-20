# almanac
A personal daily log that learns my patterns

Plain HTML, CSS and JavaScript, hosted on Netlify with Netlify Database. No framework and no build step.

## Setup

1. In Netlify, turn on credits for the account. Netlify Database needs them, even on the Free plan.
2. Add an environment variable named `SETUP_CODE` with 16 or more characters. Mark it as secret.
3. Deploy. Netlify creates the database and applies the migrations in `netlify/database/migrations`.
4. Open the site, enter the setup code and create a passkey.
5. Save the recovery code somewhere safe. It is shown once.

Setup closes after the first passkey is created.

## Reminders

1. On your computer, in the project folder, run `npx web-push generate-vapid-keys`. It prints a public key and a private key.
2. In Netlify, add two environment variables: `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`. Mark the private one as secret, and include the Functions scope for both.
3. Deploy.
4. On iPhone, open the site in Safari, tap Share, then Add to Home Screen. Open Almanac from the Home Screen.
5. Open Settings, turn on Reminders and allow notifications. Use Send a test reminder to check it works.

Reminders go out at 8 AM Central: 7 days before your period is likely to start, and each morning your period runs 2 or more days past your typical length until you mark the end. The time, the days and the text are in `public/js/config.js`.

Once 4 cycles are complete, Almanac also looks for mood and energy patterns. If you logged the same low or good mood or energy at the same point in 3 of your last 4 cycles, give or take a day, the body card says so, and a reminder goes out on the first morning of it. Days line up by phase: counted from the period start before ovulation, and back from the next period after. The settings are in `public/js/config.js`.

Netlify runs scheduled jobs in UTC, so `netlify.toml` runs the job at 13:00 and 14:00 UTC and it sends only when it's 8 AM in Chicago. Keep the keys the same once reminders are on; new keys mean turning reminders off and on again.

## Run it locally

Needs Node 22.12 or later.

```sh
npm install
npm run local
```

Open http://localhost:8888 in Chrome. The setup code is `local-setup-code-1234`. Test data is kept in `.local-data/`; delete that folder to start over. Local notification keys are made for you in `.local-keys.json`.

```sh
npm test
```

## Settings

`public/js/config.js` holds the settings shared by the page and the server, including the symptom list and `LOG_DAYS_BACK`, which controls how many past days can be changed (7). Tap a day on the strip to log for it; older days show read-only.

## Layout

- `public/` is the page: HTML, CSS and JavaScript modules.
- `netlify/functions/` is the server: login, periods, the daily log, notifications and the morning reminder job.
- `netlify/database/migrations/` creates the tables.
- `scripts/local.mjs` runs everything on your computer.

Keep real entries, codes and keys out of this repo.
