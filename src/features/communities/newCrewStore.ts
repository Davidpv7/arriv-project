import { create } from 'zustand';

import { isBlockedStampCode, type StampCodeSource, type StampColor } from '@/features/feed/format';

import type { communityKinds } from './schemas';

export type CrewKind = (typeof communityKinds)[number];
export const NEW_CREW_STEPS = 5;

/** Answers for the "Start a crew" wizard, saved together on the last step. */
type NewCrewState = {
  name: string;
  kind: CrewKind;
  city: string;
  visaSubclass: string;
  language: string;
  description: string;
  stampColor: StampColor;
  /** Chosen stamp code: up to 3 capitals/digits or a flag. Empty = worked out automatically. */
  stampCode: string;
  /** Private: findable, but posts, members and chat are for members; people ask to join. */
  isPrivate: boolean;
  set: (patch: Partial<Omit<NewCrewState, 'set' | 'reset'>>) => void;
  reset: () => void;
};

const initial = {
  name: '',
  kind: 'city' as CrewKind,
  city: '',
  visaSubclass: '',
  language: '',
  description: '',
  stampColor: 'tangerine' as StampColor,
  stampCode: '',
  isPrivate: false,
};

export const useNewCrew = create<NewCrewState>((set) => ({
  ...initial,
  set: (patch) => set(patch),
  reset: () => set(initial),
}));

/** What each kind requires on the details step (i18n error key, or null when fine). */
export function detailsError(s: Pick<NewCrewState, 'kind' | 'city' | 'visaSubclass' | 'language'>) {
  if (s.kind === 'city' && !s.city.trim()) return 'communities.wizard.errors.city';
  if (s.kind === 'visa' && !/^\d{3}$/.test(s.visaSubclass)) return 'communities.wizard.errors.visa';
  if (s.kind === 'language' && !s.language) return 'communities.wizard.errors.language';
  return null;
}

export const nameError = (name: string) =>
  name.trim().length < 3 || name.trim().length > 40 ? 'communities.wizard.errors.name' : null;

export const stampCodeError = (code: string) =>
  isBlockedStampCode(code) ? 'communities.wizard.errors.stampCode' : null;

/** The crew as its stamp will see it once created (same fields the last step saves). */
export function crewStampSource(
  crew: Pick<NewCrewState, 'name' | 'kind' | 'city' | 'language' | 'visaSubclass' | 'stampCode'>,
): StampCodeSource {
  return {
    name: crew.name.trim() || 'Crew',
    kind: crew.kind,
    city: crew.city.trim() || null,
    language: crew.kind === 'language' ? crew.language || null : null,
    visa_subclass: crew.kind === 'visa' ? crew.visaSubclass || null : null,
    stamp_code: crew.stampCode || null,
  };
}
