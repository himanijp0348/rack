'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { DEFAULT_POST_AUTH_PATH } from '@/lib/auth/redirects';

interface SignupFormProps {
  redirectTo?: string;
}

export function SignupForm({ redirectTo = DEFAULT_POST_AUTH_PATH }: SignupFormProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);

  const router = useRouter();

  const loginHref =
    redirectTo !== DEFAULT_POST_AUTH_PATH
      ? `/login?next=${encodeURIComponent(redirectTo)}`
      : '/login';

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = fullName.trim();
    if (!trimmedName) {
      setError('Please enter your full name.');
      return;
    }

    // Validate matching passwords before sending request
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please verify your passwords.');
      return;
    }

    if (password.length < 6) {
      setError('Password should be at least 6 characters long.');
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();
      const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectTo)}`;
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: trimmedName,
          },
          emailRedirectTo,
        },
      });

      if (signUpError) {
        throw signUpError;
      }

      // If session is immediately active (email confirmation disabled in Supabase)
      if (data.session) {
        router.replace(redirectTo);
        router.refresh();
      } else if (data.user) {
        // Email confirmation required
        setConfirmationSent(true);
      }
    } catch (err: unknown) {
      let message = err instanceof Error ? err.message : 'Failed to create account.';

      if (message.includes('invalid') && message.includes('Email')) {
        message = 'Please enter a valid email address (for example, name@domain.com).';
      } else if (
        message.includes('rate limit') ||
        message.includes('over_email_send_rate_limit')
      ) {
        message =
          'Too many verification emails were requested recently. Please wait a few minutes and try again.';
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
            Create your Rack account
          </h1>
          <p className="mt-1 text-xs text-rack-muted">
            Start organizing and styling your digital wardrobe.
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

        {/* Email Confirmation Screen */}
        {confirmationSent ? (
          <div className="space-y-4 rounded-xl border border-rack-border bg-rack-surface p-6 text-center shadow-xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rack-accent/10 text-rack-accent">
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                />
              </svg>
            </div>
            <h2 className="text-base font-semibold text-rack-text">Check your email</h2>
            <p className="text-xs leading-relaxed text-rack-muted">
              We sent a confirmation link to{' '}
              <span className="font-semibold text-rack-text">{email}</span>. Please click the
              link in your email to activate your account.
            </p>
            <div className="pt-2">
              <Link
                href={loginHref}
                className="inline-block w-full rounded-lg bg-rack-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover"
              >
                Back to Sign In
              </Link>
            </div>
          </div>
        ) : (
          /* Signup Form Card */
          <div className="rounded-xl border border-rack-border bg-rack-surface p-6 shadow-xs">
            <form onSubmit={handleSignup} className="space-y-4">
              <div>
                <label htmlFor="full-name" className="block text-xs font-medium text-rack-text">
                  Full name
                </label>
                <input
                  id="full-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Mercer"
                  className="mt-1.5 block w-full rounded-lg border border-rack-border bg-rack-bg px-3 py-2 text-sm text-rack-text placeholder-rack-muted/60 focus:border-rack-accent focus:outline-hidden"
                />
              </div>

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
                  placeholder="At least 6 characters"
                  className="mt-1.5 block w-full rounded-lg border border-rack-border bg-rack-bg px-3 py-2 text-sm text-rack-text placeholder-rack-muted/60 focus:border-rack-accent focus:outline-hidden"
                />
              </div>

              <div>
                <label htmlFor="confirmPassword" className="block text-xs font-medium text-rack-text">
                  Confirm Password
                </label>
                <input
                  id="confirmPassword"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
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
                    <span>Creating Account...</span>
                  </div>
                ) : (
                  'Create Account'
                )}
              </button>
            </form>
          </div>
        )}

        {/* Footer Navigation */}
        {!confirmationSent && (
          <p className="text-center text-xs text-rack-muted">
            Already have an account?{' '}
            <Link href={loginHref} className="font-medium text-rack-accent hover:underline">
              Sign in
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
