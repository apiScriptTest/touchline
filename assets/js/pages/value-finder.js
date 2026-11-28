import '../ui.js';
import { getJSON } from '../api.js';
import { $ } from '../lib/dom.js';
import { esc, formatDecimal, formatNumber, formatOdd, formatPercent } from '../lib/format.js';
import { evaluatePick } from '../lib/odds.js';

// Escala da barra de intervalo (probabilidade, em %).
const SCALE_MIN = 20;
const SCALE_MAX = 80;

const stats = $('#value-stats');
const body = $('#value-body');
const minValue = $('#min-value');
let data = null;

const position = (value) => Math.min(100, Math.max(0, ((value - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * 100));
const signed = (value) => formatPercent(value, { signed: true });

function renderRow(pick) {
  const { probability: p, uncertainty: u } = pick;
  const left = position(p - u);
  const width = position(p + u) - left;
  const badge = pick.robust
    ? '<span class="status status-ok">Robusto</span>'
    : '<span class="status status-warn">Incerto</span>';

  return `<tr><td class="team"><div class="pick"><b>${esc(pick.selection)}</b><small>${esc(pick.game)} · ${esc(pick.time)}</small></div></td>`
    + `<td>${formatOdd(pick.odd)}</td><td class="col-opt">${formatOdd(pick.fair)}</td>`
    + `<td class="est"><div class="estimate"><div class="range"><span class="range-fill" style="left:${left}%;width:${width}%"></span><span class="range-tick" style="left:${position(pick.implied)}%"></span></div><span>${p}% ± ${u} p.p.</span></div></td>`
    + `<td><div class="edge"><b>${signed(pick.edge)}</b><small>${signed(pick.low)} a ${signed(pick.high)}</small></div></td><td>${badge}</td></tr>`;
}

function render() {
  const threshold = Number(minValue.value);
  const picks = data.picks
    .map((pick) => ({ ...pick, ...evaluatePick(pick) }))
    .filter((pick) => pick.edge >= threshold)
    .sort((a, b) => b.edge - a.edge);

  const average = picks.length ? picks.reduce((sum, pick) => sum + pick.edge, 0) / picks.length : null;
  const cells = [
    [formatNumber(picks.length), 'oportunidades'],
    [average === null ? '—' : signed(average), 'valor médio'],
    [formatNumber(picks.filter((pick) => pick.robust).length), 'robustas'],
    [formatNumber(data.gamesAnalyzed), 'jogos analisados'],
  ];

  stats.innerHTML = cells.map(([value, label]) => `<div><b>${value}</b><span>${label}</span></div>`).join('');
  body.innerHTML = picks.length
    ? picks.map(renderRow).join('')
    : `<tr><td colspan="6" class="state-cell">Sem oportunidades com valor igual ou superior a ${formatDecimal(threshold, 0)}%.</td></tr>`;
}

minValue.addEventListener('change', () => data && render());

getJSON('value.json')
  .then((json) => {
    data = json;
    render();
  })
  .catch((error) => console.error(error));
