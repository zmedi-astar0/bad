import { z } from 'zod';
import { AppError } from './errors.js';

const email = z.string().trim().toLowerCase().email('بريد إلكتروني غير صالح').max(120);
const password = z.string().min(8, 'كلمة المرور 8 أحرف على الأقل').max(100)
  .refine((p) => /[A-Za-z\u0600-\u06FF]/.test(p) && /\d/.test(p), 'كلمة المرور يجب أن تحتوي حروفًا وأرقامًا');
const displayName = z.string().trim().min(2, 'الاسم حرفان على الأقل').max(30, 'الاسم 30 حرفًا كحد أقصى')
  .refine((s) => !/[<>]/.test(s), 'الاسم يحتوي رموزًا غير مسموحة');

export const schemas = {
  register: z.object({ email, password, displayName }),
  login: z.object({ email, password: z.string().min(1).max(100) }),
  forgot: z.object({ email }),
  reset: z.object({ token: z.string().min(20).max(200), password }),
  resetSupabase: z.object({ accessToken: z.string().min(20).max(4000), password }),
  profilePatch: z.object({ displayName: displayName.optional(), bio: z.string().trim().max(200).refine((s) => !/[<>]/.test(s), 'رموز غير مسموحة').optional() }).strict(),
  settingsPatch: z.object({
    theme: z.enum(['midnight', 'galaxy', 'rose', 'ocean', 'emerald', 'pearl']).optional(),
    perf_mode: z.enum(['auto', 'ultra', 'balanced', 'lite']).optional(),
    language: z.enum(['ar', 'en']).optional(),
    sound: z.union([z.literal(0), z.literal(1)]).optional(),
    privacy: z.object({ show_bio: z.boolean(), show_stats: z.boolean(), show_achievements: z.boolean() }).optional(),
  }).strict(),
  createSession: z.object({ durationMin: z.number().int() }),
  joinSession: z.object({ code: z.string().min(4).max(20) }),
  card: z.object({
    template: z.enum(['romance', 'sunset', 'galaxy', 'garden', 'gold', 'ocean']),
    message: z.string().trim().min(1, 'اكتب رسالة البطاقة').max(240),
    style: z.object({ font: z.enum(['classic', 'modern', 'hand']).default('classic'), color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#ffffff'), ornament: z.enum(['hearts', 'stars', 'petals', 'none']).default('hearts') }).default({}),
  }),
  gift: z.object({ giftId: z.string().min(2).max(40) }),
  equip: z.object({ giftId: z.string().min(2).max(40).nullable(), kind: z.enum(['frame', 'background', 'badge', 'effect']) }),
};

export function parse(schema, data) {
  const r = schema.safeParse(data ?? {});
  if (!r.success) {
    const first = r.error.issues[0];
    throw new AppError('validation', first?.message || 'بيانات غير صالحة', 400);
  }
  return r.data;
}
