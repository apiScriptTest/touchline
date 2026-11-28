import { formatDecimal } from './format.js';

export const MAX_LEGS = 8;

export const LEG_DEFAULTS = {
  type: 'pre', competition: '', home: '', away: '', homeGoals: '0', awayGoals: '0',
  minute: '', date: '', time: '', result: 'won', market: '', selection: '', odd: '',
};

export const parseNumber = (value) => Number(String(value ?? '').trim().replace(',', '.'));

const toInt = (value) => {
  const number = Math.trunc(parseNumber(value));
  return Number.isFinite(number) && number >= 0 ? number : 0;
};

const plainNumber = (value) => new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 2 }).format(value);
const clean = (value) => String(value ?? '').trim();

/** Lucro em unidades: ganha → unidades × (odd − 1); perdida → −unidades; anulada → 0. */
export function resultProfit(result, odd, units) {
  if (result === 'won') return units * (odd - 1);
  if (result === 'lost') return -units;
  return 0;
}

function shortDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  return match ? `${match[3]}/${match[2]}` : '';
}

const KIND_LABELS = { 1: 'SIMPLES', 2: 'DUPLA', 3: 'TRIPLA' };
export const kindLabel = (count) => KIND_LABELS[count] ?? 'MÚLTIPLA';

function normalizeLeg(raw) {
  const odd = parseNumber(raw.odd);
  const oddValid = Number.isFinite(odd) && odd >= 1.01;
  return {
    type: raw.type,
    competition: clean(raw.competition),
    home: clean(raw.home),
    away: clean(raw.away),
    homeGoals: toInt(raw.homeGoals),
    awayGoals: toInt(raw.awayGoals),
    minute: toInt(raw.minute),
    date: shortDate(raw.date),
    time: clean(raw.time),
    result: raw.result,
    market: clean(raw.market),
    selection: clean(raw.selection),
    odd: oddValid ? odd : null,
    oddText: oddValid ? formatDecimal(odd, 2) : '—',
  };
}

const isVoid = (leg) => leg.type === 'result' && leg.result === 'void';

/**
 * Converte os valores do formulário nos dados usados pelo bilhete e pelo texto.
 * O estado global vem de todas as seleções: uma perdida perde o bilhete; só ganha
 * quando todas estão resolvidas (anuladas contam como odd 1).
 */
export function normalizeTicket(raw) {
  const legs = (raw.legs ?? []).map(normalizeLeg);
  const multi = legs.length > 1;
  const units = parseNumber(raw.units);
  const unitsValid = Number.isFinite(units) && units > 0;

  const errors = [];
  legs.forEach((leg, index) => {
    if (leg.odd === null) errors.push(multi ? `Seleção ${index + 1}: a odd deve ser 1,01 ou superior.` : 'A odd deve ser 1,01 ou superior.');
  });
  if (!unitsValid) errors.push('As unidades devem ser superiores a zero.');

  const lost = legs.some((leg) => leg.type === 'result' && leg.result === 'lost');
  const allDone = legs.length > 0 && legs.every((leg) => leg.type === 'result');
  const active = legs.filter((leg) => !isVoid(leg));
  const overall = lost ? 'lost' : allDone ? (active.length ? 'won' : 'void') : null;
  const status = overall ? 'result' : legs.some((leg) => leg.type === 'live') ? 'live' : 'pre';

  const oddsValid = legs.length > 0 && legs.every((leg) => leg.odd !== null);
  const pool = overall === 'won' ? active : legs;
  const totalOdd = oddsValid ? pool.reduce((product, leg) => product * leg.odd, 1) : null;

  const profit = overall && oddsValid && unitsValid ? resultProfit(overall, totalOdd, units) : null;
  const sign = profit > 0 ? '+' : profit < 0 ? '−' : '';

  return {
    theme: raw.theme,
    brand: clean(raw.brand),
    site: clean(raw.site),
    partner: clean(raw.partner),
    legs,
    multi,
    kindLabel: kindLabel(legs.length),
    status,
    overall,
    oddText: totalOdd === null ? '—' : formatDecimal(totalOdd, 2),
    unitsText: unitsValid ? `${plainNumber(units)} ${units === 1 ? 'unidade' : 'unidades'}` : '—',
    returnText: totalOdd !== null && unitsValid ? `${plainNumber(totalOdd * units)} U` : '',
    profit,
    profitText: profit === null ? '' : `${sign}${plainNumber(Math.abs(profit))} U`,
    errors,
  };
}

const RESULT_LINES = { won: '✅ GANHA', lost: '❌ PERDIDA', void: '➖ ANULADA' };

function legStatusLine(leg) {
  if (leg.type === 'live') return `🔴 AO VIVO ${leg.minute}'`;
  if (leg.type === 'pre') return `⏰ ${[leg.date, leg.time].filter(Boolean).join(' · ') || 'Pré-jogo'}`;
  return RESULT_LINES[leg.result] ?? RESULT_LINES.void;
}

function legMatchLine(leg) {
  const score = leg.type === 'pre' ? 'vs' : `${leg.homeGoals}-${leg.awayGoals}`;
  return `⚽ ${leg.home} ${score} ${leg.away}`;
}

