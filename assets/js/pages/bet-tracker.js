import '../ui.js';
import { getJSON } from '../api.js';
import { $, $$ } from '../lib/dom.js';
import { cumulativeProfit, LOST, PENDING, profit, summarize, WON } from '../lib/bets.js';
import { esc, formatMoney, formatOdd, formatPercent, formatShortDate } from '../lib/format.js';
import { load, save } from '../lib/storage.js';

const STORAGE_KEY = 'bets';
const BANKROLL = 500;
const RESULTS = {
  [WON]: { label: 'Ganha', className: 'status-ok' },
  [LOST]: { label: 'Perdida', className: 'status-bad' },
  [PENDING]: { label: 'Pendente', className: 'status-warn' },
};

const els = {
  stats: $('#bet-stats'),
  chart: $('#bet-chart'),
  chartCount: $('#chart-count'),
  rows: $('#bet-rows'),
  metrics: $('#bet-metrics'),
  form: $('#bet-form'),
  error: $('#bet-error'),
};
const state = { bets: [], filter: 'all' };

const money = (value, options) => formatMoney(value, options);
const tone = (value) => (value > 0 ? 'pos' : value < 0 ? 'neg' : 'muted');
const newId = () => globalThis.crypto?.randomUUID?.() ?? `bet-${Date.now()}`;

async function loadSeed() {
  const { bets } = await getJSON('bets.json');
  return bets;
}

function persist() {
  save(STORAGE_KEY, state.bets);
}

function renderStats(summary) {
  const dash = '—';
  const cells = [
    [money(summary.profit, { signed: true }), 'lucro', tone(summary.profit)],
    [formatPercent(summary.roi, { signed: true }), 'ROI', tone(summary.roi)],
    [summary.yield === null ? dash : formatPercent(summary.yield, { signed: true }), 'yield', tone(summary.yield ?? 0)],
    [summary.winRate === null ? dash : formatPercent(summary.winRate, { digits: 0 }), 'taxa de acerto', ''],
  ];
  els.stats.innerHTML = cells
    .map(([value, label, className]) => `<div${className && className !== 'muted' ? ` class="${className}"` : ''}><b>${value}</b><span>${label}</span></div>`)
    .join('');
}

function renderChart() {
  const points = cumulativeProfit(state.bets);
  els.chartCount.textContent = `Acumulado · ${points.length - 1} apostas fechadas`;

  if (points.length < 2) {
    els.chart.innerHTML = '<div class="state">Sem apostas fechadas.</div>';
    return;
  }

  const low = Math.min(...points) - 1;
  const high = Math.max(...points) + 2;
  const y = (value) => ((high - value) / (high - low)) * 100;
  const line = points.map((value, index) => `${((index / (points.length - 1)) * 300).toFixed(1)},${y(value).toFixed(1)}`).join(' ');

  els.chart.innerHTML = '<div class="chart"><svg viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-label="Evolução do lucro acumulado">'
    + `<line class="chart-zero" x1="0" y1="${y(0).toFixed(1)}" x2="300" y2="${y(0).toFixed(1)}"/>`
    + `<polyline class="chart-line" points="${line}"/></svg></div>`;
}

function renderRows() {
  const visible = state.bets.filter((bet) => state.filter === 'all' || bet.result === state.filter);

  els.rows.innerHTML = visible.length
    ? visible.map((bet) => {
      const result = RESULTS[bet.result];
      const gain = profit(bet);
      const settle = bet.result === PENDING
        ? `<button type="button" class="mini-btn" data-action="won" data-id="${esc(bet.id)}">Ganha</button><button type="button" class="mini-btn" data-action="lost" data-id="${esc(bet.id)}">Perdida</button>`
        : '';
      return `<tr><td class="col-opt">${esc(bet.date)}</td>`
        + `<td class="team"><div class="pick"><b>${esc(bet.market)}</b><small>${esc(bet.game)}</small></div></td>`
        + `<td>${formatOdd(bet.odd)}</td><td class="col-opt">${money(bet.stake)}</td>`
        + `<td><span class="status ${result.className}">${result.label}</span></td>`
        + `<td class="profit ${bet.result === PENDING ? 'muted' : tone(gain)}">${bet.result === PENDING ? '—' : money(gain, { signed: true })}</td>`
        + `<td><div class="row-actions">${settle}<button type="button" class="mini-btn is-danger" data-action="remove" data-id="${esc(bet.id)}" aria-label="Remover aposta">Remover</button></div></td></tr>`;
    }).join('')
    : '<tr><td colspan="7" class="state-cell">Sem apostas para este filtro.</td></tr>';

  const counts = {
    all: state.bets.length,
    [PENDING]: state.bets.filter((bet) => bet.result === PENDING).length,
    [WON]: state.bets.filter((bet) => bet.result === WON).length,
    [LOST]: state.bets.filter((bet) => bet.result === LOST).length,
  };
  for (const button of $$('[data-filter]')) $('.count', button).textContent = counts[button.dataset.filter];
}

function renderMetrics(summary) {
  const dash = '—';
  const rows = [
    ['Banca inicial', money(BANKROLL)],
    ['Odd média', summary.averageOdd === null ? dash : formatOdd(summary.averageOdd)],
    ['Valor médio', summary.averageStake === null ? dash : money(summary.averageStake)],
    ['Em jogo', `${money(summary.pendingStake)} · ${summary.pendingCount} ${summary.pendingCount === 1 ? 'aposta' : 'apostas'}`],
  ];
  els.metrics.innerHTML = rows.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('');
}

function render() {
  const summary = summarize(state.bets, BANKROLL);
  renderStats(summary);
  renderChart();
  renderRows();
  renderMetrics(summary);
}

function parseNumber(value) {
  return Number(String(value).trim().replace(',', '.'));
}

function showError(message) {
  els.error.textContent = message;
  els.error.hidden = !message;
}

els.form.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(els.form);
  const game = String(data.get('game')).trim();
  const market = String(data.get('market')).trim();
  const odd = parseNumber(data.get('odd'));
  const stake = parseNumber(data.get('stake'));

  if (!game || !market) return showError('Indica o jogo e o mercado.');
  if (!Number.isFinite(odd) || odd < 1.01) return showError('A odd deve ser 1,01 ou superior.');
  if (!Number.isFinite(stake) || stake <= 0) return showError('O valor apostado deve ser superior a zero.');

  showError('');
  state.bets.unshift({ id: newId(), date: formatShortDate(), market, game, odd, stake, result: PENDING });
  persist();
  render();
  els.form.reset();
  $('input', els.form).focus();
});

els.rows.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;

  const index = state.bets.findIndex((bet) => bet.id === button.dataset.id);
  if (index < 0) return;

  const { action } = button.dataset;
  if (action === 'remove') state.bets.splice(index, 1);
  else state.bets[index].result = action === 'won' ? WON : LOST;

  persist();
  render();
});

document.addEventListener('segmented:change', (event) => {
  if (event.target.dataset.segmented !== 'betFilter') return;
  state.filter = event.detail.button.dataset.filter;
  renderRows();
});

$('#bet-reset').addEventListener('click', async () => {
  if (!window.confirm('Repor as apostas iniciais? As apostas registadas serão apagadas.')) return;
  state.bets = await loadSeed();
  persist();
  render();
});

async function init() {
  const stored = load(STORAGE_KEY);
  if (Array.isArray(stored)) {
    state.bets = stored;
  } else {
    state.bets = await loadSeed();
    persist();
  }
  render();
}

init().catch((error) => console.error(error));
