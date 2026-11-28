import { PAGES_BASE_URL } from '../config.js';
import { esc, formatOdd } from '../lib/format.js';

const FORM_CLASS = { V: 'w', E: 'd', D: 'l' };

export function crest(team, modifier = '') {
  return `<i class="crest${modifier}" style="--c:${esc(team.color)}">${esc(team.code)}</i>`;
}

export function formBadges(sequence = '') {
  const items = [...sequence].map((result) => `<i class="${FORM_CLASS[result] ?? 'd'}">${esc(result)}</i>`);
  return `<span class="form">${items.join('')}</span>`;
}

export function oddsCells(odds) {
  const cells = odds.map((odd) => `<span class="o">${formatOdd(odd)}</span>`);
  return `<div class="m-odds">${cells.join('')}</div>`;
}

const teamLine = (team) => `<span class="t">${crest(team)}${esc(team.name)}</span>`;

function scoreBlock([home, away]) {
  const loser = (own, other) => (own < other ? ' class="lose"' : '');
  return `<div class="m-score"><b${loser(home, away)}>${home}</b><b${loser(away, home)}>${away}</b></div>`;
}

/** Cabeçalho de um grupo de jogos (competição ou "Em direto"). */
export function groupHead({ title, sub = '', code = '', color = '', live = false, columns = true }) {
  const lead = live
    ? '<i class="live-dot"></i>'
    : `<i class="crest" style="--c:${esc(color)}">${esc(code)}</i>`;
  const cols = columns ? '<span class="g-cols"><span>1</span><span>X</span><span>2</span></span>' : '';
  return `<div class="group-head"><span class="g-title">${lead}${esc(title)}</span><span class="g-sub">${esc(sub)}</span>${cols}</div>`;
}

/** Linha da lista de jogos. Aceita jogos em direto, por jogar e terminados. */
export function matchRow(match, teams) {
  const isLive = match.status === 'live';
  const isFinal = match.status === 'finished';

  let time = `<span class="m-time">${esc(match.time ?? '')}</span>`;
  if (isLive) time = `<span class="m-time live">${esc(match.minute)}</span>`;
  if (isFinal) time = '<span class="m-time">FT</span>';

  const score = match.score ? scoreBlock(match.score) : '';
  const form = !match.score && match.form
    ? `<div class="m-form">${formBadges(match.form.home)}${formBadges(match.form.away)}</div>`
    : '';
  const odds = match.odds ? oddsCells(match.odds) : '';

  return `<a class="match${isFinal ? ' is-final' : ''}" href="${PAGES_BASE_URL}analise-de-jogos.html">`
    + `${time}<div class="m-teams">${teamLine(teams[match.home])}${teamLine(teams[match.away])}</div>${score}${form}${odds}</a>`;
}
