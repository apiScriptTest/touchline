import { DATA_BASE_URL } from './config.js';

/**
 * Obtém um recurso JSON.
 * @param {string} resource Caminho relativo a DATA_BASE_URL (ex.: 'dashboard.json').
 * @param {{ signal?: AbortSignal }} [options]
 */
export async function getJSON(resource, { signal } = {}) {
  const response = await fetch(`${DATA_BASE_URL}/${resource}`, {
    signal,
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Pedido falhou (${response.status}): ${resource}`);
  }
  return response.json();
}
