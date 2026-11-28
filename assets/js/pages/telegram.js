import '../ui.js';
import { $, $$ } from '../lib/dom.js';
import { esc } from '../lib/format.js';
import { load, save } from '../lib/storage.js';
import {
  LEG_DEFAULTS, MARKET_SUGGESTIONS, MAX_LEGS, PRESETS,
  buildCaption, normalizeTicket, ticketFileName,
} from '../lib/telegram.js';
import { drawTicket } from '../lib/ticket.js';

const STORAGE_KEY = 'telegram-oddzen-v3';
const PREVIOUS_KEY = 'telegram-oddzen-v2';
const LEGACY_KEY = 'telegram-oddzen';
const PRESETS_KEY = 'telegram-oddzen-presets';
const MAX_SAVED = 20;
const STATUS_MS = 2500;
const FONTS = ['700 32px Inter', '800 54px Inter', '700 20px "Space Mono"', '400 18px "Space Mono"'];

const APPEARANCE = { theme: 'gold', brand: 'ODD ZEN', site: '', partner: '', units: '1' };
const APPEARANCE_FIELDS = ['brand', 'site', 'partner', 'units'];

const clone = (value) => JSON.parse(JSON.stringify(value));
const freshLegs = (legs) => clone(legs).map((leg) => ({ ...LEG_DEFAULTS, ...leg }));
const defaultState = () => ({ ...APPEARANCE, legs: freshLegs(PRESETS[0].legs) });

function migrate(old) {
  const legKeys = Object.keys(LEG_DEFAULTS);
  const leg = { ...LEG_DEFAULTS };
  for (const key of legKeys) if (old[key] != null) leg[key] = old[key];
  const state = { ...APPEARANCE, legs: [leg] };
  for (const key of ['theme', ...APPEARANCE_FIELDS]) if (old[key] != null) state[key] = old[key];
  return state;
}

function initialState() {
  const stored = load(STORAGE_KEY, null);
  if (stored && Array.isArray(stored.legs) && stored.legs.length) {
    return { ...APPEARANCE, ...stored, legs: freshLegs(stored.legs).slice(0, MAX_LEGS) };
  }
  // Versão anterior: mantém seleções e dados, mas adota o tema dourado da marca.
  const previous = load(PREVIOUS_KEY, null);
  if (previous && Array.isArray(previous.legs) && previous.legs.length) {
    return { ...APPEARANCE, ...previous, theme: 'gold', legs: freshLegs(previous.legs).slice(0, MAX_LEGS) };
  }
  const legacy = load(LEGACY_KEY, null);
  return legacy ? migrate(legacy) : defaultState();
}

const els = {
  form: $('#ticket-form'),
  canvas: $('#ticket'),
  errors: $('#ticket-errors'),
  status: $('#ticket-status'),
  caption: $('#caption'),
  share: $('#share'),
  logo: $('#logo'),
  legs: $('#legs'),
  legsCount: $('#legs-count'),
  addLeg: $('#add-leg'),
  size: $('#ticket-size'),
  builtin: $('#preset-builtin'),
  saved: $('#preset-saved'),
  presetName: $('#preset-name'),
};

const state = initialState();
let savedPresets = load(PRESETS_KEY, []);
if (!Array.isArray(savedPresets)) savedPresets = [];
let logo = null;
let mark = null;
let frame = 0;
let statusTimer = null;

function say(message) {
  els.status.textContent = message;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => {
    els.status.textContent = '';
  }, STATUS_MS);
}

/* ---------- Seleções ---------- */

const TYPES = [['live', 'Ao vivo'], ['pre', 'Pré-jogo'], ['result', 'Resultado']];

const field = (index, name, label, value, attrs = '') =>
  `<label class="field-group"><span class="eyebrow">${label}</span><input class="input" data-field="${name}" value="${esc(value)}" autocomplete="off" ${attrs}></label>`;

