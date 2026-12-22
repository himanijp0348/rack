'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { DEFAULT_POST_AUTH_PATH } from '@/lib/auth/redirects';

interface LoginFormProps {
  redirectTo?: string;
  initialError?: string | null;
}

export function LoginForm({
  redirectTo = DEFAULT_POST_AUTH_PATH,
  initialError = null,
}: LoginFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  const router = useRouter();

  const signupHref =
    redirectTo !== DEFAULT_POST_AUTH_PATH
      ? `/signup?next=${encodeURIComponent(redirectTo)}`
      : '/signup';

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        throw signInError;
      }

      router.replace(redirectTo);
      router.refresh();
    } catch (err: unknown) {
      let message = err instanceof Error ? err.message : 'Failed to sign in.';
      if (message.includes('Invalid login credentials')) {
        message =
          'Invalid email or password. Please verify your credentials or create a new account.';
      }
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-rack-bg px-4 py-14 sm:py-12">
      <Link
        href="/"
        className="absolute top-6 left-6 inline-flex items-center gap-1.5 text-xs font-medium text-rack-muted transition-colors hover:text-rack-accent sm:top-8 sm:left-8"
      >
        <svg
          className="h-3.5 w-3.5 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
        </svg>
        <span>Back to home</span>
      </Link>

      <div className="w-full max-w-sm space-y-6">
        {/* Brand Lockup Header */}
        <div className="flex flex-col items-center text-center">
          <Link
            href="/"
            className="mb-3 block transition-opacity hover:opacity-85"
            aria-label="Rack home"
          >
            <Image
              src="/brand/rack-logo.png"
              alt="Rack"
              width={108}
              height={36}
              loading="eager"
              className="object-contain"
            />
          </Link>
          <h1 className="text-xl font-semibold tracking-tight text-rack-text">
            Sign in to Rack
          </h1>
          <p className="mt-1 text-xs text-rack-muted">
            Enter your email and password to access your digital wardrobe.
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            <div className="flex items-center justify-between gap-2">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                className="shrink-0 font-semibold text-red-600 hover:text-red-800"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Login Form Card */}
        <div className="rounded-xl border border-rack-border bg-rack-surface p-6 shadow-xs">
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-medium text-rack-text">
                Email address
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 block w-full rounded-lg border border-rack-border bg-rack-bg px-3 py-2 text-sm text-rack-text placeholder-rack-muted/60 focus:border-rack-accent focus:outline-hidden"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-rack-text">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 block w-full rounded-lg border border-rack-border bg-rack-bg px-3 py-2 text-sm text-rack-text placeholder-rack-muted/60 focus:border-rack-accent focus:outline-hidden"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex w-full items-center justify-center rounded-lg bg-rack-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <div className="flex items-center gap-2">
                  <svg className="h-4 w-4 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  <span>Signing in...</span>
                </div>
              ) : (
                'Sign In'
              )}
            </button>
          </form>
        </div>

        {/* Footer Navigation */}
        <p className="text-center text-xs text-rack-muted">
          Don&apos;t have an account?{' '}
          <Link href={signupHref} className="font-medium text-rack-accent hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
