/**
 * Login form built with React Hook Form and Zod schema validation.
 *
 * Key design decisions:
 * - Validation runs on submit (React Hook Form default). Field-level error
 *   messages from Zod are rendered directly below the relevant input.
 * - Loading (`isPending`) and server error (`error`) state come from the
 *   `useLogin` mutation — no local `useState` is needed in this component.
 * - Default values are pre-filled with a dev account to speed up local testing.
 */
'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { loginSchema, type LoginFormValues } from '../schemas/login.schema';
import { useLogin } from '../hooks/useLogin';

export function LoginForm() {
  const { mutate: login, isPending, error } = useLogin();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    /**
     * `zodResolver` bridges React Hook Form and Zod: on every validation trigger
     * it runs `loginSchema.parse` and maps Zod errors back to RHF's error format.
     */
    resolver: zodResolver(loginSchema),
    defaultValues: { traderId: 'T-001', accountId: 'ACC-1001' },
  });

  return (
    <form
      /**
       * `handleSubmit` first validates the form via the Zod resolver; only when
       * validation passes does it call the inner callback with the typed values,
       * which are forwarded directly to the `login` mutation.
       */
      onSubmit={handleSubmit((values) => login(values))}
      className="rounded-xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl"
    >
      <h2 className="text-sm font-semibold text-zinc-300 mb-5">
        Sign in to your account
      </h2>

      <div className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1.5">
            Trader ID
          </label>
          <input
            {...register('traderId')}
            placeholder="T-001"
            className="w-full rounded-md border border-zinc-700 bg-zinc-800 px-3 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500/50 transition-colors"
          />
          {errors.traderId && (
            <p className="mt-1 text-xs text-red-400">{errors.traderId.message}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1.5">
            Account ID
          </label>
          <input
            {...register('accountId')}
            placeholder="ACC-1001"
            className="w-full rounded-md border border-zinc-700 bg-zinc-800 px-3 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500/50 transition-colors"
          />
          {errors.accountId && (
            <p className="mt-1 text-xs text-red-400">{errors.accountId.message}</p>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-md bg-red-500/10 border border-red-500/30 px-3 py-2.5">
          <p className="text-xs font-medium text-red-400">
            {error instanceof Error ? error.message : 'Login failed'}
          </p>
        </div>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="mt-6 w-full rounded-md bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/50"
      >
        {isPending ? 'Signing in...' : 'Sign in'}
      </button>

      <div className="mt-5 border-t border-zinc-800 pt-4">
        <p className="text-xs text-zinc-600 text-center">Dev accounts</p>
        <div className="mt-2 space-y-1 text-xs font-mono text-zinc-600 text-center">
          <div>T-001 / ACC-1001 (BRK-ARWP)</div>
          <div>T-004 / ACC-1005 (BRK-PROP1)</div>
        </div>
      </div>
    </form>
  );
}