function legTemplate(leg, index, total) {
  const live = leg.type === 'live';
  const pre = leg.type === 'pre';
  const result = leg.type === 'result';
  const segmented = TYPES.map(
    ([value, label]) => `<button type="button" data-value="${value}" class="${leg.type === value ? 'is-active' : ''}" aria-pressed="${leg.type === value}">${label}</button>`,
  ).join('');

  return `<fieldset class="leg" data-leg="${index}">
<div class="leg-head"><strong>${total > 1 ? `Seleção ${index + 1}` : 'Seleção'}</strong>
<div class="leg-tools">
${index > 0 ? '<button type="button" class="mini-btn" data-action="up" aria-label="Subir">↑</button>' : ''}
${index < total - 1 ? '<button type="button" class="mini-btn" data-action="down" aria-label="Descer">↓</button>' : ''}
${total < MAX_LEGS ? '<button type="button" class="mini-btn" data-action="duplicate">Duplicar</button>' : ''}
${total > 1 ? '<button type="button" class="mini-btn is-danger" data-action="remove">Remover</button>' : ''}
</div></div>
<div class="segmented" data-segmented="type" role="group" aria-label="Tipo">${segmented}</div>
${field(index, 'competition', 'Competição', leg.competition, 'placeholder="Liga 1"')}
<div class="form-grid">${field(index, 'home', 'Casa', leg.home, 'placeholder="Equipa A"')}${field(index, 'away', 'Fora', leg.away, 'placeholder="Equipa B"')}</div>
${live || result ? `<div class="form-grid">${field(index, 'homeGoals', 'Golos casa', leg.homeGoals, 'type="number" min="0" step="1"')}${field(index, 'awayGoals', 'Golos fora', leg.awayGoals, 'type="number" min="0" step="1"')}</div>` : ''}
${live ? field(index, 'minute', 'Minuto', leg.minute, 'type="number" min="0" max="130" step="1"') : ''}
${pre ? `<div class="form-grid">${field(index, 'date', 'Data', leg.date, 'type="date"')}${field(index, 'time', 'Hora', leg.time, 'type="time"')}</div>` : ''}
${result ? `<label class="field-group"><span class="eyebrow">Estado da seleção</span><select class="input" data-field="result"><option value="won"${leg.result === 'won' ? ' selected' : ''}>Ganha</option><option value="lost"${leg.result === 'lost' ? ' selected' : ''}>Perdida</option><option value="void"${leg.result === 'void' ? ' selected' : ''}>Anulada</option></select></label>` : ''}
${field(index, 'market', 'Mercado', leg.market, 'placeholder="Equipa B: Golos" list="markets"')}
${field(index, 'selection', 'Seleção', leg.selection, 'placeholder="Equipa B marca"')}
${field(index, 'odd', 'Odd', leg.odd, 'inputmode="decimal" placeholder="1,54"')}
</fieldset>`;
}

function renderLegs() {
  els.legs.innerHTML = state.legs.map((leg, index) => legTemplate(leg, index, state.legs.length)).join('');
  els.legsCount.textContent = `${state.legs.length} / ${MAX_LEGS}`;
  els.addLeg.hidden = state.legs.length >= MAX_LEGS;
}

function newLeg() {
  const last = state.legs[state.legs.length - 1];
  return { ...LEG_DEFAULTS, type: last?.type ?? 'pre', competition: last?.competition ?? '', time: last?.time ?? '', date: last?.date ?? '' };
}

function legAction(index, action) {
  const { legs } = state;
  if (action === 'remove' && legs.length > 1) legs.splice(index, 1);
  else if (action === 'duplicate' && legs.length < MAX_LEGS) legs.splice(index + 1, 0, { ...legs[index] });
  else if (action === 'up' && index > 0) [legs[index - 1], legs[index]] = [legs[index], legs[index - 1]];
  else if (action === 'down' && index < legs.length - 1) [legs[index + 1], legs[index]] = [legs[index], legs[index + 1]];
  else return;
  renderLegs();
  schedule();
}

