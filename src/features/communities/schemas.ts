import { z } from 'zod';

import { isBlockedStampCode, type StampColor } from '@/features/feed/format';

export const communityKinds = ['city', 'visa', 'language', 'culture', 'interest'] as const;

/** Languages offered for language crews, named in their own language. */
export const LANGUAGES = [
  { code: 'es', name: 'Español' },
  { code: 'pt', name: 'Português' },
  { code: 'zh', name: '中文' },
  { code: 'hi', name: 'हिन्दी' },
  { code: 'ko', name: '한국어' },
  { code: 'ja', name: '日本語' },
  { code: 'vi', name: 'Tiếng Việt' },
  { code: 'tl', name: 'Filipino' },
  { code: 'id', name: 'Bahasa Indonesia' },
  { code: 'th', name: 'ไทย' },
  { code: 'ne', name: 'नेपाली' },
  { code: 'ar', name: 'العربية' },
  { code: 'fr', name: 'Français' },
  { code: 'de', name: 'Deutsch' },
  { code: 'it', name: 'Italiano' },
] as const;

/** Editing a crew (owner and admins). Kind, visa and language stay as created. */
export const crewEditSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3, 'communities.wizard.errors.name')
      .max(40, 'communities.wizard.errors.name'),
    description: z.string().trim().max(500, 'communities.wizard.errors.description'),
    kind: z.enum(communityKinds),
    city: z.string().trim().max(60, 'communities.wizard.errors.city'),
    stampCode: z
      .string()
      .refine((c) => !isBlockedStampCode(c), 'communities.wizard.errors.stampCode'),
    isPrivate: z.boolean(),
    stampColor: z.enum([
      'tangerine',
      'sunshine',
      'sky',
      'card',
    ] as const satisfies readonly StampColor[]),
  })
  .refine((v) => v.kind !== 'city' || v.city.length > 0, {
    path: ['city'],
    message: 'communities.wizard.errors.city',
  });

export type CrewEditValues = z.infer<typeof crewEditSchema>;
