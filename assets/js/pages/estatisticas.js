import '../ui.js';
import { getJSON } from '../api.js';
import { crest } from '../components/match.js';
import { $, $$ } from '../lib/dom.js';
import { esc, formatDecimal } from '../lib/format.js';

// "better" indica o sentido em que o indicador é melhor (golos sofridos: menos é melhor).
const COLUMNS = {
  gf: { value: (team) => team.gf / team.played, better: 'desc' },
  ga: { value: (team) => team.ga / team.played, better: 'asc' },
  shots: { value: (team) => team.shots, better: 'desc' },
  possession: { value: (team) => team.possession, better: 'desc' },
};

const body = $('#teams-body');
const state = { teams: [], key: 'gf', dir: 'desc' };

function render() {
  const { value } = COLUMNS[state.key];
  const sign = state.dir === 'desc' ? -1 : 1;
  const rows = [...state.teams].sort((a, b) => sign * (value(a) - value(b)) || a.name.localeCompare(b.name));
  const maxGoals = Math.max(...state.teams.map((team) => COLUMNS.gf.value(team)));

  body.innerHTML = rows.map((team, index) => {
    const goals = COLUMNS.gf.value(team);
    return `<tr><td>${index + 1}</td><td class="team"><span class="t">${crest(team)}${esc(team.name)}</span></td>`
      + `<td><div class="metric"><b>${formatDecimal(goals)}</b><span class="bar-track"><span class="bar-fill" style="width:${(goals / maxGoals) * 100}%"></span></span></div></td>`
      + `<td>${formatDecimal(COLUMNS.ga.value(team))}</td>`
      + `<td class="col-opt">${formatDecimal(team.shots)}</td><td class="col-opt">${team.possession}%</td></tr>`;
  }).join('');

  for (const th of $$('th[data-sort]')) {
    const active = th.dataset.sort === state.key;
    th.classList.toggle('is-sorted', active);
    if (active) th.setAttribute('aria-sort', state.dir === 'asc' ? 'ascending' : 'descending');
    else th.removeAttribute('aria-sort');
  }
}

$('thead').addEventListener('click', (event) => {
  const th = event.target.closest('th[data-sort]');
  if (!th) return;

  const key = th.dataset.sort;
  state.dir = key === state.key ? (state.dir === 'desc' ? 'asc' : 'desc') : COLUMNS[key].better;
  state.key = key;
  render();
});

document.addEventListener('segmented:change', (event) => {
  if (event.target.dataset.segmented !== 'scope') return;
  const view = event.detail.button.dataset.view;
  for (const card of $$('[data-view]').filter((element) => element.tagName !== 'BUTTON')) {
    card.hidden = card.dataset.view !== view;
  }
});

for (const card of $$('[data-view]').filter((element) => element.tagName !== 'BUTTON')) {
  card.hidden = card.dataset.view !== 'equipas';
}

getJSON('teams.json')
  .then((data) => {
    state.teams = data.teams;
    render();
  })
  .catch((error) => console.error(error));