/* ---------- Presets ---------- */

function renderPresets() {
  els.builtin.innerHTML = PRESETS.map((preset) => `<button type="button" class="chip" data-preset="${preset.id}">${esc(preset.name)}</button>`).join('');
  els.saved.innerHTML = savedPresets.length
    ? savedPresets.map((preset) => `<div class="preset-item"><button type="button" class="btn-ghost" data-saved="${esc(preset.id)}">${esc(preset.name)}</button><button type="button" class="mini-btn is-danger" data-delete="${esc(preset.id)}" aria-label="Apagar ${esc(preset.name)}">Apagar</button></div>`).join('')
    : '<p class="note">Ainda não guardaste nenhum.</p>';
}

function applyBuiltin(id) {
  const preset = PRESETS.find((item) => item.id === id);
  if (!preset) return;
  state.legs = freshLegs(preset.legs);
  state.units = preset.units;
  syncForm();
  renderLegs();
  schedule();
  say(`Modelo “${preset.name}” aplicado.`);
}

function applySaved(id) {
  const preset = savedPresets.find((item) => item.id === id);
  if (!preset) return;
  Object.assign(state, { ...APPEARANCE, ...clone(preset.state) });
  state.legs = freshLegs(preset.state.legs);
  syncForm();
  renderLegs();
  schedule();
  say(`Preset “${preset.name}” aplicado.`);
}

function savePreset() {
  const name = els.presetName.value.trim() || `Preset ${savedPresets.length + 1}`;
  const snapshot = clone({ theme: state.theme, units: state.units, legs: state.legs, brand: state.brand, site: state.site, partner: state.partner });
  const existing = savedPresets.find((item) => item.name.toLowerCase() === name.toLowerCase());
  if (existing) existing.state = snapshot;
  else if (savedPresets.length >= MAX_SAVED) {
    say(`Podes guardar até ${MAX_SAVED} presets. Apaga um primeiro.`);
    return;
  } else savedPresets.push({ id: `p${Date.now().toString(36)}`, name, state: snapshot });
  save(PRESETS_KEY, savedPresets);
  els.presetName.value = '';
  renderPresets();
  say(existing ? `Preset “${name}” atualizado.` : `Preset “${name}” guardado.`);
}

function deletePreset(id) {
  savedPresets = savedPresets.filter((item) => item.id !== id);
  save(PRESETS_KEY, savedPresets);
  renderPresets();
}

/* ---------- Formulário e desenho ---------- */

function syncForm() {
  els.form.elements.units.value = state.units;
  for (const name of APPEARANCE_FIELDS) els.form.elements[name].value = state[name];
  for (const button of $$('[data-segmented="theme"] button', els.form)) {
    const active = button.dataset.value === state.theme;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  }
}

function render() {
  frame = 0;
  const data = normalizeTicket(state);
  drawTicket(els.canvas, data, logo, mark);
  els.size.textContent = `1080 × ${els.canvas.height / 2}`;

  els.errors.hidden = data.errors.length === 0;
  els.errors.textContent = data.errors.join(' ');
  els.caption.value = buildCaption(data);

  save(STORAGE_KEY, state);
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(render);
}

const toBlob = () => new Promise((resolve, reject) => {
  els.canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Não foi possível gerar a imagem.'))), 'image/png');
});

const fileName = () => ticketFileName(normalizeTicket(state));

async function download() {
  const url = URL.createObjectURL(await toBlob());
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName();
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  say('Imagem descarregada.');
}

async function copyImage() {
  if (!navigator.clipboard?.write || !window.ClipboardItem) {
    say('Este navegador não permite copiar imagens. Usa "Descarregar PNG".');
    return;
  }
  await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': toBlob() })]);
  say('Imagem copiada.');
}

