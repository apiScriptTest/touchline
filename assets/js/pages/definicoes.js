import '../ui.js';
import { $, $$ } from '../lib/dom.js';
import { getPreferences, setPreference } from '../lib/preferences.js';

const SAVED_MESSAGE_MS = 2000;

const status = $('#save-status');
const currency = $('#pref-currency');
const oddsFormat = $('[data-segmented="oddsFormat"]');
let timer = null;

function confirmSaved() {
  status.textContent = 'Preferências guardadas';
  clearTimeout(timer);
  timer = setTimeout(() => {
    status.textContent = '';
  }, SAVED_MESSAGE_MS);
}

// Estado inicial a partir das preferências guardadas
const preferences = getPreferences();
currency.value = preferences.currency;
for (const button of $$('button', oddsFormat)) {
  const active = button.dataset.value === preferences.oddsFormat;
  button.classList.toggle('is-active', active);
  button.setAttribute('aria-pressed', String(active));
}

document.addEventListener('segmented:change', (event) => {
  if (event.target.dataset.segmented !== 'oddsFormat') return;
  setPreference('oddsFormat', event.detail.button.dataset.value);
  confirmSaved();
});

currency.addEventListener('change', () => {
  setPreference('currency', currency.value);
  confirmSaved();
});

// Secção ativa na navegação lateral
const links = $$('.settings-nav a');
const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    for (const link of links) link.classList.toggle('is-active', link.getAttribute('href') === `#${entry.target.id}`);
  }
}, { rootMargin: '-20% 0px -65% 0px' });

for (const section of $$('.settings-main > section')) observer.observe(section);
