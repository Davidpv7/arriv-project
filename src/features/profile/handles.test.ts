import { dayMonthYear } from './format';
import { handleSaveErrorKey, isWellFormedHandle, nextHandleChange } from './handles';

describe('nextHandleChange', () => {
  const now = new Date('2026-12-09T10:00:00Z');

  it('is free when the handle never changed after onboarding', () => {
    expect(nextHandleChange(null, now)).toBeNull();
  });

  it('waits 30 days after a change', () => {
    expect(nextHandleChange('2026-12-01T10:00:00Z', now)?.toISOString()).toBe(
      '2026-12-31T10:00:00.000Z',
    );
  });

  it('is free again once 30 days have passed', () => {
    expect(nextHandleChange('2026-11-09T09:59:00Z', now)).toBeNull();
  });
});

describe('isWellFormedHandle', () => {
  it('accepts 3–20 lowercase letters, numbers or _', () => {
    expect(isWellFormedHandle('ana_costa22')).toBe(true);
  });

  it('rejects capitals, spaces, symbols and the wrong length', () => {
    for (const bad of ['Ana', 'an', 'ana costa', 'ana-costa', 'a'.repeat(21), ' ana']) {
      expect(isWellFormedHandle(bad)).toBe(false);
    }
  });
});

describe('handleSaveErrorKey', () => {
  it('names what went wrong with the handle', () => {
    expect(handleSaveErrorKey({ code: '23505', message: 'duplicate key' })).toBe(
      'profile.errors.handleTaken',
    );
    expect(handleSaveErrorKey({ code: 'P0001', message: 'handle_reserved' })).toBe(
      'profile.errors.handleReserved',
    );
    expect(handleSaveErrorKey({ code: 'P0001', message: 'handle_cooldown' })).toBe(
      'profile.errors.handleCooldown',
    );
  });

  it('ignores errors that are not about the handle', () => {
    expect(handleSaveErrorKey({ code: '08006', message: 'network' })).toBeNull();
    expect(handleSaveErrorKey(null)).toBeNull();
  });
});

describe('dayMonthYear', () => {
  it('writes the day with the fixed month names', () => {
    expect(dayMonthYear(new Date(2027, 0, 8))).toBe('8 JAN 2027');
  });
});
