import { get, post } from './api.js';
import { SETUP_PERIODS } from './config.js';
import { dateRange, daysBetween, longDate, monthDay, today } from './dates.js';
import { drawHistory, toggleHistory } from './history.js';
import { buildLog, loadLog, onLogError } from './log.js';
import { createPasskey, logIn } from './passkey.js';
import { predict } from './predict.js';
import { drawStrip, showToday } from './strip.js';

const $ = (selector) => document.querySelector(selector);
const views = document.querySelectorAll('[data-view]');
const message = $('#message');
const strip = $('#strip');
const undoDialog = $('#undo-dialog');
const editDialog = $('#edit-dialog');
const deleteDialog = $('#delete-dialog');

let periods = [];
let currentDay = today();
let periodsMode = 'setup';
let editing = null;

function say(text, isError = false) {
  message.textContent = text;
  message.toggleAttribute('data-error', isError);
}

/** Shows one view and moves focus to its heading, so screen readers follow along. */
function show(name) {
  for (const view of views) view.hidden = view.dataset.view !== name;
  $('#log-out').hidden = name !== 'today' && name !== 'periods';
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
  const prediction = predict(periods, currentDay);
  drawStrip($('#days'), $('#day-template'), periods, prediction, currentDay);
  drawHistory(periods);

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
  const [entries] = await Promise.all([get('entries'), loadLog(currentDay)]);
  ({ periods } = entries);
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
onLogError(handleError);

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
