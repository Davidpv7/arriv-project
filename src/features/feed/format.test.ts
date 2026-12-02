import i18n from '@/i18n';

import {
  asStampColor,
  communityCode,
  communityInitials,
  countryOfFlag,
  cleanStampCode,
  flagFor,
  gateCode,
  isBlockedStampCode,
  relativeTime,
  type StampCodeSource,
} from './format';

describe('relativeTime', () => {
  const t = i18n.t.bind(i18n);
  const now = new Date(2026, 10, 25, 12, 0, 0);
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();

  it('uses short units for recent posts', () => {
    expect(relativeTime(t, ago(20_000), now)).toBe('Now');
    expect(relativeTime(t, ago(5 * 60_000), now)).toBe('5m');
    expect(relativeTime(t, ago(3 * 3_600_000), now)).toBe('3h');
    expect(relativeTime(t, ago(2 * 86_400_000), now)).toBe('2d');
  });

  it('shows a date after a week, with the year only when different', () => {
    expect(relativeTime(t, new Date(2026, 2, 14, 9).toISOString(), now)).toBe('14 Mar');
    expect(relativeTime(t, new Date(2025, 11, 1, 9).toISOString(), now)).toBe('1 Dec 2025');
  });
});

describe('community helpers', () => {
  it('makes stamp initials from meaningful words', () => {
    expect(communityInitials('Sydney Newcomers')).toBe('SN');
    expect(communityInitials('Latinos en Sydney')).toBe('LS');
    expect(communityInitials('Student Visa 500 Crew')).toBe('SV');
    expect(communityInitials('Brasileiros na Austrália')).toBe('BA');
    expect(communityInitials('Perth')).toBe('PE');
  });

  const crew = (c: Partial<StampCodeSource> & Pick<StampCodeSource, 'name' | 'kind'>) => ({
    city: null,
    language: null,
    visa_subclass: null,
    stamp_code: null,
    ...c,
  });

  it('uses the code the creator chose first', () => {
    expect(
      communityCode(
        crew({
          name: 'Visas 186 in Tasmania',
          kind: 'visa',
          visa_subclass: '186',
          stamp_code: 'TAS',
        }),
      ),
    ).toBe('TAS');
    expect(communityCode(crew({ name: 'Colombians', kind: 'culture', stamp_code: '🇨🇴' }))).toBe(
      '🇨🇴',
    );
  });

  it('cleans typed codes and checks them', () => {
    expect(cleanStampCode('tas!')).toBe('TAS');
    expect(cleanStampCode('a b c d')).toBe('ABC');
    expect(isBlockedStampCode('KKK')).toBe(true);
    expect(isBlockedStampCode('TAS')).toBe(false);
  });

  it('turns countries into flags and back', () => {
    expect(flagFor('co')).toBe('🇨🇴');
    expect(countryOfFlag('🇨🇴')).toBe('CO');
    expect(countryOfFlag('TAS')).toBeNull();
    expect(countryOfFlag('😀')).toBeNull();
  });

  it('stamps visa crews with their subclass', () => {
    expect(
      communityCode(crew({ name: 'Visas 186 in Tasmania', kind: 'visa', visa_subclass: '186' })),
    ).toBe('186');
  });

  it('stamps city crews with the airport code, or the first 3 letters', () => {
    expect(communityCode(crew({ name: 'Hobart Newcomers', kind: 'city', city: 'Hobart' }))).toBe(
      'HBA',
    );
    expect(communityCode(crew({ name: 'Gong crew', kind: 'city', city: 'Wollongong' }))).toBe(
      'WOL',
    );
  });

  it('stamps language crews with the language code', () => {
    expect(
      communityCode(
        crew({ name: 'Latinos en Sydney', kind: 'language', city: 'Sydney', language: 'es' }),
      ),
    ).toBe('ES');
  });

  it('stamps culture crews with the country they name, else their language', () => {
    expect(communityCode(crew({ name: 'Colombians in Perth', kind: 'culture' }))).toBe('CO');
    expect(communityCode(crew({ name: 'New Zealand mates', kind: 'culture' }))).toBe('NZ');
    expect(
      communityCode(crew({ name: 'Brasileiros na Austrália', kind: 'culture', language: 'pt' })),
    ).toBe('PT');
    // Australia says nothing: every crew is here.
    expect(communityCode(crew({ name: 'Australian Footy Fans', kind: 'culture' }))).toBe('AF');
  });

  it('falls back to initials', () => {
    expect(communityCode(crew({ name: 'Surf Crew', kind: 'interest' }))).toBe('SC');
    expect(communityCode(crew({ name: 'Visa chat', kind: 'visa' }))).toBe('VC');
  });

  it('uses airport gates, AU for Australia-wide', () => {
    expect(gateCode('Sydney')).toBe('SYD');
    expect(gateCode('Wollongong')).toBe('WOL');
    expect(gateCode(null)).toBe('AU');
  });

  it('falls back to tangerine for unknown stamp colours', () => {
    expect(asStampColor('sky')).toBe('sky');
    expect(asStampColor('purple')).toBe('tangerine');
  });
});
