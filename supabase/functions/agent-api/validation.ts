import { z } from 'npm:zod@3.25.76';

export const keyNameSchema = z.object({ name: z.string().trim().min(1).max(80) }).strict();
export const idSchema = z.string().uuid();
export function seattleDay(now: Date): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const part = (type: string) => parts.find(p => p.type === type)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}
export function walkSchema(now = new Date()) {
  return z.object({
    weather: z.enum(['sun', 'cloudy', 'rain', 'snow']),
    peed: z.boolean().optional().default(false),
    pooped: z.boolean().optional().default(false),
    accident: z.boolean().optional().default(false),
    notes: z.string().max(1000).optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').refine(value => {
      const parsed = new Date(`${value}T12:00:00Z`);
      return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value && value >= '0001-01-01';
    }, 'Choose a real calendar date').refine(value => value <= seattleDay(now), 'Future dates are not allowed').optional(),
  }).strict();
}
export async function hashKey(key: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}
export function generateKey(): string {
  return 'llw_' + Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
}
