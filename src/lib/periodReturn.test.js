import { PERIODS, periodReturn } from './periodReturn';

const TODAY = new Date(Date.UTC(2026, 11, 6, 17, 0));
const history = [
  { date: '2025-12-20', equity_usd: 10 },
  { date: '2026-01-02', equity_usd: 12 },
  { date: '2026-11-01', equity_usd: 14 },
  { date: '2026-11-29', equity_usd: 15 },
  { date: '2026-12-05', equity_usd: 16 },
  { date: '2026-12-06', equity_usd: 20 },
];
const snapshot = { equity_usd: 20 };

test('lists the periods in display order', () => {
  expect(PERIODS).toEqual(['1D', '1W', '1M', 'YTD', 'All']);
});

test.each([
  ['1D', 4, 25],
  ['1W', 5, 100 / 3],
  ['1M', 6, (6 / 14) * 100],
  ['YTD', 10, 100],
])('measures %s from the last day on or before its start', (period, usd, pct) => {
  const result = periodReturn(period, history, snapshot, TODAY);
  expect(result.usd).toBeCloseTo(usd);
  expect(result.pct).toBeCloseTo(pct);
});

test('uses the published total return for All', () => {
  expect(periodReturn('All', history, { ...snapshot, total_return_usd: 5, total_return_pct: 33.3 }, TODAY)).toEqual({
    usd: 5,
    pct: 33.3,
  });
});

test.each([
  ['an absent', snapshot],
  ['an explicitly empty', { ...snapshot, total_return_usd: null, total_return_pct: null }],
])('leaves All empty with %s published return', (_, snap) => {
  expect(periodReturn('All', history, snap, TODAY)).toEqual({ usd: null, pct: null });
});

test('uses the New York date for period boundaries', () => {
  const lateEvening = new Date(Date.UTC(2026, 11, 6, 2, 0));
  const days = [
    { date: '2026-12-04', equity_usd: 10 },
    { date: '2026-12-05', equity_usd: 15 },
  ];
  expect(periodReturn('1D', days, { equity_usd: 15 }, lateEvening)).toEqual({ usd: 5, pct: 50 });
});

test('starts YTD from the New York year', () => {
  const newYearsEve = new Date(Date.UTC(2027, 0, 1, 3, 0));
  const days = [
    { date: '2025-12-31', equity_usd: 8 },
    { date: '2026-06-01', equity_usd: 10 },
  ];
  expect(periodReturn('YTD', days, { equity_usd: 12 }, newYearsEve)).toEqual({ usd: 4, pct: 50 });
});

test('falls back to the first recorded day when the period starts before it', () => {
  const recent = history.slice(4);
  expect(periodReturn('1M', recent, snapshot, TODAY)).toEqual({ usd: 4, pct: 25 });
});

test('uses the latest history entry when the snapshot has no equity', () => {
  expect(periodReturn('1D', history, null, TODAY)).toEqual({ usd: 4, pct: 25 });
});

test.each([
  ['no history', [], null],
  ['a zero start', [{ date: '2026-12-01', equity_usd: 0 }], snapshot],
  ['entries without equity', [{ date: '2026-12-01' }], null],
])('returns nothing for %s', (_, entries, snap) => {
  expect(periodReturn('1W', entries, snap, TODAY)).toEqual({ usd: null, pct: null });
});

test('returns nothing for an unknown period', () => {
  expect(periodReturn('5Y', history, snapshot, TODAY)).toEqual({ usd: null, pct: null });
});
