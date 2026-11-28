import { $$ } from './lib/dom.js';
import { formatOdd } from './lib/format.js';

// Menu lateral em ecrãs pequenos
const toggle = document.getElementById('nav-toggle');

if (toggle) {
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') toggle.checked = false;
  });

  for (const link of $$('.nav a')) {
    link.addEventListener('click', () => {
      toggle.checked = false;
    });
  }
}

// Controlos segmentados: marcam o botão ativo e emitem "segmented:change"
document.addEventListener('click', (event) => {
  const button = event.target.closest('.segmented[data-segmented] button');
  if (!button) return;

  const group = button.closest('.segmented');
  for (const item of group.querySelectorAll('button')) {
    const active = item === button;
    item.classList.toggle('is-active', active);
    item.setAttribute('aria-pressed', String(active));
  }
  group.dispatchEvent(new CustomEvent('segmented:change', { bubbles: true, detail: { button } }));
});

// Odds escritas no HTML (data-odd) seguem o formato escolhido nas definições
for (const element of $$('[data-odd]')) {
  element.textContent = formatOdd(Number(element.dataset.odd));
}
