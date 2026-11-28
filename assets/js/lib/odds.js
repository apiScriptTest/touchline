/** Probabilidade implícita (%) de uma odd decimal. */
export const impliedProbability = (odd) => 100 / odd;

/** Odd justa para uma probabilidade estimada (%). */
export const fairOdd = (probability) => 100 / probability;

/** Valor esperado (%) de uma seleção: probabilidade × odd − 1. */
export const edgePercent = (probability, odd) => ((probability / 100) * odd - 1) * 100;

/** Margem (%) de um conjunto de odds de um mesmo mercado. */
export const margin = (odds) => (odds.reduce((sum, odd) => sum + 1 / odd, 0) - 1) * 100;

/**
 * Avalia uma seleção com a sua incerteza (em pontos percentuais).
 * A seleção é robusta quando o valor continua positivo no limite inferior.
 */
export function evaluatePick({ probability, uncertainty, odd }) {
  const low = edgePercent(probability - uncertainty, odd);
  return {
    implied: impliedProbability(odd),
    fair: fairOdd(probability),
    edge: edgePercent(probability, odd),
    low,
    high: edgePercent(probability + uncertainty, odd),
    robust: low > 0,
  };
}

const gcd = (a, b) => (b ? gcd(b, a % b) : a);

/** Odd decimal em formato fracionário (ex.: 2.30 → 13/10). */
export function toFractional(odd) {
  const target = odd - 1;
  let best = { n: 1, d: 1, error: Infinity };
  for (let d = 1; d <= 20; d += 1) {
    const n = Math.round(target * d);
    if (n < 1) continue;
    const error = Math.abs(n / d - target);
    if (error < best.error - 1e-9) best = { n, d, error };
  }
  const divisor = gcd(best.n, best.d);
  return `${best.n / divisor}/${best.d / divisor}`;
}

/** Odd decimal em formato americano (ex.: 2.30 → +130). */
export function toAmerican(odd) {
  if (odd >= 2) return `+${Math.round((odd - 1) * 100)}`;
  return `−${Math.round(100 / (odd - 1))}`;
}
