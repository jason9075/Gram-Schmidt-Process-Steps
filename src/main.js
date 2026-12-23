import { formatNumber as num, gramSchmidt } from './algorithm.js';
import { copy } from './copy.js';
import { samples } from './samples.js';
import { createScene } from './scene.js';

const $ = (id) => document.getElementById(id);
const PLAY_INTERVAL_MS = 4000;
const LANGUAGE_KEY = 'gram-schmidt-language';

function initialLanguage() {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    if (saved in copy) return saved;
  } catch { /* storage blocked: fall through */ }
  return navigator.language.startsWith('zh') ? 'zh' : 'en';
}

const state = {
  language: initialLanguage(),
  sample: 'worked',
  vectors: samples.worked().map((v) => [...v]),
  result: null,
  index: 0,
  timer: null,
};

const text = () => copy[state.language];
const currentStep = () => state.result.steps[state.index];

let view = null;

// ---------- maths typesetting ----------

const tex = (source, displayMode = false) => window.katex.renderToString(source, {
  displayMode, throwOnError: false, strict: false, trust: ({ command }) => command === '\\htmlClass',
});
const sym = (letter, i) => `\\htmlClass{c${i + 1}}{${letter}_${i + 1}}`;
const entry = (j, k) => `r_{${j + 1}${k + 1}}`;
const column = (v) => `\\begin{bmatrix}${v.map(num).join('\\\\')}\\end{bmatrix}`;
const row = (v) => `(${v.map(num).join(',\\ ')})`;
const signed = (value) => (value < 0 && num(value) !== '0' ? `(${num(value)})` : num(value));
const remainder = (step, before) => {
  // The vector after `count` subtractions: v_k, then v_k', v_k'', then u_k.
  const count = step.index + (before ? 0 : 1);
  if (count === 0) return sym('v', step.k);
  if (!before && step.last) return sym('u', step.k);
  return `\\htmlClass{c${step.k + 1}}{v_${step.k + 1}${"'".repeat(count)}}`;
};

function workings(step) {
  const { k, j } = step;
  const { u, e, r } = state.result;
  const v = state.vectors[k];
  if (step.type === 'start') {
    return [`${sym('u', k)} = ${sym('v', k)}`, `${sym('u', k)} = ${column(v)}`];
  }
  if (step.type === 'project') {
    const terms = e[j].map((value, i) => `${signed(value)}\\cdot${signed(v[i])}`).join(' + ');
    return [`${entry(j, k)} = ${sym('e', j)} \\cdot ${sym('v', k)}`, `= ${terms}`, `= \\mathbf{${num(step.coefficient)}}`];
  }
  if (step.type === 'subtract') {
    return [
      `${remainder(step, false)} = ${remainder(step, true)} - ${entry(j, k)}\\,${sym('e', j)}`,
      `= ${column(step.before)} - ${signed(step.coefficient)}${column(e[j])} = ${column(step.rest)}`,
    ];
  }
  if (step.type === 'normalize') {
    const squares = u[k].map((value) => `${signed(value)}^2`).join(' + ');
    const norm = `${entry(k, k)} = \\lVert ${sym('u', k)} \\rVert = \\sqrt{${squares}} = \\mathbf{${num(step.norm)}}`;
    return step.dependent
      ? [norm]
      : [norm, `${sym('e', k)} = \\frac{${sym('u', k)}}{${entry(k, k)}} = \\frac{1}{${num(step.norm)}}${column(u[k])} = ${column(e[k])}`];
  }
  return state.vectors.map((_, col) => {
    const terms = e.slice(0, col + 1).map((__, i) => `${signed(r[i][col])}\\,${sym('e', i)}`).join(' + ');
    return `${sym('v', col)} = ${terms}`;
  });
}

/** One-line result of a step for the running record. */
function summary(step) {
  const { k, j } = step;
  if (step.type === 'start') return `${sym('u', k)} = ${sym('v', k)} = ${row(step.rest)}`;
  if (step.type === 'project') return `${entry(j, k)} = ${sym('e', j)} \\cdot ${sym('v', k)} = ${num(step.coefficient)}`;
  if (step.type === 'subtract') return `${remainder(step, false)} = ${remainder(step, true)} - ${signed(step.coefficient)}\\,${sym('e', j)} = ${row(step.rest)}`;
  return step.dependent
    ? `${entry(k, k)} = \\lVert ${sym('u', k)} \\rVert = 0`
    : `${entry(k, k)} = ${num(step.norm)},\\quad ${sym('e', k)} = ${row(state.result.e[k])}`;
}

// ---------- rendering ----------

const name = (letter, i) => `<i>${letter}</i><sub>${i + 1}</sub>`;

/** Classes that draw the square brackets around a matrix. */
const edges = (row, col) => [col === 0 && ' left', col === 2 && ' right', row === 0 && ' first', row === 2 && ' last']
  .filter(Boolean).join('');

