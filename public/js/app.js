import { get, post } from './api.js';
import { daysBetween, longDate, today } from './dates.js';
import { createPasskey, logIn } from './passkey.js';
import { drawStrip, showToday } from './strip.js';

const $ = (selector) => document.querySelector(selector);
const views = document.querySelectorAll('[data-view]');
const message = $('#message');
const strip = $('#strip');
const undoDialog = $('#undo-dialog');

let periods = [];
let currentDay = today();

function say(text, isError = false) {
  message.textContent = text;
  message.toggleAttribute('data-error', isError);
}

/** Shows one view and moves focus to its heading, so screen readers follow along. */
function show(name) {
  for (const view of views) view.hidden = view.dataset.view !== name;
  $('#log-out').hidden = name !== 'today';
  $(`[data-view="${name}"] h1`).focus();
}

/** Runs work for a form or button: blocks double taps and reports any problem. */
async function run(button, work) {
  if (button.getAttribute('aria-disabled') === 'true') return;
  button.setAttribute('aria-disabled', 'true');
  say('');
  try {
    await work();
  } catch (error) {
    if (error.status === 401) show('log-in');
    say(error.message, true);
  } finally {
    button.removeAttribute('aria-disabled');
  }
}

const onSubmit = (selector, work) =>
  $(selector).addEventListener('submit', (event) => {
    event.preventDefault();
    run(event.submitter ?? event.target.querySelector('button'), () => work(event.target));
  });

const onClick = (selector, work) => $(selector).addEventListener('click', (event) => run(event.currentTarget, work));

function draw() {
  const open = periods.find((period) => !period.end);
  const last = periods.at(-1);
  drawStrip($('#days'), $('#day-template'), periods, currentDay);

  $('#date').textContent = longDate(currentDay);
  if (open) {
    const dayNumber = daysBetween(open.start, currentDay) + 1;
    $('#status').textContent = `Day ${dayNumber} of your period. It started ${longDate(open.start)}.`;
  } else if (last) {
    $('#status').textContent = `Your last period ran from ${longDate(last.start)} to ${longDate(last.end)}.`;
  } else {
    $('#status').textContent = 'When your period starts, mark it here.';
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

async function openToday() {
  currentDay = today();
  ({ periods } = await get('entries'));
  draw();
  show('today');
  showToday(strip);
}

async function save(body, confirmation) {
  const scrollLeft = strip.scrollLeft;
  ({ periods } = await post('entries', body));
  draw();
  strip.scrollLeft = scrollLeft;
  say(confirmation);
  $('#date').focus();
}

async function register(code, form) {
  $('#recovery-code').textContent = await createPasskey(code);
  form.reset();
  show('recovery-code');
}

onSubmit('#setup-form', (form) => register({ setupCode: form.elements.code.value }, form));
onSubmit('#recover-form', (form) => register({ recoveryCode: form.elements.code.value }, form));

onClick('#log-in', async () => {
  await logIn();
  await openToday();
});
onClick('#use-recovery', () => show('recover'));
onClick('#back-to-log-in', () => show('log-in'));
onClick('#copy-code', async () => {
  await navigator.clipboard.writeText($('#recovery-code').textContent);
  say('Recovery code copied.');
});
onClick('#code-saved', async () => {
  await openToday();
  $('#recovery-code').textContent = '';
});
onClick('#log-out', async () => {
  await post('auth/logout');
  periods = [];
  $('#days').replaceChildren();
  show('log-in');
});

onSubmit('#start-form', (form) => {
  const date = form.elements.date.value;
  return save({ action: 'start', date }, `Period start marked for ${longDate(date)}.`);
});
onSubmit('#end-form', (form) => {
  const date = form.elements.date.value;
  return save({ action: 'end', date }, `Period end marked for ${longDate(date)}.`);
});
$('#undo').addEventListener('click', () => undoDialog.showModal());
undoDialog.addEventListener('close', () => {
  if (undoDialog.returnValue === 'remove') {
    run($('#undo'), () => save({ action: 'undoStart' }, 'Period start removed.'));
  }
  undoDialog.returnValue = '';
});

// A phone can keep the page open for days, so catch up when it comes back after midnight.
document.addEventListener('visibilitychange', () => {
  if (document.hidden || $('[data-view="today"]').hidden || currentDay === today()) return;
  openToday().catch((error) => {
    if (error.status === 401) show('log-in');
    say(error.message, true);
  });
});

try {
  const { setUp, loggedIn } = await get('auth/status');
  if (loggedIn) await openToday();
  else show(setUp ? 'log-in' : 'set-up');
} catch (error) {
  say(`${error.message} Then reload the page.`, true);
}
