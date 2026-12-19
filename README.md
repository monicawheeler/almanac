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

## Run it locally

Needs Node 22.12 or later.

```sh
npm install
npm run local
```

Open http://localhost:8888 in Chrome. The setup code is `local-setup-code-1234`. Test data is kept in `.local-data/`; delete that folder to start over.

```sh
npm test
```

## Settings

`public/js/config.js` holds the settings shared by the page and the server, including the symptom list and `LOG_DAYS_BACK`, which controls how many past days can be logged.

## Layout

- `public/` is the page: HTML, CSS and JavaScript modules.
- `netlify/functions/` is the server: login, periods and the daily log.
- `netlify/database/migrations/` creates the tables.
- `scripts/local.mjs` runs everything on your computer.

Keep real entries, codes and keys out of this repo.
