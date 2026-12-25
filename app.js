'use strict';

const $ = selector => document.querySelector(selector);
const num = n => n.toLocaleString('en-GB');
const pct = n => n === null ? 'N/A' : (100 * n).toFixed(1) + '%';
const text = (selector, value) => { $(selector).textContent = value; };
const plot = $('.plot');
const slider = $('#cutoff');
let rows = fashionRun();
let results, view = 'queue', page = 0, list = [];
const pageSize = 8;

function buildChart() {
  const { bins } = results;
  const peak = Math.max(...bins.map(b => b.errors + b.correct));
  const tick = Math.max(1, Math.ceil(peak / 4));
  const height = n => (100 * n / (tick * 4)) + '%';
  $('#grid').replaceChildren();
  $('#bars').replaceChildren();
  for (let i = 0; i <= 4; i++) {
    const grid = document.createElement('div');
    grid.style.bottom = (25 * i) + '%';
    const label = document.createElement('span');
    label.textContent = num(i * tick);
    grid.append(label);
    $('#grid').append(grid);
  }
  for (const bin of bins) {
    const column = document.createElement('div');
    column.className = 'bin';
    const errors = document.createElement('b');
    const correct = document.createElement('i');
    errors.style.height = height(bin.errors);
    errors.hidden = !bin.errors;
    correct.style.height = height(bin.correct);
    column.append(errors, correct);
    $('#bars').append(column);
  }
}

function calculate(rebuild = false) {
  const cutoff = slider.valueAsNumber;
  results = engine.evaluate(rows, cutoff);
  const { accepted, coverage, accuracy, caught, errors, queue } = results;
  if (rebuild) buildChart();
  const position = cutoff + '%';
  slider.style.setProperty('--fill', position);
  slider.setAttribute('aria-valuetext', position);
  $('#line').style.left = position;
  $('#shading').style.width = position;
  text('#flag', position);
  text('#score', cutoff);
  text('#count', num(rows.length) + ' predictions');
  text('#notice', '');
  text('#review', num(queue.length));
  text('#reviewShare', pct(queue.length / rows.length) + ' of predictions');
  text('#coverage', pct(coverage));
  text('#accepted', num(accepted) + ' accepted');
  text('#accuracy', pct(accuracy));
  text('#baseline', pct(1 - errors / rows.length) + ' before review');
  text('#caught', num(caught) + ' / ' + num(errors));
  text('#caughtShare', errors ? pct(caught / errors) + ' of all errors' : 'No errors in this set');
  const missed = errors - caught;
  const bold = document.createElement('b');
  bold.textContent = 'Below ' + position + ' → review. ';
  $('#insight').replaceChildren(bold, num(missed) + (missed === 1 ? ' error passes' : ' errors pass') + ' the cutoff.');
  $('#export').disabled = !queue.length;
  filterRows();
}

function filterRows() {
  page = 0;
  const term = $('#search').value.toLowerCase().trim();
  if (view === 'class') list = results.classes.slice().sort((a,b) => b.errors - a.errors);
  else if (view === 'missed') {
    list = rows.filter(r => r.predicted !== r.actual && r.confidence >= slider.valueAsNumber / 100).reverse();
  } else list = results.queue;
  if (term) list = list.filter(r => [r.predicted, r.id, r.actual].some(v => v?.toLowerCase().includes(term)));
  renderTable();
  updateComparison();
}

function renderTable() {
  const grouped = view === 'class';
  const header = grouped ? ['Predicted class','Count','For review','Total errors','Missed errors'] :
    ['Item ID','Predicted','Actual','Confidence','Outcome'];
  const head = document.createElement('tr');
  for (const title of header) {
    const th = document.createElement('th');
    th.textContent = title;
    head.append(th);
  }
  $('thead').replaceChildren(head);
  const start = page * pageSize;
  const subset = list.slice(start, start + pageSize);
  const body = $('tbody');
  body.replaceChildren();
  for (const r of subset) {
    const item = body.insertRow();
    const error = r.predicted !== r.actual;
    const values = grouped ? [r.predicted, num(r.count), num(r.reviewed), num(r.errors), num(r.errors - r.caught)] :
      [r.id, r.predicted, r.actual, (r.confidence * 100).toLocaleString('en-GB', {maximumFractionDigits: 12}) + '%', error ? 'Incorrect' : 'Correct'];
    for (const value of values) {
      const cell = item.insertCell();
      cell.textContent = value;
      cell.title = value;
    }
    if (!grouped && error) item.lastChild.className = 'error';
  }
  if (!subset.length) {
    const cell = body.insertRow().insertCell();
    cell.colSpan = header.length;
    cell.textContent = $('#search').value ? 'No matches. Try another label.' :
      view === 'queue' ? 'Queue empty. Raise the cutoff to flag more predictions.' : 'No errors passed this cutoff.';
  }
  text('#pageInfo', list.length ? num(start + 1) + ' to ' + num(start + subset.length) + ' of ' + num(list.length) : '0 results');
  $('#prev').disabled = !page;
  $('#next').disabled = start + pageSize >= list.length;
}

function resetView(next) {
  view = next;
  for (const btn of document.querySelectorAll('[data-view]')) btn.setAttribute('aria-pressed', btn.dataset.view === view);
  $('#search').value = '';
  $('#search').placeholder = view === 'class' ? 'Search class' : 'Search ID or label';
  $('#search').setAttribute('aria-label', $('#search').placeholder);
}

