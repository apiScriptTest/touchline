import '../ui.js';
import { getJSON } from '../api.js';
import { $ } from '../lib/dom.js';
import { esc, formatOdd, formatPercent } from '../lib/format.js';
import { margin } from '../lib/odds.js';
import { getPreferences } from '../lib/preferences.js';

const FORMAT_LABELS = { decimal: 'decimais', fractional: 'fracionárias', american: 'americanas' };

const table = $('#odds-table');
const marketLabel = $('#odds-market');
const formatLabel = $('#odds-format');
let data = null;

const operatorCell = (name) =>
  `<td class="team"><span class="t"><i class="crest" style="--c:#64748b">${esc(name.slice(-1))}</i>${esc(name)}</span></td>`;

function render(marketId) {
  const market = data.markets[marketId];
  const rows = data.operators.map((operator) => ({ name: operator.name, odds: operator.odds[marketId] }));
  const count = market.outcomes.length;
  const best = market.outcomes.map((_, index) => Math.max(...rows.map((row) => row.odds[index])));
  const average = market.outcomes.map((_, index) => rows.reduce((sum, row) => sum + row.odds[index], 0) / rows.length);
  const averageMargin = rows.reduce((sum, row) => sum + margin(row.odds), 0) / rows.length;

  const head = `<thead><tr><th class="team">Operador</th>${market.outcomes.map((outcome) => `<th>${esc(outcome)}</th>`).join('')}<th class="col-opt">Margem</th></tr></thead>`;
  const body = rows.map((row) => {
    const cells = row.odds.map((odd, index) => `<td><span class="o${odd === best[index] ? ' best' : ''}">${formatOdd(odd)}</span></td>`).join('');
    return `<tr>${operatorCell(row.name)}${cells}<td class="margin col-opt">${formatPercent(margin(row.odds))}</td></tr>`;
  }).join('');
  const foot = `<tfoot><tr><td>Melhor odd</td>${best.map((odd) => `<td>${formatOdd(odd)}</td>`).join('')}<td class="col-opt">${formatPercent(margin(best))}</td></tr>`
    + `<tr><td>Média</td>${average.map((odd) => `<td>${formatOdd(odd)}</td>`).join('')}<td class="col-opt">${formatPercent(averageMargin)}</td></tr></tfoot>`;

  table.innerHTML = `${head}<tbody>${body}</tbody>${foot}`;
  table.dataset.columns = String(count);
  marketLabel.textContent = market.label;
}

document.addEventListener('segmented:change', (event) => {
  if (event.target.dataset.segmented === 'market' && data) render(event.detail.button.dataset.market);
});

getJSON('odds.json')
  .then((json) => {
    data = json;
    formatLabel.textContent = `Odds ${FORMAT_LABELS[getPreferences().oddsFormat]} · ${data.operators.length} operadores`;
    render('1x2');
  })
  .catch((error) => console.error(error));
