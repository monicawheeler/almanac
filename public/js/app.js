import { get, post } from './api.js';
import { SETUP_PERIODS } from './config.js';
import { addDays, dateRange, daysBetween, longDate, monthDay, today } from './dates.js';
import { cycleInfo } from './body.js';
import { drawHistory, toggleHistory } from './history.js';
import { buildLog, loadLog, onLogError, onLogSaved } from './log.js';
import { createPasskey, logIn } from './passkey.js';
import { isInstalled, isOn, isSupported, registerWorker, sendTest, turnOff, turnOn } from './notifications.js';
import { buildGrid } from './moodgrid.js';
import { logsByDay, messagesFor, patternsFor } from './patterns.js';
import { PHASES, SOURCES } from './phases.js';
import { predict } from './predict.js';
import { centerDay, drawStrip, showToday } from './strip.js';

const $ = (selector) => document.querySelector(selector);
const views = document.querySelectorAll('[data-view]');
const message = $('#message');
const strip = $('#strip');
const undoDialog = $('#undo-dialog');
const editDialog = $('#edit-dialog');
const deleteDialog = $('#delete-dialog');

let periods = [];
let currentDay = today();
let selectedDay = currentDay;
let prediction = null;
let moodLogs = new Map();
let periodsMode = 'setup';
let editing = null;

function say(text, isError = false) {
  message.textContent = text;
  message.toggleAttribute('data-error', isError);
}

/** Shows one view and moves focus to its heading, so screen readers follow along. */
function show(name) {
  for (const view of views) view.hidden = view.dataset.view !== name;
  $('#account').hidden = !['today', 'periods', 'settings', 'patterns', 'help'].includes(name);
  $(`[data-view="${name}"] h1`).focus();
}

function handleError(error) {
  if (error.status === 401) show('log-in');
  say(error.message, true);
}

/**
 * Runs work for a form or button: blocks double taps and reports any problem.
 * `onError` can show a problem somewhere else, such as inside a dialog.
 */
async function run(button, work, onError = handleError) {
  if (button.getAttribute('aria-disabled') === 'true') return;
  button.setAttribute('aria-disabled', 'true');
  say('');
  try {
    await work();
  } catch (error) {
    onError(error);
  } finally {
    button.removeAttribute('aria-disabled');
  }
}

const onSubmit = (selector, work, onError) =>
  $(selector).addEventListener('submit', (event) => {
    event.preventDefault();
    run(event.submitter ?? event.target.querySelector('button'), () => work(event.target), onError);
  });

const onClick = (selector, work) => $(selector).addEventListener('click', (event) => run(event.currentTarget, work));

/* Today */

function drawToday() {
  const open = periods.find((period) => !period.end);
  const last = periods.at(-1);
  prediction = predict(periods, currentDay);
  drawStrip($('#days'), $('#day-template'), periods, prediction, currentDay, selectedDay);
  drawHistory(periods);
  drawBody();

  $('#date').textContent = longDate(currentDay);
  if (open) {
    const dayNumber = daysBetween(open.start, currentDay) + 1;
    $('#status').textContent = `Day ${dayNumber} of your period. It started ${longDate(open.start)}.`;
  } else if (last) {
    $('#status').textContent = `Your last period ran from ${longDate(last.start)} to ${longDate(last.end)}.`;
  } else {
    $('#status').textContent = 'When your period starts, mark it here.';
  }

  const forecast = $('#forecast');
  forecast.hidden = !prediction;
  if (prediction) {
    const around = monthDay(prediction.nextStart);
    forecast.textContent =
      !open && prediction.nextStart < currentDay
        ? `Your period was likely to start around ${around}. Mark the start when it comes.`
        : `Your next period is likely around ${around}.`;
  }

  $('#start-form').hidden = Boolean(open);
  $('#end-section').hidden = !open;

  const startDate = $('#start-date');
  startDate.max = currentDay;
  startDate.value = currentDay;

  const endDate = $('#end-date');
  endDate.min = open?.start ?? '';
  endDate.max = currentDay;
  endDate.value = currentDay;
}

/* Body card: what the body is likely doing on the selected day */