function loadRun(data, name) {
  rows = data.sort((a,b) => a.confidence - b.confidence);
  text('#dataset', name || 'Fashion catalogue');
  text('#kind', name ? 'Local CSV' : 'Synthetic');
  $('#reset').hidden = !name;
  $('#capacity').max = rows.length;
  $('#capacity').value = Math.min(100, rows.length);
  switches.hidden = Boolean(name);
  reference = engine.evaluate(rows, 70);
  slider.value = 70;
  resetView('queue');
  calculate(true);
}

function download(data, name) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(new Blob([engine.toCSV(data)], {type: 'text/csv;charset=utf-8'}));
  link.href = url;
  link.download = name + '.csv';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function fraction(event) {
  const box = plot.getBoundingClientRect();
  return Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
}
plot.addEventListener('click', event => {
  slider.value = Math.round(100 * fraction(event));
  calculate();
});
const tip = $('#tip');
plot.addEventListener('pointermove', event => {
  if (event.pointerType === 'touch') return;
  const idx = Math.min(24, Math.floor(fraction(event) * 25));
  const bin = results.bins[idx];
  $('.bin.active')?.classList.remove('active');
  $('#bars').children[idx].classList.add('active');
  tip.textContent = (idx * 4) + '% to ' + (idx === 24 ? '' : '<') + (idx * 4 + 4) + '%\nCorrect   ' + num(bin.correct) + '\nIncorrect ' + num(bin.errors);
  tip.hidden = false;
  tip.style.left = Math.max(0, Math.min(plot.clientWidth - tip.offsetWidth, fraction(event) * plot.clientWidth - tip.offsetWidth / 2)) + 'px';
  tip.style.top = '0';
});
plot.addEventListener('pointerleave', () => {
  tip.hidden = true;
  $('.bin.active')?.classList.remove('active');
});
slider.addEventListener('input', () => calculate());
$('#default').onclick = () => { slider.value = 70; calculate(); };
$('#budget').onsubmit = event => {
  event.preventDefault();
  const limit = $('#capacity').valueAsNumber;
  slider.value = engine.fitBudget(rows, limit);
  calculate();
  text('#notice', num(results.queue.length) + ' of ' + num(limit) + ' review slots used.');
};
$('#tabs').onclick = event => {
  if (!event.target.dataset.view) return;
  resetView(event.target.dataset.view);
  filterRows();
};
$('#search').oninput = filterRows;
$('#prev').onclick = () => { page--; renderTable(); };
$('#next').onclick = () => { page++; renderTable(); };
$('#reset').onclick = () => loadRun(fashionRun());
$('#help').onclick = () => $('#guide').showModal();
$('#storyLink').onclick = () => $('#story').showModal();
$('#upload').onclick = () => { text('#error',''); $('#importer').showModal(); };
$('#sample').onclick = () => download(fashionRun(), 'second-look-sample');
$('#export').onclick = () => download(results.queue, 'review-below-' + slider.value + 'pct');
$('#choose').onclick = () => $('#file').click();
$('#file').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = '';
  try {
    if (file.size > 5000000) throw new Error('Choose a CSV smaller than 5 MB.');
    const input = new TextDecoder('utf-8', {fatal: true}).decode(await file.arrayBuffer());
    const parsed = engine.parseCSV(input);
    if (!$('#importer').open) return;
    loadRun(parsed, file.name);
    $('#importer').close();
  } catch (error) {
    text('#error', error.message);
  }
};
// The profile links open named experiments on the seeded data only.
const experiments = new Map([
  ['limit', { label: '100 reviews', cutoff: () => engine.fitBudget(rows, 100), view: 'queue' }],
  ['missed', { label: 'Missed at 70%', cutoff: () => 70, view: 'missed' }],
  ['strict', { label: '90% by class', cutoff: () => 90, view: 'class' }]
]);
const switches = document.createElement('div');
switches.className = 'actions';
switches.style.marginBottom = '18px';
switches.setAttribute('role', 'group');
switches.setAttribute('aria-label', 'Demo scenarios');
$('.deck').before(switches);
const delta = document.createElement('small');
delta.style.marginTop = '6px';
delta.setAttribute('aria-live', 'polite');
$('#insight').after(delta);
let reference;
function updateComparison() {
  if (!reference) return;
  const work = results.queue.length - reference.queue.length;
  const found = results.caught - reference.caught;
  const change = n => n > 0 ? '+' + num(n) : num(n);
  delta.textContent = slider.valueAsNumber === 70
    ? 'Move the cutoff to compare the workload and errors flagged with this 70% baseline.'
    : 'Compared with 70%  ·  Reviews ' + change(work) + '  ·  Errors flagged ' + change(found);
  for (const button of switches.children) {
    const task = experiments.get(button.dataset.experiment);
    const active = !switches.hidden && task.view === view && task.cutoff() === slider.valueAsNumber;
    button.setAttribute('aria-pressed', String(active));
    button.classList.toggle('primary', active);
  }
}
function runExperiment(key) {
  const task = experiments.get(key);
  if (!task || switches.hidden) return;
  $('#capacity').value = 100;
  slider.value = task.cutoff();
  resetView(task.view);
  calculate();
  if (key === 'limit') text('#notice', num(results.queue.length) + ' of 100 review slots used.');
  if (matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    $('.metrics').animate([{ opacity: .55 }, { opacity: 1 }], { duration: 280 });
  }
}
for (const [key, task] of experiments) {
  const button = document.createElement('button');
  button.textContent = task.label;
  button.dataset.experiment = key;
  button.onclick = () => runExperiment(key);
  switches.append(button);
}
loadRun(rows);
runExperiment(location.hash.slice(1));
window.addEventListener('hashchange', () => runExperiment(location.hash.slice(1)));
