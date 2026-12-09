import { handleSchema } from './schemas';

/** A handle can change once in this many days after onboarding (the database enforces it). */
export const HANDLE_COOLDOWN_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/** When the handle can change again; null when it can change now. */
export function nextHandleChange(
  changedAt: string | null | undefined,
  now = new Date(),
): Date | null {
  if (!changedAt) return null;
  const next = new Date(new Date(changedAt).getTime() + HANDLE_COOLDOWN_DAYS * DAY_MS);
  return next > now ? next : null;
}

/** True when the text is a well-formed handle (3–20 lowercase letters, numbers or _). */
export function isWellFormedHandle(value: string): boolean {
  return handleSchema.safeParse(value).success && value === value.trim().toLowerCase();
}

/** i18n key for a failed handle save, or null when the error isn't about the handle. */
export function handleSaveErrorKey(error: unknown): string | null {
  if (typeof error !== 'object' || error === null) return null;
  const { code, message } = error as { code?: unknown; message?: unknown };
  if (code === '23505') return 'profile.errors.handleTaken';
  if (message === 'handle_reserved') return 'profile.errors.handleReserved';
  if (message === 'handle_cooldown') return 'profile.errors.handleCooldown';
  return null;
}