function drawBody() {
  const isToday = selectedDay === currentDay;
  const info = cycleInfo(selectedDay, periods, prediction, currentDay);
  const phase = info && PHASES[info.phase];

  $('#body-title').textContent = isToday ? 'Your body today' : `Your body on ${longDate(selectedDay)}`;
  $('#back-to-today').hidden = isToday;
  $('#phase-name').hidden = !phase;
  $('#phase-details').hidden = !phase;
  $('#cycle-day').hidden = !info;

  if (!phase) {
    $('#phase-short').textContent = 'Almanac doesn’t have cycle data for this day.';
    $('#pattern-notes').replaceChildren();
    return;
  }
  $('#cycle-day').textContent = info.predicted
    ? `Day ${info.cycleDay} of your next cycle, if it starts as predicted.`
    : `Day ${info.cycleDay} of your cycle.`;
  $('#phase-name').textContent = phase.name;
  $('#phase-short').textContent = phase.short;
  $('#phase-more').textContent = phase.more;

  const messages = messagesFor(patternsFor(selectedDay, periods, prediction, currentDay, moodLogs));
  $('#pattern-notes').replaceChildren(
    ...messages.map((text) => {
      const note = document.createElement('p');
      note.textContent = text;
      return note;
    }),
  );
}

function buildSources() {
  $('#phase-sources').replaceChildren(
    ...SOURCES.flatMap(([text, href], index) => {
      const link = document.createElement('a');
      link.href = href;
      link.textContent = text;
      link.rel = 'noreferrer';
      return index ? [document.createTextNode(', '), link] : [link];
    }),
  );
}

/** Selects a day on the strip and shows its body card. */
function selectDay(day, { focus = false } = {}) {
  selectedDay = day;
  for (const button of $('#days').querySelectorAll('[data-day]')) {
    const selected = button.dataset.day === day;
    button.setAttribute('aria-pressed', String(selected));
    button.tabIndex = selected ? 0 : -1;
    if (selected && focus) button.focus({ preventScroll: true });
  }
  drawBody();
  loadLog(day, currentDay).catch(handleError);
}

/* Mood patterns */

async function showPatterns() {
  const { logs } = await get('log?patterns');
  moodLogs = logsByDay(logs);
  const hasLogs = moodLogs.size > 0;
  $('#patterns-empty').hidden = hasLogs;
  for (const [field, caption] of [['mood', 'Mood'], ['energy', 'Energy']]) {
    const holder = $(`#${field}-grid`);
    holder.hidden = !hasLogs;
    holder.replaceChildren(hasLogs ? buildGrid(field, caption, periods, prediction, currentDay, moodLogs) : '');
  }
  show('patterns');
}

/* Settings */

async function showSettings() {
  const reminders = $('#reminders-switch');
  const usable = isSupported() && (isInstalled() || !/iPhone|iPad/.test(navigator.userAgent));
  $('#install-note').hidden = usable;
  reminders.disabled = !usable;
  reminders.checked = usable && (await isOn());
  $('#send-test').hidden = !reminders.checked;
  show('settings');
}

/* Periods: required setup, and editing later */

function drawPeriods() {
  const done = periods.length;
  const setup = periodsMode === 'setup';
  $('#periods-title').textContent = setup ? `Add your last ${SETUP_PERIODS} periods` : 'Your periods';
  $('#periods-intro').textContent = setup
    ? 'Almanac uses these for your history and, later, to predict your next period. Start with your most recent one.'
    : 'Fix or delete a period you entered.';
  $('#periods-progress').hidden = !setup;
  $('#periods-progress').textContent = `${Math.min(done, SETUP_PERIODS)} of ${SETUP_PERIODS} added.`;

  const doneButton = $('#periods-done');
  doneButton.textContent = setup ? 'Continue' : 'Done';
  doneButton.hidden = setup && done < SETUP_PERIODS;

  for (const input of [$('#add-start'), $('#add-end')]) input.max = currentDay;
  $('#add-end').min = $('#add-start').value;

  const template = $('#period-template');
  $('#period-list').replaceChildren(
    ...[...periods].reverse().map((period) => {
      const item = template.content.firstElementChild.cloneNode(true);
      const button = item.querySelector('button');
      item.dataset.id = period.id;
      if (period.end) {
        const range = dateRange(period.start, period.end);
        const days = daysBetween(period.start, period.end) + 1;
        item.querySelector('.period-dates').textContent = `${range}, ${days} day${days === 1 ? '' : 's'}`;
        button.setAttribute('aria-label', `Edit ${range}`);
        button.addEventListener('click', () => openEdit(period));
      } else {
        item.querySelector('.period-dates').textContent = `Started ${longDate(period.start)}, in progress`;
        button.remove();
      }
      return item;
    }),
  );
  $('#period-list-title').hidden = periods.length === 0;
}

