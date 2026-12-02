import type { TFunction } from 'i18next';

import { COUNTRIES } from '@/features/onboarding/countries';
import { CITIES } from '@/features/profile/places';
import type { Tables } from '@/types/database';

/** "Now", "5m", "3h", "2d", then "14 Mar" (and the year if not this year). */
export function relativeTime(t: TFunction, iso: string, now = new Date()): string {
  const then = new Date(iso);
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60_000);
  if (minutes < 1) return t('time.now');
  if (minutes < 60) return t('time.minutes', { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t('time.hours', { count: hours });
  const days = Math.floor(hours / 24);
  if (days < 7) return t('time.days', { count: days });
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const label = `${then.getDate()} ${months[then.getMonth()]}`;
  return then.getFullYear() === now.getFullYear() ? label : `${label} ${then.getFullYear()}`;
}

export type StampCodeSource = Pick<
  Tables<'communities'>,
  'name' | 'kind' | 'city' | 'language' | 'visa_subclass' | 'stamp_code'
>;

/** A community's stamp: the code its creator chose, or one worked out from the crew. */
export function communityCode(c: StampCodeSource): string {
  return c.stamp_code || autoStampCode(c);
}

/**
 * Up to 3 characters from what the crew is about:
 * visa → subclass ("186"), city → airport code ("HBA"), language → language code ("ES"),
 * culture → the country named in it ("CO"), else its language; otherwise initials ("SC").
 */
export function autoStampCode(c: Omit<StampCodeSource, 'stamp_code'>): string {
  if (c.kind === 'visa' && c.visa_subclass) return c.visa_subclass;
  if (c.kind === 'city' && c.city) return gateCode(c.city);
  if (c.kind === 'language' && c.language) return c.language.toUpperCase();
  if (c.kind === 'culture') {
    const country = countryInName(c.name);
    if (country) return country;
    if (c.language) return c.language.toUpperCase();
  }
  return communityInitials(c.name);
}

// Every crew is in Australia, so naming it says nothing about the crew.
const NAMED_COUNTRIES = COUNTRIES.filter((c) => c.alpha2 !== 'AU' && c.name.length >= 4)
  .map((c) => ({ code: c.alpha2, name: c.name.toLowerCase() }))
  .sort((a, b) => b.name.length - a.name.length); // "South Korea" before "Korea"

/** "Colombians in Perth" → "CO": a word starting with a country's English name. */
function countryInName(name: string): string | undefined {
  const lower = ` ${name.toLowerCase()}`;
  return NAMED_COUNTRIES.find((c) => lower.includes(` ${c.name}`))?.code;
}

// Mirrors private.stamp_code_ok() in the database, which has the final say.
const BLOCKED_STAMP_CODES = new Set([
  'ASS',
  'CUM',
  'DIK',
  'DIC',
  'COC',
  'COK',
  'FAG',
  'FCK',
  'FUC',
  'FUK',
  'FKU',
  'KKK',
  'NIG',
  'NGR',
  'SEX',
  'TIT',
  'TWT',
  'WTF',
  'XXX',
  'SS',
  '88',
  'H8',
  'NAZ',
]);
export const STAMP_CODE_MAX = 3;

/** What someone types, as a stamp code: capitals and digits only, at most 3. */
export function cleanStampCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, STAMP_CODE_MAX);
}

export const isBlockedStampCode = (code: string) => BLOCKED_STAMP_CODES.has(code);

const REGIONAL_A = 0x1f1e6;

/** "CO" → 🇨🇴 (two regional indicator symbols). */
export function flagFor(alpha2: string): string {
  return String.fromCodePoint(
    ...[...alpha2.toUpperCase()].map((ch) => REGIONAL_A + ch.charCodeAt(0) - 65),
  );
}

/** 🇨🇴 → "CO"; null when the code isn't a flag. */
export function countryOfFlag(code: string): string | null {
  const points = [...code].map((ch) => ch.codePointAt(0) ?? 0);
  if (points.length !== 2 || points.some((p) => p < REGIONAL_A || p > REGIONAL_A + 25)) {
    return null;
  }
  return String.fromCharCode(...points.map((p) => p - REGIONAL_A + 65));
}

/** Two letters from a community's name: "Sydney Newcomers" → "SN". */
export function communityInitials(name: string): string {
  const words = name.split(/\s+/).filter((w) => /[A-Za-zÀ-ÿ0-9]/.test(w));
  const big = words.filter((w) => w.length > 2 || /^\d+$/.test(w));
  const pick = big.length >= 2 ? big : words;
  const letters = pick.length >= 2 ? pick[0][0] + pick[1][0] : (pick[0] ?? '?').slice(0, 2);
  return letters.toUpperCase();
}

/** Departures board gate: airport code for a known city, "AU" when Australia-wide. */
export function gateCode(city: string | null | undefined): string {
  if (!city) return 'AU';
  const known = CITIES.find((c) => c.name.toLowerCase() === city.trim().toLowerCase());
  return known?.code ?? city.trim().slice(0, 3).toUpperCase();
}

export type StampColor = 'tangerine' | 'sunshine' | 'sky' | 'card';
export const STAMP_COLORS: StampColor[] = ['tangerine', 'sunshine', 'sky', 'card'];
export const asStampColor = (c: string | null | undefined): StampColor =>
  STAMP_COLORS.includes(c as StampColor) ? (c as StampColor) : 'tangerine';