function renderInput() {
  const cells = [0, 1, 2].map((rowIndex) => `<div></div>${[0, 1, 2].map((col) => (
    `<div class="cell${edges(rowIndex, col)}"><input id="a-${rowIndex}-${col}" type="number" step="any" data-row="${rowIndex}" data-col="${col}" value="${state.vectors[col][rowIndex]}" aria-label="${text().entry(rowIndex, col)}"></div>`
  )).join('')}`).join('');
  $('matrix-a').innerHTML = `<div></div>${[0, 1, 2].map((i) => `<div class="head t${i + 1} h${i + 1}">${name('v', i)}</div>`).join('')}${cells}`;
}

function renderMatrix(root, { letter, value, status, rowNames }) {
  const heads = [0, 1, 2].map((i) => `<div class="head t${i + 1} h${i + 1}">${name(letter, i)}</div>`).join('');
  const body = [0, 1, 2].map((rowIndex) => {
    const cells = [0, 1, 2].map((col) => {
      const kind = status(rowIndex, col);
      const content = kind === 'unknown' ? '·' : num(value(rowIndex, col)).replace('-', '−');
      return `<div class="cell ${kind}${edges(rowIndex, col)}">${content}</div>`;
    }).join('');
    return `<div class="${rowNames ? `row-name t${rowIndex + 1}` : ''}">${rowNames ? name('e', rowIndex) : ''}</div>${cells}`;
  }).join('');
  root.innerHTML = `<div></div>${heads}${body}`;
}

function renderMatrices(step) {
  const { u, e } = state.result;
  const { type, k, j } = step;
  $('matrices').className = `matrices band now${k + 1}`;
  const commitsU = type === 'start' || (type === 'subtract' && step.last);
  const known = (count, isNow) => (_, col) => (col >= count ? 'unknown' : isNow && col === k ? 'now' : '');
  renderMatrix($('matrix-u'), { letter: 'u', value: (i, col) => u[col][i], status: known(step.uCount, commitsU) });
  renderMatrix($('matrix-q'), { letter: 'e', value: (i, col) => e[col][i], status: known(step.eCount, type === 'normalize') });
  renderMatrix($('matrix-r'), {
    letter: 'v',
    rowNames: true,
    value: (i, col) => step.r[i][col],
    status: (i, col) => {
      if (i > col) return 'fixed';
      if (step.r[i][col] === null) return 'unknown';
      const now = col === k && ((type === 'project' && i === j) || (type === 'normalize' && i === k));
      return now ? 'now' : '';
    },
  });
}

function renderRail() {
  const { steps } = state.result;
  const groups = [0, 1, 2, 'finish'].map((group) => steps
    .map((step, index) => ({ step, index }))
    .filter(({ step }) => (group === 'finish' ? step.type === 'finish' : step.type !== 'finish' && step.k === group)));
  $('rail').innerHTML = groups.map((items, group) => `<div class="rail-group h${(group + 1) % 4}" style="--n:${items.length}">${items.map(({ step, index }) => {
    const words = text().rail[step.type];
    const label = typeof words === 'function' ? words(step.j) : words;
    const full = text().steps[step.type](step).title.replace(/<[^>]+>/g, '');
    return `<button type="button" data-step="${index}" class="${index <= state.index ? 'done' : ''}" ${index === state.index ? 'aria-current="step"' : ''} aria-label="${text().stepOf(index + 1, steps.length)}: ${full}">${label}</button>`;
  }).join('')}</div>`).join('');
}

function renderColumns() {
  const visible = state.result.steps.slice(0, state.index + 1).map((step, index) => ({ step, index }));
  $('columns').innerHTML = [0, 1, 2].map((k) => {
    const items = visible.filter(({ step }) => step.k === k && step.type !== 'finish');
    const lines = items.map(({ step, index }) => (
      `<button type="button" data-step="${index}" ${index === state.index ? 'aria-current="step"' : ''}>${tex(summary(step))}</button>`
    )).join('');
    return `<div class="column h${k + 1}">${lines || `<p>${text().workEmpty(k)}</p>`}</div>`;
  }).join('');
}

function renderStep({ animate = false } = {}) {
  const step = currentStep();
  const { steps } = state.result;
  const words = text().steps[step.type](step);
  $('say').className = `say f${step.type === 'finish' ? 0 : step.k + 1}`;
  $('say').scrollTop = 0;
  $('count').textContent = text().stepOf(state.index + 1, steps.length);
  $('step-title').innerHTML = words.title;
  $('step-body').innerHTML = words.body;
  const [first, ...rest] = workings(step);
  $('maths').innerHTML = `<div>${tex(first)}</div>${rest.map((line) => `<div class="${step.type === 'finish' ? '' : 'numbers'}">${tex(line)}</div>`).join('')}`;
  $('back').disabled = state.index === 0;
  $('restart').disabled = state.index === 0;
  $('next').disabled = state.index === steps.length - 1;
  renderMatrices(step);
  renderRail();
  renderColumns();
  view?.show({ vectors: state.vectors, result: state.result, step }, { animate });
}

