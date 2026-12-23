/**
 * Links people share outside the app, and where those links lead inside it.
 * Pure: no React Native, so it's easy to test.
 */

import { WEBSITE_URL } from './storeLinks';

/** A crew's page. Opens the crew on the web (and in the app once app links are set up). */
export const crewUrl = (slug: string) => `${WEBSITE_URL}/community/${encodeURIComponent(slug)}`;

/** The smart "get Arriv" link: App Store on iPhone, Play on Android, the website elsewhere. */
export const getArrivUrl = (subclass?: string | null) =>
  subclass && SUBCLASS.test(subclass)
    ? `${WEBSITE_URL}/get?visa=${subclass}`
    : `${WEBSITE_URL}/get`;

const SUBCLASS = /^\d{3}$/;
const SLUG = /^[a-z0-9][a-z0-9-]{0,79}$/;

/**
 * Where a shared link should take someone once they're signed in and onboarded, or null
 * for Home. Only these shapes are accepted, so a link can't send people anywhere else:
 * - `/community/<slug>` → that crew
 * - `/get?visa=<3 digits>` → that visa's stats
 * `link` is a path with an optional query (`/get?visa=186`), or a full URL.
 */
export function linkDestination(link: string | null | undefined): string | null {
  if (!link) return null;
  let url: URL;
  try {
    url = new URL(link, 'https://arriv.invalid');
  } catch {
    return null;
  }
  const path = url.pathname.replace(/\/+$/, '');

  const crew = /^\/community\/([^/]+)$/.exec(path);
  if (crew) {
    const slug = decodeURIComponent(crew[1] ?? '').toLowerCase();
    return SLUG.test(slug) ? `/community/${slug}` : null;
  }

  if (path === '/get') {
    const visa = url.searchParams.get('visa');
    return visa && SUBCLASS.test(visa) ? `/visa-stats?subclass=${visa}` : null;
  }

  return null;
}

export type Device = 'ios' | 'android' | 'other';

/** Which store a phone browser belongs to, from its user agent. iPads count as iPhone. */
export function deviceFromUserAgent(ua: string, maxTouchPoints = 0): Device {
  if (/android/i.test(ua)) return 'android';
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios';
  // iPadOS Safari says "Macintosh" but has a touch screen.
  if (/macintosh/i.test(ua) && maxTouchPoints > 1) return 'ios';
  return 'other';
}
