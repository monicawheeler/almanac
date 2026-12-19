// Settings shared by the page and the server.

/**
 * How many days before today can be logged. 0 means today only.
 * Raising it lets the server accept earlier days; the page would also need a way to pick one.
 */
export const LOG_DAYS_BACK = 0;

/** Periods to enter before using the app: enough for 3 complete cycles. One in progress counts. */
export const SETUP_PERIODS = 4;

/** History shows this many cycles until "Show all history" is pressed. */
export const RECENT_CYCLES = 3;

export const FLOWS = [
  ['none', 'None'],
  ['spotting', 'Spotting'],
  ['light', 'Light'],
  ['medium', 'Medium'],
  ['heavy', 'Heavy'],
];

export const LEVELS = [
  ['low', 'Low'],
  ['okay', 'Okay'],
  ['good', 'Good'],
];

export const SYMPTOMS = [
  ['cramps', 'Cramps'],
  ['bloating', 'Bloating'],
  ['headache', 'Headache'],
  ['tender_breasts', 'Tender breasts'],
  ['acne', 'Acne'],
  ['fatigue', 'Fatigue'],
  ['cravings', 'Cravings'],
  ['poor_sleep', 'Poor sleep'],
  ['backache', 'Backache'],
  ['diarrhea', 'Diarrhea'],
  ['nausea', 'Nausea'],
];

/** Reminders go out at this hour in this time zone. */
export const REMINDER_HOUR = 8;
export const REMINDER_TIME_ZONE = 'America/Chicago';

/** Days before the predicted start for the "period coming" reminder. */
export const COMING_DAYS_AHEAD = 7;

/** Days past your typical period length before the "mark the end" reminder starts. */
export const END_DAYS_PAST = 2;

/** What every reminder says, on purpose saying nothing personal on the lock screen. */
export const REMINDER_TEXT = 'Time for a quick check-in.';

/** Mood patterns: how many recent cycles to look at, how many must match, and how many days either side count. */
export const PATTERN_CYCLES = 4;
export const PATTERN_MATCHES = 3;
export const PATTERN_WINDOW = 1;
