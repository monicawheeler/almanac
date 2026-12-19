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
