import { get, post } from './api.js';
import { FLOWS, LEVELS, SYMPTOMS } from './config.js';

const OPTIONS = {
  flow: FLOWS,
  hadSex: [[true, 'Yes'], [false, 'No']],
  mood: LEVELS,
  energy: LEVELS,
  symptoms: SYMPTOMS,
};

const form = document.querySelector('#log-form');
const status = document.querySelector('#log-status');
const symptomSummary = document.querySelector('#symptom-summary');
let day;
let saved = {};
let queue = Promise.resolve();
let reportError = () => {};

export const onLogError = (handler) => {
  reportError = handler;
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

export async function loadLog(currentDay) {
  day = currentDay;
  ({ log: saved } = await get(`log?day=${day}`));
  show(saved);
  status.textContent = '';
}

/** Saves one field. Saves run one at a time, so a later tap can't be overwritten by an earlier one. */
function save(field) {
  const value = read(field);
  status.textContent = 'Saving…';
  queue = queue.then(async () => {
    try {
      ({ log: saved } = await post('log', { day, field, value }));
      status.textContent = 'Saved.';
      summarize();
    } catch (error) {
      show(saved);
      status.textContent = '';
      reportError(error);
    }
  });
}
