import { load, save } from './storage.js';

const KEY = 'preferences';

export const OPTIONS = Object.freeze({
  oddsFormat: ['decimal', 'fractional', 'american'],
  currency: ['EUR', 'USD', 'GBP'],
});

export const DEFAULTS = Object.freeze({ oddsFormat: 'decimal', currency: 'EUR' });

export function getPreferences() {
  const stored = load(KEY, {});
  const result = { ...DEFAULTS };
  for (const name of Object.keys(OPTIONS)) {
    if (OPTIONS[name].includes(stored[name])) result[name] = stored[name];
  }
  return result;
}

export function setPreference(name, value) {
  if (!OPTIONS[name]?.includes(value)) return getPreferences();
  const next = { ...getPreferences(), [name]: value };
  save(KEY, next);
  return next;
}
