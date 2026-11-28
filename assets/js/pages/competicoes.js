import '../ui.js';
import { $ } from '../lib/dom.js';

const AVAILABLE = 'L1';
const panel = $('.dash');

const empty = document.createElement('section');
empty.className = 'card state';
empty.hidden = true;
panel.before(empty);

document.addEventListener('segmented:change', (event) => {
  if (event.target.dataset.segmented !== 'competition') return;

  const button = event.detail.button;
  const available = button.dataset.competition === AVAILABLE;
  panel.hidden = !available;
  empty.hidden = available;
  empty.textContent = `Os dados de ${button.lastChild.textContent.trim()} ainda não estão disponíveis.`;
});
