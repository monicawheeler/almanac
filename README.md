# almanac
A personal daily log that learns my patterns

Plain HTML, CSS and JavaScript, hosted on Netlify with Netlify Database.

## Setup

1. In Netlify, add an environment variable named `SETUP_CODE` with 16 or more characters. Mark it as secret.
2. Deploy. Netlify creates the database and its tables.
3. Open the site, enter the setup code and create a passkey.
4. Save the recovery code somewhere safe. It is shown once.

Setup closes after the first passkey is created.

## Development

Needs Node 22.12 or later and the Netlify CLI.

```sh
npm install
npm run dev
npm test
```

Keep real entries, codes and keys out of this repo.
