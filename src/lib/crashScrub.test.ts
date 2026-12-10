import type { ErrorEvent } from '@sentry/react-native';

import { scrubEvent, scrubText } from './crashScrub';

describe('scrubText', () => {
  it.each([
    [
      'Could not open https://x.supabase.co/storage/v1/object/sign/backpack/a/b?token=eyJh.b',
      'Could not open [link]',
    ],
    ['No file at file:///var/mobile/passport.pdf', 'No file at [link]'],
    ['User ana.lopez@example.com not found', 'User [email] not found'],
    ['JWT eyJhbGciOi.eyJzdWIi.sig-na_ture expired', 'JWT [token] expired'],
    ['Row 4b1c1f0e-7a52-4c38-9d51-0a2f6f1f9a10 missing', 'Row [id] missing'],
    ['Profile @ana_mtl is private', 'Profile [handle] is private'],
    ['Bad phone +61 412 345 678', 'Bad phone [number]'],
    ['Passport PA1234567 rejected', 'Passport [code] rejected'],
    [
      'invalid input syntax for type date: "born 3 May"',
      'invalid input syntax for type date: [value]',
    ],
  ])('%s', (message, expected) => {
    expect(scrubText(message)).toBe(expected);
  });

  it('keeps what makes a bug findable', () => {
    for (const message of [
      "Cannot read property 'name' of undefined",
      'duplicate key value violates unique constraint "profiles_handle_key"',
      'useUserId called without a session',
    ]) {
      expect(scrubText(message)).toBe(message);
    }
  });

  it('cuts very long messages', () => {
    expect(scrubText('word '.repeat(200))).toHaveLength(300);
  });
});

describe('scrubEvent', () => {
  const event: ErrorEvent = {
    type: undefined,
    event_id: 'abc',
    release: 'app.arriv@1.0.3+9',
    server_name: "Ana's iPhone",
    user: { id: 'random-install-id', email: 'ana@example.com', ip_address: '1.2.3.4' },
    request: { url: 'https://arrivsocial.com/profile/ana?invite=secret' },
    breadcrumbs: [{ category: 'fetch', data: { url: 'https://x.supabase.co/?handle=ana' } }],
    extra: { __serialized__: { details: 'Key (handle)=(ana) already exists.' } },
    tags: { 'event.origin': 'javascript', url: 'https://arrivsocial.com/profile/ana' },
    contexts: {
      device: { model: 'iPhone17,1', name: "Ana's iPhone", timezone: 'Australia/Sydney' },
      culture: { locale: 'es_CO', timezone: 'Australia/Sydney' },
    },
    exception: {
      values: [
        {
          type: 'Error',
          value: 'No access for ana@example.com',
          mechanism: { type: 'generic', handled: false, data: { handle: 'ana' } },
          stacktrace: {
            frames: [
              {
                filename: 'https://arrivsocial.com/entry.js?user=ana',
                lineno: 4,
                vars: { email: 'ana@example.com' },
              },
            ],
          },
        },
      ],
    },
  };

  it('keeps the error, its location and the phone model', () => {
    const sent = scrubEvent(event);
    expect(sent.release).toBe('app.arriv@1.0.3+9');
    expect(sent.contexts).toEqual({ device: { model: 'iPhone17,1' } });
    expect(sent.tags).toEqual({ 'event.origin': 'javascript' });
    expect(sent.exception?.values?.[0]).toEqual({
      type: 'Error',
      value: 'No access for [email]',
      mechanism: { type: 'generic', handled: false },
      stacktrace: { frames: [{ filename: 'https://arrivsocial.com/entry.js', lineno: 4 }] },
    });
  });

  it('sends the random install ID and a dummy address, never the person', () => {
    expect(scrubEvent(event).user).toEqual({ id: 'random-install-id', ip_address: '0.0.0.0' });
  });

  it('drops everything personal, wherever it was', () => {
    const sent = JSON.stringify(scrubEvent(event));
    for (const secret of [/\bana\b/i, /1\.2\.3\.4/, /supabase/, /secret/, /Sydney/, /es_CO/]) {
      expect(sent).not.toMatch(secret);
    }
  });
});
