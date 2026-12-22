import {
  cleanSubclass,
  formatMonth,
  formatMonthShort,
  isEmptyStats,
  myWait,
  parseSubclassList,
  parseVisaStats,
  toMonths,
} from './stats';

const empty = {
  subclass: '500',
  min_group: 5,
  waiting: null,
  granted_7d: null,
  granted_30d: null,
  wait_days: null,
  weekly_grants: null,
  waiting_by_month: [],
};

describe('visa stats', () => {
  it('reads the totals the database returns', () => {
    const s = parseVisaStats({
      ...empty,
      waiting: 12,
      granted_30d: 6,
      wait_days: { people: 6, p25: 20, median: 31, p75: 44 },
      weekly_grants: [0, 1, 0, 2, 0, 0, 1, 0, 0, 1, 0, 1],
      waiting_by_month: [{ month: '2026-10', people: 7 }],
    });
    expect(s?.wait_days?.median).toBe(31);
    expect(s && isEmptyStats(s)).toBe(false);
  });

  it('knows when there is nothing to show yet', () => {
    const s = parseVisaStats(empty);
    expect(s && isEmptyStats(s)).toBe(true);
  });

  it('rejects anything else', () => {
    expect(parseVisaStats(null)).toBeNull();
    expect(parseVisaStats({ subclass: '500' })).toBeNull();
    expect(parseVisaStats({ ...empty, waiting: -1 })).toBeNull();
  });

  it('formats months and subclasses', () => {
    expect(formatMonth('2026-03')).toBe('Mar 2026');
    expect(cleanSubclass(' 500 ')).toBe('500');
    expect(cleanSubclass('50')).toBeNull();
    expect(cleanSubclass(null)).toBeNull();
  });

  it('reads the chart figures, and defaults them for an older database', () => {
    const s = parseVisaStats({
      ...empty,
      by_month: [{ month: '2026-08', waiting: 24, granted: 3 }],
      wait_months: [0, 1, 4, 6, 5, 2, 1, 0, 0],
      median_by_month: [
        { month: '2026-11', median_days: 137 },
        { month: '2026-12', median_days: null },
      ],
    });
    expect(s?.by_month[0]).toEqual({ month: '2026-08', waiting: 24, granted: 3 });
    expect(s && isEmptyStats(s)).toBe(false);

    const old = parseVisaStats(empty);
    expect(old?.by_month).toEqual([]);
    expect(old?.wait_months).toBeNull();
    expect(old?.median_by_month).toBeNull();
  });

  it('counts a month on its own as something to show', () => {
    const s = parseVisaStats({
      ...empty,
      by_month: [{ month: '2026-08', waiting: 3, granted: 2 }],
    });
    expect(s && isEmptyStats(s)).toBe(false);
  });

  it('reads the list of shared subclasses', () => {
    expect(parseSubclassList([{ subclass: '482', people: 230 }])).toEqual([
      { subclass: '482', people: 230 },
    ]);
    expect(parseSubclassList(null)).toEqual([]);
    expect(parseSubclassList([{ subclass: '482' }])).toEqual([]);
  });

  it('shows days as months and short month labels', () => {
    expect(toMonths(137)).toBe(4.5);
    expect(toMonths(0)).toBe(0);
    expect(formatMonthShort('2026-08')).toBe('Aug 26');
  });

  it('finds my own counted stamp for a subclass', () => {
    const base = {
      kind: 'visa' as const,
      visa_subclass: '482',
      share_stats: true,
      happened_on: null,
    };
    const waiting = { ...base, id: 'w', status: 'upcoming' as const, lodged_on: '2026-08-12' };
    const granted = {
      ...base,
      id: 'g',
      status: 'done' as const,
      lodged_on: '2025-01-10',
      happened_on: '2025-04-10',
    };
    expect(myWait([granted, waiting], '482', '2026-12-22')).toEqual({
      lodgedMonth: '2026-08',
      days: 132,
      granted: false,
      stampId: 'w',
    });
    expect(myWait([granted], '482', '2026-12-22')).toEqual({
      lodgedMonth: '2025-01',
      days: 90,
      granted: true,
      stampId: 'g',
    });
    expect(myWait([{ ...waiting, share_stats: false }], '482')).toBeNull();
    expect(myWait([waiting], '500')).toBeNull();
  });
});
