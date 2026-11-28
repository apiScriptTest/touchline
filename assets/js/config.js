/**
 * Configuração partilhada.
 *
 * DATA_BASE_URL aponta para os ficheiros JSON do projeto. Para consumir uma API,
 * basta alterar este valor; os caminhos são resolvidos a partir deste módulo,
 * por isso funcionam em qualquer página.
 */
export const DATA_BASE_URL = new URL('../data', import.meta.url).href;
export const PAGES_BASE_URL = new URL('../../pages/', import.meta.url).href;
