import {
  cardMonth,
  cardStampLayout,
  firstName,
  grantedCardFacts,
  hasGrantedCard,
  type CardStampInput,
} from './shareCard';

const stamp = (i: number, over: Partial<CardStampInput> = {}): CardStampInput => ({
  id: `s${i}`,
  kind: 'arrival',
  title: `Stamp ${i}`,
  visa_subclass: null,
  place: 'syd',
  happened_on: `2025-01-${String(i).padStart(2, '0')}`,
  created_at: '2025-01-01T00:00:00Z',
  ...over,
});

const many = (n: number) => Array.from({ length: n }, (_, i) => stamp(i + 1)).reverse();

describe('cardStampLayout', () => {
  it('puts up to 6 stamps on a story card big, oldest first', () => {
    const layout = cardStampLayout(many(6), 'story');
    expect(layout.small).toBe(false);
    expect(layout.more).toBe(0);
    expect(layout.stamps.map((s) => s.id)).toEqual(['s1', 's2', 's3', 's4', 's5', 's6']);
    expect(layout.stamps[0]).toMatchObject({ code: 'SYD', ink: 'teal' });
  });

  it('makes 7 to 12 stamps small, all shown', () => {
    const layout = cardStampLayout(many(12), 'story');
    expect(layout).toMatchObject({ small: true, more: 0, total: 12 });
    expect(layout.stamps).toHaveLength(12);
  });

  it('keeps the 11 latest and counts the rest past 12', () => {
    const layout = cardStampLayout(many(14), 'story');
    expect(layout.stamps).toHaveLength(11);
    expect(layout.stamps[0].id).toBe('s4');
    expect(layout.more).toBe(3);
  });

  it('fits 6 on a square card, then 5 and "+N more"', () => {
    expect(cardStampLayout(many(6), 'square')).toMatchObject({ small: true, more: 0 });
    const over = cardStampLayout(many(8), 'square');
    expect(over.stamps).toHaveLength(5);
    expect(over.more).toBe(3);
  });

  it('shows the subclass on visa stamps, in rust', () => {
    const [s] = cardStampLayout([stamp(1, { kind: 'visa', visa_subclass: '500' })], 'story').stamps;
    expect(s).toMatchObject({ code: '500', ink: 'rust' });
  });
});

describe('grantedCardFacts', () => {
  const granted = {
    kind: 'visa' as const,
    status: 'done' as const,
    visa_subclass: '186',
    happened_on: '2026-12-01',
    lodged_on: '2026-02-03',
  };

  it('gives months only and the wait in days', () => {
    expect(grantedCardFacts(granted)).toEqual({
      subclass: '186',
      granted: 'DEC 2026',
      lodged: 'FEB 2026',
      days: 301,
    });
  });

  it('leaves the wait out without a lodged date', () => {
    expect(grantedCardFacts({ ...granted, lodged_on: null })).toMatchObject({
      lodged: null,
      days: null,
    });
  });

  it('has no card for a waiting visa, a stamp without a subclass, or other kinds', () => {
    expect(hasGrantedCard({ ...granted, status: 'upcoming' })).toBe(false);
    expect(hasGrantedCard({ ...granted, visa_subclass: null })).toBe(false);
    expect(hasGrantedCard({ ...granted, kind: 'work' })).toBe(false);
    expect(hasGrantedCard({ ...granted, kind: 'pr' })).toBe(true);
  });
});

it('formats months and first names', () => {
  expect(cardMonth('2026-02-28')).toBe('FEB 2026');
  expect(firstName('  Ana Costa ')).toBe('Ana');
});