function goToToday() {
  drawToday();
  show('today');
  showToday(strip);
}

function showPeriods(mode) {
  periodsMode = mode;
  drawPeriods();
  show('periods');
}

/** The list is redrawn after a change, so return focus to the same period's Edit button. */
function focusPeriod(id) {
  const button = $(`#period-list [data-id="${id}"] button`);
  (button ?? $('#periods-title')).focus();
}

function openEdit(period) {
  editing = period;
  const form = $('#edit-form');
  form.elements.start.value = period.start;
  form.elements.end.value = period.end;
  for (const input of [form.elements.start, form.elements.end]) input.max = currentDay;
  form.elements.end.min = period.start;
  $('#edit-error').textContent = '';
  editDialog.showModal();
}

/* Loading and saving */

async function openApp() {
  currentDay = today();
  selectedDay = currentDay;
  const [entries, { logs }] = await Promise.all([get('entries'), get('log?patterns'), loadLog(currentDay, currentDay)]);
  ({ periods } = entries);
  moodLogs = logsByDay(logs);
  if (periods.length < SETUP_PERIODS) showPeriods('setup');
  else goToToday();
}

/** Saves a change to periods and redraws whichever view is showing. */
async function savePeriods(body) {
  ({ periods } = await post('entries', body));
  if ($('[data-view="today"]').hidden) drawPeriods();
  else {
    const scrollLeft = strip.scrollLeft;
    drawToday();
    strip.scrollLeft = scrollLeft;
  }
}

async function register(code, form) {
  $('#recovery-code').textContent = await createPasskey(code);
  form.reset();
  show('recovery-code');
}

buildLog();
buildSources();
registerWorker();
onLogError(handleError);
// Mood and energy changes feed patterns, so keep them current and refresh the card.
onLogSaved((day, log) => {
  const { mood = null, energy = null } = log;
  if (mood || energy) moodLogs.set(day, { day, mood, energy });
  else moodLogs.delete(day);
  drawBody();
});

$('#days').addEventListener('click', (event) => {
  const button = event.target.closest('[data-day]');
  if (button) selectDay(button.dataset.day);
});

// Arrow keys move between days, Home jumps back to today.
$('#days').addEventListener('keydown', (event) => {
  const button = event.target.closest('[data-day]');
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (!button || (!step && event.key !== 'Home')) return;
  event.preventDefault();
  const day = step ? addDays(button.dataset.day, step) : currentDay;
  if (!$(`#days [data-day="${day}"]`)) return;
  selectDay(day, { focus: true });
  centerDay(strip, day);
});

$('#back-to-today').addEventListener('click', () => {
  selectDay(currentDay, { focus: true });
  centerDay(strip, currentDay);
});

onSubmit('#setup-form', (form) => register({ setupCode: form.elements.code.value }, form));
onSubmit('#recover-form', (form) => register({ recoveryCode: form.elements.code.value }, form));

onClick('#log-in', async () => {
  await logIn();
  await openApp();
});
onClick('#use-recovery', () => show('recover'));
onClick('#back-to-log-in', () => show('log-in'));
onClick('#copy-code', async () => {
  await navigator.clipboard.writeText($('#recovery-code').textContent);
  say('Recovery code copied.');
});
onClick('#code-saved', async () => {
  await openApp();
  $('#recovery-code').textContent = '';
});
// The name in the header goes home from any screen. Logged out, it just reloads the page.
$('#home').addEventListener('click', (event) => {
  if ($('#account').hidden) return;
  event.preventDefault();
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  if (periods.length < SETUP_PERIODS) return showPeriods('setup');
  selectedDay = currentDay;
  goToToday();
  loadLog(currentDay, currentDay).catch(handleError);
  window.scrollTo(0, 0);
});

