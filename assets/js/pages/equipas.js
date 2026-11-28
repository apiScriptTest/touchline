import '../ui.js';
import { getJSON } from '../api.js';
import { formBadges } from '../components/match.js';
import { $, $$ } from '../lib/dom.js';
import { formatNumber } from '../lib/format.js';

const DETAILED_TEAM = 'A';

const list = $('.filter-list-teams');
const head = $('.team-head');
const details = $$('.stack > *').filter((element) => element !== head);
const nextGame = $('.next-game');

const empty = document.createElement('section');
empty.className = 'card state';
empty.hidden = true;
head.after(empty);

function standings(teams) {
  return teams
    .map((team) => ({ ...team, points: 3 * team.won + team.drawn, diff: team.gf - team.ga }))
    .sort((a, b) => b.points - a.points || b.diff - a.diff || b.gf - a.gf);
}

function showTeam(team, position, competition) {
  const crest = $('.crest', head);
  crest.textContent = team.code;
  crest.style.setProperty('--c', team.color);

  $('.team-name', head).textContent = team.name;
  $('.team-id p', head).textContent = `${competition} · ${position}.º lugar · ${team.points} pontos`;
  $('.team-form .form', head).outerHTML = formBadges(team.form);

  const signed = team.diff > 0 ? `+${formatNumber(team.diff)}` : formatNumber(team.diff).replace('-', '−');
  const figures = [team.played, `${team.won}-${team.drawn}-${team.lost}`, signed, team.points];
  $$('.figure b', head).forEach((element, index) => {
    element.textContent = figures[index];
  });

  const hasDetails = team.code === DETAILED_TEAM;
  for (const element of [...details, nextGame]) element.hidden = !hasDetails;
  empty.hidden = hasDetails;
  empty.textContent = `O perfil detalhado ainda só está disponível para a Equipa ${DETAILED_TEAM}.`;
}

async function init() {
  const data = await getJSON('teams.json');
  const table = standings(data.teams);

  list.addEventListener('click', (event) => {
    const item = event.target.closest('.filter-item');
    if (!item) return;
    event.preventDefault();

    for (const other of $$('.filter-item', list)) other.classList.toggle('is-active', other === item);
    const code = $('.crest', item).textContent.trim();
    const position = table.findIndex((team) => team.code === code);
    if (position >= 0) showTeam(table[position], position + 1, data.competition);
  });
}

init().catch((error) => console.error(error));
