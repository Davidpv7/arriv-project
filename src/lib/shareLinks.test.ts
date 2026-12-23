import { crewUrl, deviceFromUserAgent, getArrivUrl, linkDestination } from './shareLinks';

describe('share links', () => {
  it('builds crew and get links', () => {
    expect(crewUrl('sydney-newcomers')).toBe('https://arrivsocial.com/community/sydney-newcomers');
    expect(getArrivUrl('186')).toBe('https://arrivsocial.com/get?visa=186');
    expect(getArrivUrl(null)).toBe('https://arrivsocial.com/get');
    expect(getArrivUrl('18x')).toBe('https://arrivsocial.com/get');
  });

  it('sends a crew link to the crew', () => {
    expect(linkDestination('/community/sydney-newcomers')).toBe('/community/sydney-newcomers');
    expect(linkDestination('https://arrivsocial.com/community/Sydney-Newcomers/')).toBe(
      '/community/sydney-newcomers',
    );
  });

  it('sends a get link with a visa to its stats', () => {
    expect(linkDestination('/get?visa=186')).toBe('/visa-stats?subclass=186');
    expect(linkDestination('arriv://get?visa=500')).toBe(null); // host "get", not a path
    expect(linkDestination('/get')).toBe(null);
    expect(linkDestination('/get?visa=1866')).toBe(null);
  });

  it('ignores everything else', () => {
    expect(linkDestination(null)).toBe(null);
    expect(linkDestination('/home')).toBe(null);
    expect(linkDestination('/community/x/members')).toBe(null);
    expect(linkDestination('/community/%2F%2Fevil.com')).toBe(null);
    expect(linkDestination('https://evil.com/community/ok')).toBe('/community/ok');
    expect(linkDestination('//evil.com')).toBe(null);
  });

  it('tells phones apart', () => {
    expect(deviceFromUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe(
      'ios',
    );
    expect(deviceFromUserAgent('Mozilla/5.0 (Linux; Android 15; Pixel 9)')).toBe('android');
    expect(deviceFromUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe('ios');
    expect(deviceFromUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBe('other');
  });
});
