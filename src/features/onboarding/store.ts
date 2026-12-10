import { create } from 'zustand';

import type { Visibility, VisaStatus } from '@/features/profile/schemas';

/** In Australia already, or not yet (planning, or applied offshore). */
export type Landed = 'here' | 'notYet';

export const ONBOARDING_STEPS = 6;

/** Answers collected across the onboarding steps, saved together at the end. */
type OnboardingState = {
  /** Given by Apple at sign-in, to prefill step 1. Apple only ever sends it once. */
  name: string;
  origin: string | null;
  landed: Landed | null;
  /** Here: the day they landed. Not yet: the day they plan to, or null if not sure. */
  arrivedOn: string | null;
  /** Not yet, and no date: they ticked "Not sure yet". */
  arrivalUnsure: boolean;
  visaSubclass: string;
  visaLabel: string;
  visaStatus: VisaStatus;
  visibility: Visibility;
  city: string;
  /** Not yet, and no city: they ticked "Not sure yet". */
  cityUnsure: boolean;
  set: (patch: Partial<Omit<OnboardingState, 'set' | 'reset'>>) => void;
  reset: () => void;
};

const initial = {
  name: '',
  origin: null,
  landed: null,
  arrivedOn: null,
  arrivalUnsure: false,
  visaSubclass: '',
  visaLabel: '',
  visaStatus: 'granted' as VisaStatus,
  visibility: 'connections' as Visibility,
  city: '',
  cityUnsure: false,
};

export const useOnboarding = create<OnboardingState>((set) => ({
  ...initial,
  set: (patch) => set(patch),
  reset: () => set(initial),
}));

/** Step 3 is answered: here with a date, or not yet with a date or "Not sure yet". */
export function arrivalAnswered(
  s: Pick<OnboardingState, 'landed' | 'arrivedOn' | 'arrivalUnsure'>,
): boolean {
  if (s.landed === 'here') return !!s.arrivedOn;
  if (s.landed === 'notYet') return !!s.arrivedOn || s.arrivalUnsure;
  return false;
}

/** Step 5 is answered: a city, or (not here yet) "Not sure yet". */
export function cityAnswered(s: Pick<OnboardingState, 'landed' | 'city' | 'cityUnsure'>): boolean {
  return !!s.city.trim() || (s.landed === 'notYet' && s.cityUnsure);
}
