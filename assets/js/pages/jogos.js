import '../ui.js';
import { $, $$ } from '../lib/dom.js';

const WEEKDAYS = {
  Seg: 'Segunda-feira', Ter: 'Terça-feira', Qua: 'Quarta-feira', Qui: 'Quinta-feira',
  Sex: 'Sexta-feira', 'Sáb': 'Sábado', Dom: 'Domingo',
};

const board = $('.matches');
const dayLabel = $('.toolbar > .muted');
const dayStrip = $('.day-strip');
const dataDay = $('.day.is-active b')?.textContent;
const state = { status: 'all', competition: 'all', day: dataDay };

const empty = document.createElement('div');
empty.className = 'state';
empty.hidden = true;
board.append(empty);

function statusOf(row) {
  if (row.classList.contains('is-final')) return 'final';
  return $('.m-time.live', row) ? 'live' : 'upcoming';
}

function readGroups() {
  const groups = [];
  let current = null;
  for (const element of board.children) {
    if (element.classList.contains('group-head')) {
      current = { head: element, name: $('.g-title', element).lastChild.textContent.trim(), rows: [] };
      groups.push(current);
    } else if (element.classList.contains('match') && current) {
      current.rows.push({ element, status: statusOf(element) });
    }
  }
  return groups;
}

const groups = readGroups();

function apply() {
  const noData = state.day !== dataDay;
  let visible = 0;

  for (const group of groups) {
    const inCompetition = state.competition === 'all' || group.name === state.competition;
    let shown = 0;
    for (const row of group.rows) {
      const show = !noData && inCompetition && (state.status === 'all' || row.status === state.status);
      row.element.hidden = !show;
      if (show) shown += 1;
    }
    group.head.hidden = shown === 0;
    visible += shown;
  }

  empty.hidden = visible > 0;
  empty.textContent = noData ? 'Sem jogos carregados para este dia.' : 'Sem jogos para estes filtros.';
}

document.addEventListener('segmented:change', (event) => {
  if (event.target.dataset.segmented !== 'status') return;
  state.status = event.detail.button.dataset.status;
  apply();
});

dayStrip.addEventListener('click', (event) => {
  const day = event.target.closest('.day');
  if (!day) return;
  event.preventDefault();

  for (const item of $$('.day', dayStrip)) {
    item.classList.toggle('is-active', item === day);
    if (item === day) item.setAttribute('aria-current', 'date');
    else item.removeAttribute('aria-current');
  }

  state.day = $('b', day).textContent;
  const weekday = WEEKDAYS[$('span', day).textContent.trim()];
  if (dayLabel && weekday) dayLabel.textContent = `${weekday}, ${state.day} de novembro`;
  apply();
});

$('.filter-list').addEventListener('click', (event) => {
  const item = event.target.closest('.filter-item');
  if (!item) return;
  event.preventDefault();

  for (const other of $$('.filter-item')) other.classList.toggle('is-active', other === item);
  const name = $('span:not(.count)', item).textContent.trim();
  state.competition = name === 'Todas' ? 'all' : name;
  apply();
});
