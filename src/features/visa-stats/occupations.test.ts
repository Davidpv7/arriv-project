import {
  isSkilledSubclass,
  myOccupationStatus,
  parseOccupationStats,
  searchOccupations,
  sortOccupations,
} from './occupations';

const list = [
  { code: '254412', title: 'Registered Nurse (Aged Care)' },
  { code: '254418', title: 'Registered Nurse (Medical)' },
  { code: '411411', title: 'Enrolled Nurse' },
  { code: '261313', title: 'Software Engineer' },
  { code: '241112', title: 'Kaiako Kohanga Reo (Māori Language Nest Teacher)' },
];

describe('isSkilledSubclass', () => {
  it('is true only for skilled and employer visas', () => {
    expect(isSkilledSubclass('190')).toBe(true);
    expect(isSkilledSubclass('482')).toBe(true);
    expect(isSkilledSubclass('500')).toBe(false);
    expect(isSkilledSubclass('485')).toBe(false);
    expect(isSkilledSubclass('')).toBe(false);
    expect(isSkilledSubclass(null)).toBe(false);
  });
});

describe('searchOccupations', () => {
  it('finds titles by words in any order, titles starting with the word first', () => {
    expect(searchOccupations(list, 'nurse').map((o) => o.code)).toEqual([
      '411411',
      '254412',
      '254418',
    ]);
    expect(searchOccupations(list, 'aged nurse').map((o) => o.code)).toEqual(['254412']);
  });

  it('finds codes by their start, and ignores accents and case', () => {
    expect(searchOccupations(list, '2544').map((o) => o.code)).toEqual(['254412', '254418']);
    expect(searchOccupations(list, 'MAORI').map((o) => o.code)).toEqual(['241112']);
  });

  it('returns nothing for an empty search', () => {
    expect(searchOccupations(list, '  ')).toEqual([]);
  });
});

describe('parseOccupationStats', () => {
  const json = {
    subclass: '190',
    min_group: 5,
    all: { granted: 40, p25: 100, median: 150, p75: 200 },
    occupations: [
      {
        code: '261313',
        title: 'Software Engineer',
        people: 9,
        waiting: 4,
        granted: 5,
        wait_days: { p25: 150, median: 200, p75: 230 },
      },
      {
        code: '254412',
        title: 'Registered Nurse (Aged Care)',
        people: 6,
        waiting: 5,
        granted: 1,
        wait_days: null,
      },
    ],
  };

  it('reads what the database returns', () => {
    const stats = parseOccupationStats(json);
    expect(stats?.occupations).toHaveLength(2);
    expect(stats?.occupations[1]?.wait_days).toBeNull();
  });

  it('is null for a non-skilled subclass (the database returns null)', () => {
    expect(parseOccupationStats(null)).toBeNull();
  });

  it('sorts A to Z or keeps the most shared first', () => {
    const rows = parseOccupationStats(json)?.occupations ?? [];
    expect(sortOccupations(rows, 'shared').map((r) => r.code)).toEqual(['261313', '254412']);
    expect(sortOccupations(rows, 'az').map((r) => r.code)).toEqual(['254412', '261313']);
  });
});

describe('myOccupationStatus', () => {
  const stats = {
    subclass: '190',
    min_group: 5,
    all: null,
    occupations: [
      { code: '254412', title: 'Nurse', people: 6, waiting: 6, granted: 0, wait_days: null },
    ],
  };

  it('says whether my occupation is listed, counted or not counted', () => {
    expect(myOccupationStatus({ occupation_code: '254412', share_occupation: true }, stats)).toBe(
      'listed',
    );
    expect(myOccupationStatus({ occupation_code: '261313', share_occupation: true }, stats)).toBe(
      'notListed',
    );
    expect(myOccupationStatus({ occupation_code: '254412', share_occupation: false }, stats)).toBe(
      'notCounted',
    );
    expect(myOccupationStatus({ occupation_code: null, share_occupation: false }, stats)).toBe(
      'none',
    );
    expect(myOccupationStatus(undefined, stats)).toBe('none');
  });
});
