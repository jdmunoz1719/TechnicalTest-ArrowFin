/**
 * Zod schema for login form validation.
 *
 * Defines the shape and validation rules for the two login fields:
 * - `traderId`: must match the format T-<digits> (e.g. "T-001"), 1–50 chars.
 * - `accountId`: must match the format ACC-<digits> (e.g. "ACC-1001"), 1–50 chars.
 *
 * `LoginFormValues` is inferred directly from the schema, so the TypeScript type
 * and the runtime validation rules are always in sync — no duplication required.
 */
import { z } from 'zod';

export const loginSchema = z.object({
  traderId: z
    .string()
    .min(1, 'Trader ID is required')
    .max(50, 'Trader ID too long')
    /** Enforces the canonical trader-ID format: letter "T" followed by a dash and one-or-more digits. */
    .regex(/^T-\d+$/, 'Format: T-001'),

  accountId: z
    .string()
    .min(1, 'Account ID is required')
    .max(50, 'Account ID too long')
    /** Enforces the canonical account-ID format: prefix "ACC-" followed by one-or-more digits. */
    .regex(/^ACC-\d+$/, 'Format: ACC-1001'),
});

/** TypeScript type inferred from `loginSchema` — used as the generic for React Hook Form. */
export type LoginFormValues = z.infer<typeof loginSchema>;