async function share() {
  const file = new File([await toBlob()], fileName(), { type: 'image/png' });
  if (!navigator.canShare?.({ files: [file] })) {
    say('Este dispositivo não permite partilhar ficheiros. Usa "Descarregar PNG".');
    return;
  }
  try {
    await navigator.share({ files: [file], text: els.caption.value });
  } catch (error) {
    if (error.name !== 'AbortError') throw error;
  }
}

async function copyCaption() {
  try {
    await navigator.clipboard.writeText(els.caption.value);
  } catch {
    els.caption.select();
    document.execCommand('copy');
  }
  say('Texto copiado.');
}

function loadLogo(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.addEventListener('load', () => {
    const image = new Image();
    image.addEventListener('load', () => {
      logo = image;
      schedule();
    });
    image.src = reader.result;
  });
  reader.readAsDataURL(file);
}

const guarded = (action) => () => action().catch((error) => {
  console.error(error);
  say('Não foi possível concluir a ação.');
});

/* ---------- Eventos ---------- */

els.form.addEventListener('input', (event) => {
  const { name } = event.target;
  if (!APPEARANCE_FIELDS.includes(name)) return;
  state[name] = event.target.value;
  schedule();
});

els.legs.addEventListener('input', (event) => {
  const name = event.target.dataset.field;
  const leg = state.legs[Number(event.target.closest('.leg')?.dataset.leg)];
  if (!name || !leg) return;
  leg[name] = event.target.value;
  schedule();
});

els.legs.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  legAction(Number(button.closest('.leg').dataset.leg), button.dataset.action);
});

document.addEventListener('segmented:change', (event) => {
  const group = event.target;
  const value = event.detail.button.dataset.value;
  if (group.dataset.segmented === 'theme') {
    state.theme = value;
    schedule();
    return;
  }
  const leg = state.legs[Number(group.closest('.leg')?.dataset.leg)];
  if (group.dataset.segmented !== 'type' || !leg) return;
  leg.type = value;
  renderLegs();
  schedule();
});

els.addLeg.addEventListener('click', () => {
  if (state.legs.length >= MAX_LEGS) return;
  state.legs.push(newLeg());
  renderLegs();
  schedule();
});

els.builtin.addEventListener('click', (event) => {
  const button = event.target.closest('[data-preset]');
  if (button) applyBuiltin(button.dataset.preset);
});

els.saved.addEventListener('click', (event) => {
  const apply = event.target.closest('[data-saved]');
  const remove = event.target.closest('[data-delete]');
  if (apply) applySaved(apply.dataset.saved);
  if (remove) deletePreset(remove.dataset.delete);
});

$('#preset-save').addEventListener('click', savePreset);
els.presetName.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') savePreset();
});

els.logo.addEventListener('change', () => loadLogo(els.logo.files[0]));
$('#logo-remove').addEventListener('click', () => {
  logo = null;
  els.logo.value = '';
  schedule();
});
$('#reset').addEventListener('click', () => {
  Object.assign(state, defaultState());
  syncForm();
  renderLegs();
  schedule();
});
$('#download').addEventListener('click', guarded(download));
$('#copy-image').addEventListener('click', guarded(copyImage));
$('#copy-caption').addEventListener('click', guarded(copyCaption));
els.share.addEventListener('click', guarded(share));
els.share.hidden = typeof navigator.share !== 'function';

$('#markets').innerHTML = MARKET_SUGGESTIONS.map((market) => `<option value="${esc(market)}"></option>`).join('');

const markImage = new Image();
markImage.addEventListener('load', () => {
  mark = markImage;
  schedule();
});
markImage.src = new URL('../../images/oddzen-mark.png', import.meta.url).href;

syncForm();
renderLegs();
renderPresets();
render();
Promise.all(FONTS.map((font) => document.fonts.load(font)))
  .catch(() => {})
  .then(schedule);