function renderPicker() {
  const names = { ...text().samples };
  if (state.sample !== 'custom') delete names.custom;
  $('sample').innerHTML = Object.entries(names).map(([key, label]) => `<option value="${key}">${label}</option>`).join('');
  $('sample').value = state.sample;
  $('shuffle').hidden = state.sample !== 'random';
}

function renderLanguage() {
  const words = text();
  document.documentElement.lang = words.lang;
  document.title = words.title;
  document.querySelectorAll('[data-text]').forEach((node) => { node.textContent = words[node.dataset.text]; });
  $('language').lang = state.language === 'en' ? 'zh-Hant' : 'en';
  $('play').textContent = state.timer ? words.pause : words.play;
  $('cards').innerHTML = words.experiments.map(({ sample, q, a }) => (
    `<article><p class="q">${q}</p><button type="button" data-sample="${sample}">${words.load}</button><details><summary>${words.answer}</summary><p>${a}</p></details></article>`
  )).join('');
  $('why').innerHTML = words.why;
  window.renderMathInElement($('why'), {
    delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }],
  });
  renderPicker();
  renderInput();
}

// ---------- actions ----------

function goTo(index, options = { animate: true }) {
  state.index = Math.max(0, Math.min(index, state.result.steps.length - 1));
  renderStep(options);
}

function stop() {
  clearInterval(state.timer);
  state.timer = null;
  $('play').textContent = text().play;
}

function play() {
  if (state.index === state.result.steps.length - 1) goTo(0);
  $('play').textContent = text().pause;
  state.timer = setInterval(() => {
    goTo(state.index + 1);
    if (state.index === state.result.steps.length - 1) stop();
  }, PLAY_INTERVAL_MS);
}

function setVectors(vectors, sample) {
  stop();
  state.vectors = vectors.map((v) => [...v]);
  state.sample = sample;
  state.result = gramSchmidt(state.vectors);
  renderPicker();
}

function loadSample(sample) {
  setVectors(samples[sample](), sample);
  renderInput();
  goTo(0, {});
}

function bindEvents() {
  const jump = (event) => {
    const button = event.target.closest('[data-step]');
    if (!button) return;
    const index = Number(button.dataset.step);
    stop();
    goTo(index);
    // The list was rebuilt, so put keyboard focus back on the same step.
    event.currentTarget.querySelector(`[data-step="${index}"]`)?.focus({ preventScroll: true });
  };
  $('rail').addEventListener('click', jump);
  $('columns').addEventListener('click', jump);
  $('back').addEventListener('click', () => { stop(); goTo(state.index - 1); });
  $('next').addEventListener('click', () => { stop(); goTo(state.index + 1); });
  $('restart').addEventListener('click', () => { stop(); goTo(0); });
  $('play').addEventListener('click', () => (state.timer ? stop() : play()));
  document.addEventListener('keydown', (event) => {
    if (event.target.closest('input, select, pre') || event.ctrlKey || event.metaKey || event.altKey) return;
    const change = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!change) return;
    event.preventDefault();
    stop();
    goTo(state.index + change);
  });

  $('sample').addEventListener('change', () => {
    if ($('sample').value !== 'custom') loadSample($('sample').value);
  });
  $('shuffle').addEventListener('click', () => loadSample('random'));
  $('cards').addEventListener('click', (event) => {
    const button = event.target.closest('[data-sample]');
    if (!button) return;
    loadSample(button.dataset.sample);
    document.querySelector('.stage').scrollIntoView({ block: 'start' });
  });

  $('matrix-a').addEventListener('input', (event) => {
    const { row: rowIndex, col } = event.target.dataset;
    const value = event.target.valueAsNumber;
    if (!Number.isFinite(value)) return; // half-typed, e.g. "-"
    const vectors = state.vectors.map((v) => [...v]);
    vectors[col][rowIndex] = value;
    setVectors(vectors, 'custom');
    goTo(state.index, {});
  });
  $('matrix-a').addEventListener('change', (event) => {
    const { row: rowIndex, col } = event.target.dataset;
    if (!Number.isFinite(event.target.valueAsNumber)) event.target.value = state.vectors[col][rowIndex];
  });

  $('language').addEventListener('click', () => {
    state.language = state.language === 'en' ? 'zh' : 'en';
    try { localStorage.setItem(LANGUAGE_KEY, state.language); } catch { /* not remembered */ }
    renderLanguage();
    renderStep();
  });

  if (!view) return;
  $('reset-view').addEventListener('click', () => view.resetView());
  $('box').addEventListener('change', () => view.setBox($('box').checked));
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => view.refreshColors());
}

function init() {
  try {
    view = createScene($('scene'), $('labels'));
  } catch (error) {
    console.error(error);
    $('view').innerHTML = '<p class="no-webgl" data-text="noWebgl"></p>';
  }
  state.result = gramSchmidt(state.vectors);
  renderLanguage();
  bindEvents();
  renderStep();
}

init();
