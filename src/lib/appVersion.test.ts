import { versionLine } from './appVersion';

jest.mock('expo-updates', () => ({}));
jest.mock('expo-constants', () => ({}));

const base = {
  version: '1.0.1',
  updatesEnabled: true,
  isEmbeddedLaunch: false,
  updateId: '01a2595f-a319-7add-a0db-093568ea2f73',
  createdAt: new Date(2026, 11, 9, 16, 0),
};

describe('versionLine', () => {
  it('names the update that is running', () => {
    expect(versionLine(base)).toEqual({
      key: 'settings.versionUpdate',
      params: { version: '1.0.1', date: '9 DEC 2026', id: '01a2595f' },
    });
  });

  it('says when the app is still on the code it was built with', () => {
    expect(versionLine({ ...base, isEmbeddedLaunch: true })).toEqual({
      key: 'settings.versionBuiltIn',
      params: { version: '1.0.1' },
    });
  });

  it('shows only the version on web and in development', () => {
    expect(versionLine({ ...base, updatesEnabled: false })).toEqual({
      key: 'settings.version',
      params: { version: '1.0.1' },
    });
  });
});
