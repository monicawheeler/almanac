import { get, post } from './api.js';
import { FLOWS, LEVELS, LOG_DAYS_BACK, SYMPTOMS } from './config.js';
import { daysBetween, longDate } from './dates.js';

const OPTIONS = {
  flow: FLOWS,
  hadSex: [[true, 'Yes'], [false, 'No']],
  mood: LEVELS,
  energy: LEVELS,
  symptoms: SYMPTOMS,
};

const section = document.querySelector('#log-section');
const title = document.querySelector('#log-title');
const locked = document.querySelector('#log-locked');
const form = document.querySelector('#log-form');
const status = document.querySelector('#log-status');
const symptomSummary = document.querySelector('#symptom-summary');
let day;
let saved = {};
let queue = Promise.resolve();
let loading = 0;
let reportError = () => {};
let reportSaved = () => {};

export const onLogError = (handler) => {
  reportError = handler;
};

/** Called with (day, log) after each save, so patterns can update. */
export const onLogSaved = (handler) => {
  reportSaved = handler;
};

/** Builds every choice once, as real radio buttons and checkboxes. */
export function buildLog() {
  for (const group of form.querySelectorAll('.choices')) {
    const { field, type } = group.dataset;
    group.replaceChildren(
      ...OPTIONS[field].map(([value, text]) => {
        const label = document.createElement('label');
        const input = document.createElement('input');
        input.type = type;
        input.name = field;
        input.value = String(value);
        label.append(input, text);
        return label;
      }),
    );
  }
  form.addEventListener('change', (event) => {
    if (event.target.name === 'symptoms') summarize();
    save(event.target.name);
  });
}

/** The closed section still shows what's logged: "Cramps, Nausea", "None" or "Not logged". */
function summarize() {
  const picked = SYMPTOMS.filter(([value]) => form.querySelector(`[name=symptoms][value=${value}]`).checked);
  if (picked.length) symptomSummary.textContent = picked.map(([, text]) => text).join(', ');
  else symptomSummary.textContent = saved.symptoms ? 'None' : 'Not logged';
}

function show(log) {
  for (const input of form.elements) {
    if (input.type !== 'radio' && input.type !== 'checkbox') continue;
    const value = log[input.name];
    input.checked = Array.isArray(value) ? value.includes(input.value) : String(value) === input.value;
  }
  summarize();
}

function read(field) {
  if (field === 'symptoms') {
    return [...form.querySelectorAll('[name=symptoms]:checked')].map((input) => input.value);
  }
  const value = form.querySelector(`[name=${field}]:checked`)?.value;
  return field === 'hadSex' ? value === 'true' : value;
}

/**
 * Shows the log for `selected`. Today and the last LOG_DAYS_BACK days can be changed;
 * older days are shown read-only, and future days have no log.
 */
export async function loadLog(selected, currentDay) {
  const back = daysBetween(selected, currentDay);
  section.hidden = back < 0;
  if (back < 0) return;

  const editable = back <= LOG_DAYS_BACK;
  title.textContent = back === 0 ? 'Log for today' : `Log for ${longDate(selected)}`;
  locked.hidden = editable;
  locked.textContent = `You can change the last ${LOG_DAYS_BACK} days.`;
  for (const fieldset of form.querySelectorAll('fieldset')) fieldset.disabled = !editable;
  status.textContent = '';

  // Only the latest request counts, so quick taps between days can't show the wrong day's log.
  const request = ++loading;
  const { log } = await get(`log?day=${selected}`);
  if (request !== loading) return;
  day = selected;
  saved = log;
  show(saved);
}

/** Saves one field. Saves run one at a time, so a later tap can't be overwritten by an earlier one. */
function save(field) {
  // The day is fixed when you tap, even if you move to another day before the save finishes.
  const forDay = day;
  const value = read(field);
  status.textContent = 'Saving…';
  queue = queue.then(async () => {
    try {
      const { log } = await post('log', { day: forDay, field, value });
      reportSaved(forDay, log);
      if (forDay !== day) return;
      saved = log;
      status.textContent = 'Saved.';
      summarize();
    } catch (error) {
      if (forDay === day) show(saved);
      status.textContent = '';
      reportError(error);
    }
  });
}
