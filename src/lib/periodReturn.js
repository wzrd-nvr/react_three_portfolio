export const PERIODS = ['1D', '1W', '1M', 'YTD', 'All'];

const DAYS_BACK = { '1D': 1, '1W': 7, '1M': 30 };
const EMPTY = { usd: null, pct: null };

// History documents are keyed by the New York trading date, so period boundaries use it too.
const easternDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const daysBefore = (isoDate, days) => {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day - days)).toISOString().slice(0, 10);
};

const change = (start, end) =>
  typeof start === 'number' && start > 0 && typeof end === 'number'
    ? { usd: end - start, pct: ((end - start) / start) * 100 }
    : EMPTY;

// History holds one ascending entry per day. When a period reaches back before the
// first loaded day, the return is measured from that day instead. All time comes only
// from the published total return, because the loaded history may not reach inception.
export function periodReturn(period, history, snapshot, now = new Date()) {
  if (period === 'All') {
    return typeof snapshot?.total_return_usd === 'number'
      ? { usd: snapshot.total_return_usd, pct: snapshot.total_return_pct ?? null }
      : EMPTY;
  }

  const points = history.filter((entry) => typeof entry.equity_usd === 'number');
  const latest = typeof snapshot?.equity_usd === 'number' ? snapshot.equity_usd : points.at(-1)?.equity_usd;
  const today = easternDate.format(now);

  let isBefore;
  if (period === 'YTD') {
    const firstOfYear = `${today.slice(0, 4)}-01-01`;
    isBefore = (date) => date < firstOfYear;
  } else if (period in DAYS_BACK) {
    const cutoff = daysBefore(today, DAYS_BACK[period]);
    isBefore = (date) => date <= cutoff;
  } else {
    return EMPTY;
  }
  const start = points.filter((entry) => isBefore(entry.date)).at(-1) ?? points[0];
  return change(start?.equity_usd, latest);
}
