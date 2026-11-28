import { toAmerican, toFractional } from './odds.js';
import { getPreferences } from './preferences.js';

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escapa texto para inserção segura em HTML. */
export const esc = (value) => String(value).replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);

const numberFormat = (digits) =>
  new Intl.NumberFormat('pt-PT', { minimumFractionDigits: digits, maximumFractionDigits: digits });

const typographicMinus = (text) => text.replace('-', '−');

export const formatDecimal = (value, digits = 1) => numberFormat(digits).format(value);

export const formatNumber = (value) =>
  new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 1 }).format(value);

/** Odd no formato escolhido nas definições (decimal, fracionário ou americano). */
export function formatOdd(value) {
  const { oddsFormat } = getPreferences();
  if (oddsFormat === 'fractional') return toFractional(value);
  if (oddsFormat === 'american') return toAmerican(value);
  return numberFormat(2).format(value);
}

/** Valor monetário na moeda escolhida nas definições. */
export function formatMoney(value, { signed = false } = {}) {
  const { currency } = getPreferences();
  const text = new Intl.NumberFormat('pt-PT', {
    style: 'currency',
    currency,
    signDisplay: signed ? 'exceptZero' : 'auto',
  }).format(value);
  return typographicMinus(text);
}

export function formatPercent(value, { digits = 1, signed = false } = {}) {
  const sign = signed && value > 0 ? '+' : '';
  return typographicMinus(`${sign}${numberFormat(digits).format(value)}%`);
}

export const formatShortDate = (date = new Date()) =>
  new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit' }).format(date);

export const formatTime = (date) =>
  new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit' }).format(date);

export function formatToday(date = new Date()) {
  const text = new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' }).format(date);
  return text.charAt(0).toUpperCase() + text.slice(1);
}
