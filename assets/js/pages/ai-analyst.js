import '../ui.js';
import { getJSON } from '../api.js';
import { $ } from '../lib/dom.js';
import { esc } from '../lib/format.js';

const REPLY_DELAY_MS = 400;

const body = $('#chat-body');
const form = $('#composer');
const input = $('input', form);
const avatar = $('.avatar').innerHTML;
let data = null;
let busy = false;

const normalize = (text) => text.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');

function answerHtml({ intro, bullets = [], caveat = '', sources = [] }) {
  const list = bullets.length
    ? `<ul class="factors">${bullets.map((item) => `<li><strong>${esc(item.label)}:</strong> ${esc(item.text)}</li>`).join('')}</ul>`
    : '';
  const note = caveat ? `<p class="caveat">${esc(caveat)}</p>` : '';
  const chips = sources.length ? `<div class="sources">${sources.map((name) => `<span class="chip">${esc(name)}</span>`).join('')}</div>` : '';
  return `<p>${esc(intro)}</p>${list}${note}${chips}`;
}

function append(html) {
  body.insertAdjacentHTML('beforeend', html);
  body.lastElementChild.scrollIntoView({ block: 'nearest' });
}

function findAnswer(question) {
  const text = normalize(question);
  return data.answers.find((answer) => answer.keywords.some((keyword) => text.includes(keyword))) ?? data.fallback;
}

function ask(question) {
  if (!data || busy) return;
  busy = true;
  append(`<div class="msg msg-user"><div class="bubble">${esc(question)}</div></div>`);

  setTimeout(() => {
    append(`<div class="msg"><span class="avatar">${avatar}</span><div class="answer">${answerHtml(findAnswer(question))}</div></div>`);
    busy = false;
  }, REPLY_DELAY_MS);
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const question = input.value.trim();
  if (!question) return;
  input.value = '';
  ask(question);
});

$('.prompts').addEventListener('click', (event) => {
  const chip = event.target.closest('[data-prompt]');
  if (chip) ask(chip.textContent.trim());
});

getJSON('ai.json')
  .then((json) => {
    data = json;
  })
  .catch((error) => console.error(error));
