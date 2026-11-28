export const PENDING = 'P';
export const WON = 'G';
export const LOST = 'L';

/** Lucro de uma aposta: valor × (odd − 1) se ganha, −valor se perdida. */
export function profit(bet) {
  if (bet.result === WON) return bet.stake * (bet.odd - 1);
  if (bet.result === LOST) return -bet.stake;
  return 0;
}

/** Métricas de desempenho. O ROI usa a banca inicial; o yield usa o total apostado. */
export function summarize(bets, bankroll) {
  const settled = bets.filter((bet) => bet.result !== PENDING);
  const pending = bets.filter((bet) => bet.result === PENDING);
  const staked = settled.reduce((sum, bet) => sum + bet.stake, 0);
  const total = settled.reduce((sum, bet) => sum + profit(bet), 0);
  const wins = settled.filter((bet) => bet.result === WON).length;
  const count = settled.length;

  return {
    settledCount: count,
    pendingCount: pending.length,
    pendingStake: pending.reduce((sum, bet) => sum + bet.stake, 0),
    staked,
    profit: total,
    roi: (total / bankroll) * 100,
    yield: staked ? (total / staked) * 100 : null,
    winRate: count ? (wins / count) * 100 : null,
    averageOdd: count ? settled.reduce((sum, bet) => sum + bet.odd, 0) / count : null,
    averageStake: count ? staked / count : null,
  };
}

/** Lucro acumulado por ordem cronológica. A lista de entrada tem a aposta mais recente primeiro. */
export function cumulativeProfit(bets) {
  const points = [0];
  for (const bet of [...bets].reverse()) {
    if (bet.result !== PENDING) points.push(points[points.length - 1] + profit(bet));
  }
  return points;
}
