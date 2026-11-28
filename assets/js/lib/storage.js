// Armazenamento local com fallback em memória quando o localStorage não está disponível.
const PREFIX = 'touchline:';
const memory = new Map();

function storage() {
  try {
    const probe = `${PREFIX}probe`;
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function load(key, fallback = null) {
  const store = storage();
  const raw = store ? store.getItem(PREFIX + key) : memory.get(key);
  if (raw == null) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function save(key, value) {
  const raw = JSON.stringify(value);
  const store = storage();
  if (store) store.setItem(PREFIX + key, raw);
  else memory.set(key, raw);
}

export function remove(key) {
  const store = storage();
  if (store) store.removeItem(PREFIX + key);
  else memory.delete(key);
}
