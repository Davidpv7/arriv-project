import {
  cityPlaces,
  crewsIn,
  isBrowseKind,
  showsTalkingCount,
  kindTotals,
  withoutIds,
  type CommunityCount,
} from './browse';

const counts: CommunityCount[] = [
  { kind: 'visa', city: null as unknown as string, crews: 4 },
  { kind: 'visa', city: 'Sydney', crews: 1 },
  { kind: 'city', city: 'Sydney', crews: 3 },
  { kind: 'city', city: 'Melbourne', crews: 5 },
  { kind: 'city', city: 'Hobart', crews: 1 },
  { kind: 'language', city: 'sydney ', crews: 2 },
];

describe('browse helpers', () => {
  it('adds up crews per type', () => {
    expect(kindTotals(counts)).toEqual({ visa: 5, city: 9, language: 2, culture: 0, interest: 0 });
  });

  it('counts crews of every type in one place, ignoring case and spaces', () => {
    expect(crewsIn(counts, 'Sydney')).toBe(6);
    expect(crewsIn(counts, null)).toBe(0);
  });

  it('lists other cities, most crews first', () => {
    expect(cityPlaces(counts, 'sydney')).toEqual([
      { city: 'Melbourne', crews: 5 },
      { city: 'Hobart', crews: 1 },
    ]);
  });

  it('keeps the top crews out of the list below them', () => {
    expect(withoutIds([{ id: 'a' }, { id: 'b' }, { id: 'c' }], ['b'])).toEqual([
      { id: 'a' },
      { id: 'c' },
    ]);
  });

  it('shows how many people are talking only from 5 people', () => {
    expect(showsTalkingCount(4)).toBe(false);
    expect(showsTalkingCount(5)).toBe(true);
  });

  it('accepts only known browse pages', () => {
    expect(isBrowseKind('visa')).toBe(true);
    expect(isBrowseKind('joined')).toBe(true);
    expect(isBrowseKind('other')).toBe(false);
    expect(isBrowseKind(undefined)).toBe(false);
  });
});
