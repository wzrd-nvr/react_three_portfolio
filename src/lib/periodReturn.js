export const PERIODS = ['1D', '1W', '1M', 'YTD', 'All'];

const DAYS_BACK = { '1D': 1, '1W': 7, '1M': 30 };
const EMPTY = { usd: null, pct: null };

const isoDate = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const change = (start, end) =>
  typeof start === 'number' && start > 0 && typeof end === 'number'
    ? { usd: end - start, pct: ((end - start) / start) * 100 }
    : EMPTY;

// History holds one ascending entry per day. When a period reaches back before the
// first recorded day, the return is measured from that first day instead.
export function periodReturn(period, history, snapshot, today = new Date()) {
  const points = history.filter((entry) => typeof entry.equity_usd === 'number');
  const latest = typeof snapshot?.equity_usd === 'number' ? snapshot.equity_usd : points.at(-1)?.equity_usd;

  if (period === 'All') {
    if (typeof snapshot?.total_return_usd === 'number') {
      return { usd: snapshot.total_return_usd, pct: snapshot.total_return_pct ?? null };
    }
    return change(points[0]?.equity_usd, latest);
  }

  let isBefore;
  if (period === 'YTD') {
    const firstOfYear = `${today.getFullYear()}-01-01`;
    isBefore = (date) => date < firstOfYear;
  } else if (period in DAYS_BACK) {
    const cutoff = new Date(today);
    cutoff.setDate(cutoff.getDate() - DAYS_BACK[period]);
    const cutoffDate = isoDate(cutoff);
    isBefore = (date) => date <= cutoffDate;
  } else {
    return EMPTY;
  }
  const start = points.filter((entry) => isBefore(entry.date)).at(-1) ?? points[0];
  return change(start?.equity_usd, latest);
}