/** Texto da mensagem que acompanha a imagem no Telegram. */
export function buildCaption(data) {
  const lines = [];

  if (!data.multi) {
    const [leg] = data.legs;
    lines.push(legStatusLine(leg), legMatchLine(leg));
    if (leg.competition) lines.push(`🏆 ${leg.competition}`);
    lines.push('', `🎯 ${leg.selection || leg.market}`, `📈 Odd ${data.oddText} · ${data.unitsText}`);
  } else {
    lines.push(`🎟️ ${data.kindLabel} · ${data.legs.length} seleções`);
    data.legs.forEach((leg, index) => {
      lines.push('', `${index + 1}. ${legStatusLine(leg)}${leg.competition ? ` · ${leg.competition}` : ''}`);
      lines.push(legMatchLine(leg), `🎯 ${leg.selection || leg.market} @ ${leg.oddText}`);
    });
    lines.push('', `📈 Odd total ${data.oddText} · ${data.unitsText}`);
  }

  if (data.overall && data.profitText) lines.push(`💰 ${data.profitText}`);
  if (data.partner) lines.push(`Aposta na ${data.partner}`);

  lines.push('', '🔞 +18 · Joga com responsabilidade');
  if (data.site) lines.push(data.site);
  return lines.join('\n');
}

export function ticketFileName(data) {
  const first = data.legs[0] ?? {};
  const base = data.multi ? `${data.kindLabel}-${data.legs.length}` : first.selection || 'dica';
  const slug = base
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `oddzen-${slug || 'dica'}-${data.oddText.replace(',', '-')}.png`;
}

/* ---------- Presets ---------- */

const leg = (fields) => ({ ...LEG_DEFAULTS, ...fields });

/** Modelos prontos: substituem só as seleções e a stake; a aparência mantém-se. */
export const PRESETS = [
  {
    id: 'live', name: 'Simples ao vivo', units: '1',
    legs: [leg({ type: 'live', competition: 'Liga', home: 'Equipa A', away: 'Equipa B', minute: '53', market: 'Equipa B: Golos', selection: 'Equipa B marca', odd: '1,54' })],
  },
  {
    id: 'pre', name: 'Simples pré-jogo', units: '1',
    legs: [leg({ type: 'pre', competition: 'Liga', home: 'Equipa A', away: 'Equipa B', time: '20:30', market: 'Total de golos', selection: 'Mais de 2,5 golos', odd: '1,85' })],
  },
  {
    id: 'dupla', name: 'Dupla pré-jogo', units: '1',
    legs: [
      leg({ type: 'pre', competition: 'Liga', home: 'Equipa A', away: 'Equipa B', time: '18:00', market: 'Resultado final', selection: 'Equipa A vence', odd: '1,70' }),
      leg({ type: 'pre', competition: 'Liga', home: 'Equipa C', away: 'Equipa D', time: '20:30', market: 'Ambas marcam', selection: 'Sim', odd: '1,80' }),
    ],
  },
  {
    id: 'mista', name: 'Múltipla mista (pré + ao vivo)', units: '1',
    legs: [
      leg({ type: 'pre', competition: 'Liga', home: 'Equipa A', away: 'Equipa B', time: '21:00', market: 'Resultado final', selection: 'Equipa A vence', odd: '1,65' }),
      leg({ type: 'live', competition: 'Liga', home: 'Equipa C', away: 'Equipa D', minute: '35', market: 'Total de golos', selection: 'Mais de 1,5 golos', odd: '1,40' }),
      leg({ type: 'pre', competition: 'Liga', home: 'Equipa E', away: 'Equipa F', time: '19:00', market: 'Dupla hipótese', selection: 'Equipa E ou empate', odd: '1,35' }),
    ],
  },
  {
    id: 'ganha', name: 'Resultado: simples ganha', units: '1',
    legs: [leg({ type: 'result', result: 'won', competition: 'Liga', home: 'Equipa A', away: 'Equipa B', homeGoals: '2', awayGoals: '1', market: 'Resultado final', selection: 'Equipa A vence', odd: '1,90' })],
  },
  {
    id: 'multi-ganha', name: 'Resultado: múltipla ganha', units: '1',
    legs: [
      leg({ type: 'result', result: 'won', competition: 'Liga', home: 'Equipa A', away: 'Equipa B', homeGoals: '2', awayGoals: '0', market: 'Resultado final', selection: 'Equipa A vence', odd: '1,60' }),
      leg({ type: 'result', result: 'won', competition: 'Liga', home: 'Equipa C', away: 'Equipa D', homeGoals: '1', awayGoals: '1', market: 'Ambas marcam', selection: 'Sim', odd: '1,75' }),
      leg({ type: 'result', result: 'won', competition: 'Liga', home: 'Equipa E', away: 'Equipa F', homeGoals: '3', awayGoals: '1', market: 'Total de golos', selection: 'Mais de 2,5 golos', odd: '1,70' }),
    ],
  },
];

export const MARKET_SUGGESTIONS = [
  'Resultado final', 'Dupla hipótese', 'Ambas marcam', 'Total de golos', 'Handicap asiático',
  'Equipa A: Golos', 'Equipa B: Golos', 'Total de cantos', 'Total de cartões', 'Marcador a qualquer momento',
  'Intervalo/Final', '1.ª parte: Total de golos',
];
