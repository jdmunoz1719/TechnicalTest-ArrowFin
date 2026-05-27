"use client";

/**
 * Login page layout.
 * Renders the LoginForm from features/auth.
 * No logic here — page is intentionally thin (layout responsibility only).
 */
import { LoginForm } from "@/features/auth/components/LoginForm";

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo / brand */}
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold tracking-widest text-zinc-100 uppercase">
            ArrowFin
          </h1>
          <p className="mt-1 text-xs text-zinc-500 tracking-wide">
            Trader Portal
          </p>
        </div>

        <LoginForm />
      </div>
    </div>
  );
}
