import '../ui.js';
import { getJSON } from '../api.js';
import { crest, groupHead, matchRow } from '../components/match.js';
import { esc, formatNumber, formatOdd, formatPercent, formatTime, formatToday } from '../lib/format.js';
import { edgePercent, fairOdd } from '../lib/odds.js';

const FILTERS = [
  { id: 'all', label: 'Todos' },
  { id: 'live', label: 'Em direto' },
  { id: 'upcoming', label: 'Próximos' },
];
const OUTCOME_LABELS = ['1', 'X', '2'];

const els = {
  today: document.querySelector('[data-today]'),
  stats: document.getElementById('stats'),
  matches: document.getElementById('matches'),
  featured: document.getElementById('featured'),
  trends: document.getElementById('trends'),
};

const state = { data: null, filter: 'all', updatedAt: null };
let controller = null;

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
const byTime = (a, b) => a.time.localeCompare(b.time);

function renderStats({ stats }) {
  els.stats.innerHTML = stats
    .map((item) => `<div${item.live ? ' class="is-live"' : ''}><b>${formatNumber(item.value)}</b><span>${esc(item.label)}</span></div>`)
    .join('');
}

function renderMatches() {
  const { matches, competitions, teams } = state.data;
  const live = matches.filter((match) => match.status === 'live');
  const upcoming = matches.filter((match) => match.status === 'upcoming');
  const counts = { all: live.length + upcoming.length, live: live.length, upcoming: upcoming.length };

  const tabs = FILTERS.map(({ id, label }) => {
    const active = id === state.filter;
    return `<button type="button" class="${active ? 'is-active' : ''}" data-filter="${id}" aria-pressed="${active}">${label}<span class="count">${counts[id]}</span></button>`;
  }).join('');

  const groups = [];
  if (state.filter !== 'upcoming' && live.length) {
    groups.push(groupHead({ title: 'Em direto', sub: plural(live.length, 'jogo', 'jogos'), live: true })
      + live.map((match) => matchRow(match, teams)).join(''));
  }
  if (state.filter !== 'live') {
    for (const competition of competitions) {
      const rows = upcoming.filter((match) => match.competition === competition.id).sort(byTime);
      if (!rows.length) continue;
      groups.push(groupHead({ title: competition.name, sub: competition.round, code: competition.code, color: competition.color })
        + rows.map((match) => matchRow(match, teams)).join(''));
    }
  }

  const body = groups.length ? groups.join('') : '<div class="state">Sem jogos para este filtro.</div>';
  const updated = state.updatedAt ? `Atualizado às ${formatTime(state.updatedAt)}` : '';

  els.matches.innerHTML = `<div class="card-head"><div><h2>Em direto e próximos jogos</h2><p class="g-sub">${updated}</p></div>`
    + `<div class="card-tools"><div class="segmented" role="group" aria-label="Filtrar jogos">${tabs}</div>`
    + '<button type="button" class="icon-btn" data-refresh aria-label="Atualizar dados" title="Atualizar">↻</button></div></div>'
    + body;
}

function renderFeatured() {
  const { featured, matches, teams, competitions } = state.data;
  const match = matches.find((item) => item.id === featured.matchId);
  if (!match) {
    els.featured.innerHTML = '<div class="state">Sem jogo em destaque.</div>';
    return;
  }

  const home = teams[match.home];
  const away = teams[match.away];
  const competition = competitions.find((item) => item.id === match.competition);
  const [pHome, pDraw, pAway] = featured.probabilities;
  const edges = match.odds.map((odd, i) => edgePercent(featured.probabilities[i], odd));
  const best = edges.indexOf(Math.max(...edges));
  const hasValue = edges[best] > 0;

  const chip = hasValue ? `<span class="chip-value">Value ${formatPercent(edges[best], { signed: true })}</span>` : '';
  const oddCells = match.odds
    .map((odd, i) => `<span class="odd${hasValue && i === best ? ' best' : ''}"><small>${OUTCOME_LABELS[i]}</small><b>${formatOdd(odd)}</b></span>`)
    .join('');
  const note = hasValue
    ? `Odd de mercado ${formatOdd(match.odds[best])} contra odd justa ${formatOdd(fairOdd(featured.probabilities[best]))}, para uma probabilidade estimada de ${featured.probabilities[best]}%.`
    : 'Não foi identificado valor nas odds atuais.';

  els.featured.innerHTML = `<div class="card-head"><span class="eyebrow">Jogo em destaque</span>${chip}</div>`
    + `<div class="versus"><div class="side">${crest(home, ' crest-lg')}${esc(home.name)}</div>`
    + `<div class="center"><span class="eyebrow">${esc(competition?.name ?? '')}</span><span class="kickoff">${esc(match.time)}</span></div>`
    + `<div class="side">${crest(away, ' crest-lg')}${esc(away.name)}</div></div>`
    + `<div><div class="prob-bar"><span style="width:${pHome}%;background:${esc(home.color)}"></span><span style="width:${pDraw}%;background:#6b737a"></span><span style="width:${pAway}%;background:${esc(away.color)}"></span></div>`
    + `<div class="prob-labels"><span>${pHome}%</span><span class="muted">${pDraw}% empate</span><span>${pAway}%</span></div></div>`
    + `<div class="odds">${oddCells}</div><p class="muted feat-note">${note}</p>`;
}

function renderTrends() {
  const { trends } = state.data;
  const bars = trends.items
    .map((item) => `<div class="bar"><span>${esc(item.label)}</span><span class="bar-track"><span class="bar-fill" style="width:${Math.min(Math.max(item.value, 0), 100)}%"></span></span><span>${formatNumber(item.value)}%</span></div>`)
    .join('');
  els.trends.innerHTML = `<div class="card-head"><h2>${esc(trends.title)}</h2></div><p class="muted feat-note">${esc(trends.description)}</p><div class="bars">${bars}</div>`;
}

function render() {
  for (const element of [els.stats, els.featured, els.trends]) element.hidden = false;
  renderStats(state.data);
  renderMatches();
  renderFeatured();
  renderTrends();
}

function renderError() {
  for (const element of [els.stats, els.featured, els.trends]) element.hidden = true;
  els.matches.innerHTML = '<div class="state"><p>Não foi possível carregar os dados.</p>'
    + '<button type="button" class="btn-ghost" data-refresh>Tentar novamente</button></div>';
}

function setBusy(busy) {
  els.matches.setAttribute('aria-busy', String(busy));
  els.matches.querySelector('[data-refresh]')?.toggleAttribute('disabled', busy);
}

async function load() {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  setBusy(true);

  try {
    state.data = await getJSON('dashboard.json', { signal });
    state.updatedAt = new Date();
    render();
  } catch (error) {
    if (error.name === 'AbortError') return;
    console.error(error);
    renderError();
  } finally {
    if (!signal.aborted) setBusy(false);
  }
}

els.matches.addEventListener('click', (event) => {
  const filter = event.target.closest('[data-filter]');
  if (filter) {
    state.filter = filter.dataset.filter;
    renderMatches();
    els.matches.querySelector(`[data-filter="${state.filter}"]`)?.focus();
    return;
  }
  if (event.target.closest('[data-refresh]')) load();
});

if (els.today) els.today.textContent = `${formatToday()}: jogos, odds e tendências.`;
load();
