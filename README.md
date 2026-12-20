# Almanac

A personal daily log that learns my patterns.

Almanac tracks a repeating cycle, predicts what's coming, explains what each phase of the cycle means, and notices when mood and energy follow the same rhythm month after month. It's built for one person, on an iPhone, with plain HTML, CSS and JavaScript.

- **Live:** a single-user app on Netlify
- **Stack:** HTML, CSS and JavaScript modules, Netlify Functions, Netlify Database (Postgres), Web Push
- **No framework, no build step:** the files in `public/` are what the browser runs

## Contents

- [The brief](#the-brief)
- [Get started](#get-started)
- [Architecture](#architecture)
- [How it works](#how-it-works)
- [API](#api)
- [Database](#database)
- [Front end](#front-end)
- [Security and privacy](#security-and-privacy)
- [Decisions and tradeoffs](#decisions-and-tradeoffs)
- [Testing](#testing)
- [Project layout](#project-layout)

## The brief

Phone health apps record cycle dates and predict the next start. They don't explain what's happening in between, and they don't connect how you feel to where you are in the cycle.

Almanac set out to do three things:

1. **Track and predict.** Mark when a cycle starts and ends, log a short daily check-in, and see likely and possible upcoming days on a scrolling strip.
2. **Explain.** For any day, show which phase of the cycle it falls in and what that phase means, with sources.
3. **Notice patterns.** After four cycles, point out when mood or energy tends to dip or lift at the same point, and suggest something supportive.

Constraints that shaped every decision:

- **One user, on iPhone, added to the Home Screen.**
- **Native web platform first:** HTML, CSS and JavaScript, with as few dependencies as possible.
- **Private by default:** a passkey login, neutral notification text and no analytics.
- **Accessible:** keyboard, screen reader, reduced motion and high contrast support from the start.

## Get started

You'll need a Netlify account, a GitHub account and Node 22.12 or later.

### Run it on your computer

```sh
git clone https://github.com/<you>/almanac.git
cd almanac
npm install
npm run local
```

Open http://localhost:8888 in Chrome and enter the setup code `local-setup-code-1234`. The local runner starts a built-in Postgres ([PGlite](https://pglite.dev)), applies the migrations and creates notification keys. Test data lives in `.local-data/`; delete it to start over.

```sh
npm test
```

### Deploy your own copy

1. **Fork this repo** and create a Netlify site from it. There's no build command; `netlify.toml` sets everything.
2. **Turn on credits** for your Netlify account. Netlify Database needs them, even on the Free plan.
3. **Add environment variables** in Netlify:

   | Name | Value |
   |---|---|
   | `SETUP_CODE` | 16 or more random characters. Used once to create your passkey. Mark it secret. |
   | `VAPID_PUBLIC_KEY` | From `npx web-push generate-vapid-keys` |
   | `VAPID_PRIVATE_KEY` | From the same command. Mark it secret. |

4. **Deploy.** Netlify creates the database and applies `netlify/database/migrations` before publishing.
5. **Set up.** Open the site, enter the setup code, create a passkey and save the recovery code. Setup closes after that.
6. **On iPhone,** add the site to the Home Screen, open it from there, and turn on reminders in Settings.

Most behavior is set in [`public/js/config.js`](public/js/config.js): how many days back can be changed, the reminder hour and time zone, and the pattern rules.

## Architecture

```mermaid
flowchart LR
  subgraph Phone["iPhone, Home Screen app"]
    UI["Page<br/>HTML, CSS, JS modules"]
    SW["Service worker<br/>shows reminders"]
  end

  subgraph Netlify
    CDN["Static files<br/>public/"]
    API["Functions<br/>/api/auth · /api/entries<br/>/api/log · /api/push"]
    JOB["Scheduled function<br/>reminders, 13:00 and 14:00 UTC"]
    DB[("Netlify Database<br/>Postgres")]
  end

  PUSH["Apple push service"]
  SHARED["Shared logic<br/>public/js: dates, predictions,<br/>phases, patterns, reminders"]

  UI -- "loads" --> CDN
  UI -- "JSON over HTTPS,<br/>session cookie" --> API
  API --> DB
  JOB --> DB
  JOB -- "Web Push" --> PUSH --> SW
  SHARED -. "imported by" .-> UI
  SHARED -. "imported by" .-> API
  SHARED -. "imported by" .-> JOB
```

**Shared logic is the core idea.** Predictions, phases, patterns and reminder rules are plain JavaScript modules in `public/js/`. The page imports them to draw the screen, and the server imports the same files to validate input and decide which reminders to send. There's one implementation of each rule, tested once, with no build step.

**The server stays thin.** Functions check the session, validate input, read and write Postgres, and return JSON. Everything shown on screen is computed in the browser from that data.

## How it works

### First run and login

```mermaid
sequenceDiagram
  actor You
  participant Page
  participant API as /api/auth
  participant DB as Database

  You->>Page: Enter setup code
  Page->>API: register-options (setup code)
  API->>DB: Save one-time challenge
  API-->>Page: Passkey options
  Page->>You: Face ID
  Page->>API: register-verify (signed response)
  API->>DB: Save passkey, hashed recovery code, session
  API-->>Page: Recovery code, shown once
  Note over API,DB: Setup is closed once a passkey exists
```

Later logins follow the same shape with `login-options` and `login-verify`. A recovery code replaces the passkey and ends every other session.

### A day in the app

```mermaid
flowchart TD
  A["Open Almanac"] --> B{"4 past cycles<br/>entered?"}
  B -- No --> C["Add past cycles"] --> B
  B -- Yes --> D["Today"]
  D --> E["Day strip<br/>marked, likely and possible days"]
  D --> F["Body card<br/>phase, explanation, pattern messages"]
  D --> G["Daily check-in<br/>mood, energy, symptoms, more"]
  E -- "tap a day" --> F
  E -- "tap a day in the last 7" --> G
  G -- "saves on each tap" --> H[("daily_logs")]
  H --> I["Patterns update"] --> F
```

### Predictions and phases

- **Typical lengths** are the median of the last 6 cycles, so one unusual month doesn't skew them.
- **Likely days** start at the last start plus the typical cycle length.
- **Possible days** span the shortest to the longest recent cycle, after setting aside the single outlier when there are 4 or more.
- **Phases** count back about 14 days from the next start to place the mid-cycle turning point, since the second half of a cycle varies least. Past cycles use their real dates.

### Patterns

Days from different cycles are lined up by phase: counted from the start in the first half, and back from the next start in the second. A pattern is the same mood or energy level at the same point, within a day, in 3 of the last 4 cycles.

```mermaid
flowchart LR
  L["Daily check-ins"] --> A["Line up days by phase"]
  A --> M{"Same level here in<br/>3 of last 4 cycles?"}
  M -- Yes --> P["Message on the body card"]
  M -- "Yes, and new today" --> R["Morning reminder"]
```

### Morning reminders

```mermaid
sequenceDiagram
  participant Cron as Netlify schedule
  participant Job as reminders function
  participant DB as Database
  participant Push as Push service
  participant Phone

  Cron->>Job: Run at 13:00 and 14:00 UTC
  Job->>Job: Is it 8 AM in Chicago? If not, stop
  Job->>DB: Read cycles and check-ins
  Job->>Job: Which reminders are due today?
  Job->>DB: Record each one, skip any already sent
  Job->>Push: One notification
  Push->>Phone: "Time for a quick check-in."
```

Running twice and checking the local hour keeps reminders at 8 AM through daylight saving time. Recording before sending means a second run never sends twice.

## API

All routes return JSON. Everything except `auth/status` and the login and setup steps needs a session. Writes must come from the app's own origin.

| Method | Route | What it does |
|---|---|---|
| `GET` | `/api/auth/status` | Whether setup is done and whether you're logged in |
| `POST` | `/api/auth/register-options` | Starts creating a passkey. Needs the setup code, or later the recovery code |
| `POST` | `/api/auth/register-verify` | Saves the passkey and returns a new recovery code |
| `POST` | `/api/auth/login-options` | Starts a passkey login |
| `POST` | `/api/auth/login-verify` | Checks the passkey and starts a session |
| `POST` | `/api/auth/logout` | Ends the session |
| `GET` | `/api/entries` | All cycle start and end dates |
| `POST` | `/api/entries` | One `action`: `start`, `end`, `undoStart`, `add`, `edit` or `delete`. Returns the updated list |
| `GET` | `/api/log?day=YYYY-MM-DD` | The check-in for one day |
| `GET` | `/api/log?patterns` | Every mood and energy entry, for patterns |
| `POST` | `/api/log` | Saves one field for one day: `{ day, field, value }`. Only the last 7 days |
| `GET` | `/api/push/key` | The public key for subscribing to notifications |
| `POST` | `/api/push/subscribe` | Saves this device's notification address |
| `POST` | `/api/push/unsubscribe` | Removes it |
| `POST` | `/api/push/test` | Sends a test notification |

`POST /api/entries` takes the whole proposed list through one validator before writing: no overlaps, no future dates, at most one cycle in progress. Every action gets the same checks.

## Database

Netlify Database is Postgres. Migrations in `netlify/database/migrations` run in order on every deploy, before the new version is published.

```mermaid
erDiagram
  periods {
    int id PK
    date started_on
    date ended_on "empty while in progress"
  }
  daily_logs {
    date day PK
    text mood "low, okay, good"
    text energy "low, okay, good"
    text_array symptoms
  }
  passkeys {
    text id PK
    text public_key
    bigint counter
  }
  sessions {
    text token_hash PK
    timestamptz expires_at
  }
  push_subscriptions {
    text endpoint PK
    text p256dh
    text auth
  }
  reminders_sent {
    text kind PK
    date ref PK
  }
```

`daily_logs` has a few more check-in fields; see migration `0002`. Also: `recovery` holds one hashed recovery code, and `challenges` holds short-lived, single-use passkey challenges.

**Why Postgres over device storage:** data survives a lost phone, and the server needs it to decide reminders. Device storage would have been more private, but couldn't send reminders on its own.

**Design choices:**

- **Single user, so no user IDs.** Every table belongs to the one owner, which keeps queries simple.
- **Dates are `DATE`, sent as `YYYY-MM-DD` text.** A day is a day, with no time zone to shift it.
- **Missing means "not logged."** A `NULL` column or a missing row is distinct from an answer, so predictions and patterns never mistake a gap for data.
- **The database guards the rules too.** `CHECK` constraints limit values, and a partial unique index allows only one cycle in progress.
- **Date changes take a lock.** Each change to cycle dates runs in a transaction behind an advisory lock, so two quick taps can't both pass a check.

## Front end

**No framework.** The app is one HTML page with a few views. Each view is a `<section>` shown or hidden, and screen readers follow along because focus moves to each view's heading. JavaScript is split into small ES modules, loaded directly by the browser.

**Built on native elements:**

| Need | Element |
|---|---|
| Choices in the check-in | Real radio buttons and checkboxes, styled through their labels |
| Collapsible sections | `<details>` and `<summary>` |
| Confirmations and editing | `<dialog>` |
| On and off settings | A checkbox with `role="switch"` |
| The day strip | A list of buttons, one tab stop, with arrow keys between days |
| Pattern grids | `<table>` with row and column headers, so each cell reads as a day |

**CSS is one file, organized by cascade layers:** `tokens`, `reset`, `base`, `layout`, `components`, `utilities`. Every color, size and space is a token, and `light-dark()` handles dark mode from one set of values. There are no ID selectors; IDs are reserved for JavaScript. Logical properties keep it ready for right-to-left languages.

**Accessibility, built in:**

- Visible focus everywhere, and focus returns to the right place after dialogs and edits
- Every strip day has a full spoken label, such as "Thursday, December 17, today"
- Status messages are announced through live regions
- Reduced motion turns off transitions
- High contrast mode keeps every state visible without color
- Text meets WCAG AA contrast in light and dark

**Home Screen app:** a web manifest and icons make it installable. The service worker handles notifications only; there's no offline caching, so you always see current data.

## Security and privacy

- **Passkeys, no passwords.** Built with [SimpleWebAuthn](https://simplewebauthn.dev). Face ID or a device passcode is required for every login.
- **One owner.** A setup code from an environment variable allows the first passkey, then setup closes for good.
- **Recovery.** A 120-bit recovery code, stored only as a hash and shown once. Using it replaces the passkey and ends every session.
- **Sessions.** Random tokens, stored hashed, in an `HttpOnly`, `Secure`, `SameSite=Strict` cookie that lasts 30 days.
- **Requests.** Writes must come from the app's own origin. A strict Content Security Policy allows only the app's own files, and search engines are told not to index it.
- **Notifications.** The lock screen always reads "Time for a quick check-in." and never says anything personal.
- **Public code, private data.** This repo holds no entries, codes or keys. Secrets live in Netlify environment variables.

## Decisions and tradeoffs

| Decision | Why | Cost |
|---|---|---|
| No framework or build step | Fewer moving parts. What ships is what's written. | More manual DOM code |
| Logic shared between page and server | One version of every rule, tested once | Server code imports from `public/` |
| Server storage over device storage | Survives a lost phone, and lets the server send reminders | Data lives on a server, behind a login |
| Passkeys over passwords | Nothing to leak or reuse | Needs a recovery path |
| Median of last 6 cycles | Resists one unusual month | Slower to follow a real, lasting change |
| Phases counted back from the next start | The second half of a cycle varies least | Still an estimate. It doesn't measure anything in the body |
| Patterns need 3 of the last 4 cycles | Few false patterns | About four months before the first message |
| Today plus the last 7 days can be changed | Room to fix mistakes, with a stable history | Older days are read-only |
| Neutral notification text | Nothing personal on the lock screen | Less informative at a glance |
| Schedule runs twice, checks local hour | Correct across daylight saving time | A second, empty run each morning |

## Testing

- **Unit tests** cover dates, cycle validation, predictions, phases, patterns, reminder timing and the reminder time zone: `npm test`, using Node's built-in test runner.
- **The local runner** (`npm run local`) uses a real Postgres through PGlite, so the functions run unchanged on your computer.
- **During development,** each feature was checked end to end in a phone-sized browser with a simulated passkey, in light, dark and high contrast modes.

## Project layout

```
public/                 The app, served as is
  index.html            Every view, as sections
  styles.css            Tokens and styles, in cascade layers
  sw.js                 Service worker for notifications
  manifest.webmanifest  Home Screen app details
  js/                   ES modules, several shared with the server
netlify/
  functions/            API routes and the scheduled reminder job
  lib/                  Database, sessions, push and other server helpers
  database/migrations/  SQL, applied in order on deploy
scripts/local.mjs       Runs everything locally with PGlite
test/                   Unit tests
netlify.toml            Headers, functions and the reminder schedule
```

Keep real entries, codes and keys out of this repo.