onClick('#open-help', () => show('help'));
onClick('#close-help', async () => goToToday());
onClick('#open-settings', showSettings);
onClick('#open-patterns', showPatterns);
onClick('#close-patterns', async () => goToToday());
onClick('#close-settings', async () => goToToday());

// The switch changes first; if turning on fails, it flips back.
$('#reminders-switch').addEventListener('change', (event) => {
  const reminders = event.target;
  const on = reminders.checked;
  run(reminders, async () => {
    try {
      if (on) await turnOn();
      else await turnOff();
      $('#send-test').hidden = !on;
      say(on ? 'Reminders on.' : 'Reminders off.');
    } catch (error) {
      reminders.checked = !on;
      $('#send-test').hidden = !reminders.checked;
      throw error;
    }
  });
});
onClick('#send-test', async () => {
  await sendTest();
  say('Test reminder sent. It should arrive in a few seconds.');
});

onClick('#log-out', async () => {
  await post('auth/logout');
  periods = [];
  $('#days').replaceChildren();
  show('log-in');
});

onSubmit('#start-form', async (form) => {
  const date = form.elements.date.value;
  await savePeriods({ action: 'start', date });
  say(`Period start marked for ${longDate(date)}.`);
  $('#date').focus();
});
onSubmit('#end-form', async (form) => {
  const date = form.elements.date.value;
  await savePeriods({ action: 'end', date });
  say(`Period end marked for ${longDate(date)}.`);
  $('#date').focus();
});
$('#undo').addEventListener('click', () => undoDialog.showModal());
undoDialog.addEventListener('close', () => {
  if (undoDialog.returnValue === 'remove') {
    run($('#undo'), async () => {
      await savePeriods({ action: 'undoStart' });
      say('Period start removed.');
      $('#date').focus();
    });
  }
  undoDialog.returnValue = '';
});

$('#show-all').addEventListener('click', () => toggleHistory(periods));
onClick('#edit-periods', () => showPeriods('edit'));

$('#add-start').addEventListener('input', (event) => {
  $('#add-end').min = event.target.value;
});
onSubmit('#add-form', async (form) => {
  const { start, end } = form.elements;
  await savePeriods({ action: 'add', start: start.value, end: end.value });
  say(`Period added: ${dateRange(start.value, end.value)}.`);
  form.reset();
  $('#add-end').min = '';
  start.focus();
});

onClick('#periods-done', async () => {
  if (periods.length < SETUP_PERIODS) showPeriods('setup');
  else goToToday();
});

$('#edit-form').elements.start.addEventListener('input', (event) => {
  $('#edit-form').elements.end.min = event.target.value;
});
onSubmit(
  '#edit-form',
  async (form) => {
    const { start, end } = form.elements;
    await savePeriods({ action: 'edit', id: editing.id, start: start.value, end: end.value });
    editDialog.close();
    say(`Period updated: ${dateRange(start.value, end.value)}.`);
    focusPeriod(editing.id);
  },
  (error) => {
    if (error.status === 401) {
      editDialog.close();
      handleError(error);
    } else $('#edit-error').textContent = error.message;
  },
);
$('#edit-cancel').addEventListener('click', () => {
  editDialog.close();
  focusPeriod(editing.id);
});
$('#edit-delete').addEventListener('click', () => {
  editDialog.close();
  $('#delete-detail').textContent = `${dateRange(editing.start, editing.end)}. This can’t be undone.`;
  deleteDialog.showModal();
});
deleteDialog.addEventListener('close', () => {
  if (deleteDialog.returnValue === 'delete') {
    run($('#edit-delete'), async () => {
      await savePeriods({ action: 'delete', id: editing.id });
      say('Period deleted.');
      $('#periods-title').focus();
    });
  }
  deleteDialog.returnValue = '';
});

// A phone can keep the page open for days, so catch up when it comes back after midnight.
document.addEventListener('visibilitychange', () => {
  if (document.hidden || $('[data-view="today"]').hidden || currentDay === today()) return;
  openApp().catch(handleError);
});

try {
  const { setUp, loggedIn } = await get('auth/status');
  if (loggedIn) await openApp();
  else show(setUp ? 'log-in' : 'set-up');
} catch (error) {
  say(`${error.message} Then reload the page.`, true);
}
