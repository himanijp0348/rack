'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

const MIN_PASSWORD_LENGTH = 6;

export default function ResetPasswordPage() {
  const [hasSession, setHasSession] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [linkError, setLinkError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [updatedSuccess, setUpdatedSuccess] = useState(false);

  // Fallback resend reset email state when arriving with an expired/invalid link
  const [resendEmail, setResendEmail] = useState('');
  const [isResending, setIsResending] = useState(false);
  const [resendNotice, setResendNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    const supabase = createClient();

    const checkSession = async () => {
      try {
        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();
        const active = !error && Boolean(user);
        setHasSession(active);

        if (!active) {
          const params = new URLSearchParams(window.location.search);
          if (params.get('error') === 'invalid_or_expired_link') {
            setLinkError(
              'This password reset link is invalid or has expired. You can request a fresh link below.'
            );
          }
        }
      } catch {
        setHasSession(false);
      } finally {
        setCheckingSession(false);
      }
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session)) {
        setHasSession(true);
        setLinkError(null);
        setCheckingSession(false);
      }
    });

    void checkSession();

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const handleUpdatePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    setSubmitError(null);

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setSubmitError(
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setSubmitError('Passwords do not match. Please verify both entries.');
      return;
    }

    setIsSubmitting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        setSubmitError(error.message || 'Unable to reset your password.');
        return;
      }

      setNewPassword('');
      setConfirmPassword('');
      setUpdatedSuccess(true);
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to reset your password.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendReset = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isResending) return;

    const trimmedEmail = resendEmail.trim();
    if (!trimmedEmail) {
      setResendNotice({
        type: 'error',
        message: 'Please enter your email address.',
      });
      return;
    }

    setIsResending(true);
    setResendNotice(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });

      if (error) {
        setResendNotice({
          type: 'error',
          message: error.message || 'Unable to send reset email.',
        });
        return;
      }

      setResendNotice({
        type: 'success',
        message: `Reset link sent to ${trimmedEmail}. Please check your inbox.`,
      });
    } catch (err: unknown) {
      setResendNotice({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to send reset email right now.',
      });
    } finally {
      setIsResending(false);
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
            Reset your password
          </h1>
          <p className="mt-1 text-xs text-rack-muted">
            Choose a new password for your Rack account.
          </p>
        </div>

        <div className="rounded-xl border border-rack-border bg-rack-surface p-6 shadow-xs">
          {checkingSession ? (
            <p className="text-center text-xs text-rack-muted">
              Verifying recovery session...
            </p>
          ) : updatedSuccess ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                <svg
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                </svg>
              </div>
              <div>
                <h2 className="text-base font-semibold text-rack-text">
                  Password updated
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-rack-muted">
                  Your new password is active. Continue to your profile or wardrobe.
                </p>
              </div>
              <div className="flex flex-col gap-2 pt-1">
                <Link
                  href="/profile"
                  className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-rack-accent px-4 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover"
                >
                  Back to Profile
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex h-10 w-full items-center justify-center rounded-lg border border-rack-border bg-rack-bg px-4 text-sm font-medium text-rack-text transition-colors hover:border-rack-accent/45 hover:text-rack-accent"
                >
                  Go to Dashboard
                </Link>
              </div>
            </div>
          ) : hasSession ? (
            <form onSubmit={handleUpdatePassword} className="space-y-4">
              {submitError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
                >
                  {submitError}
                </div>
              )}

              <div>
                <label
                  htmlFor="reset-new-password"
                  className="block text-xs font-medium text-rack-text"
                >
                  New password
                </label>
                <input
                  id="reset-new-password"
                  type="password"
                  required
                  autoComplete="new-password"
                  minLength={MIN_PASSWORD_LENGTH}
                  value={newPassword}
                  onChange={(event) => {
                    setNewPassword(event.target.value);
                    if (submitError) setSubmitError(null);
                  }}
                  placeholder="At least 6 characters"
                  className="mt-1.5 block w-full rounded-lg border border-rack-border bg-rack-bg px-3 py-2 text-sm text-rack-text placeholder-rack-muted/60 focus:border-rack-accent focus:outline-hidden"
                />
              </div>

              <div>
                <label
                  htmlFor="reset-confirm-password"
                  className="block text-xs font-medium text-rack-text"
                >
                  Confirm new password
                </label>
                <input
                  id="reset-confirm-password"
                  type="password"
                  required
                  autoComplete="new-password"
                  minLength={MIN_PASSWORD_LENGTH}
                  value={confirmPassword}
                  onChange={(event) => {
                    setConfirmPassword(event.target.value);
                    if (submitError) setSubmitError(null);
                  }}
                  placeholder="Re-enter new password"
                  className="mt-1.5 block w-full rounded-lg border border-rack-border bg-rack-bg px-3 py-2 text-sm text-rack-text placeholder-rack-muted/60 focus:border-rack-accent focus:outline-hidden"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-lg bg-rack-accent px-4 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? 'Updating password...' : 'Save new password'}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              {linkError && (
                <div
                  role="alert"
                  className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"
                >
                  {linkError}
                </div>
              )}

              {!linkError && (
                <p className="text-xs leading-relaxed text-rack-muted">
                  Enter your account email to receive a password reset link.
                </p>
              )}

              {resendNotice && (
                <div
                  role={resendNotice.type === 'error' ? 'alert' : 'status'}
                  className={[
                    'rounded-lg border p-3 text-xs',
                    resendNotice.type === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-red-200 bg-red-50 text-red-700',
                  ].join(' ')}
                >
                  {resendNotice.message}
                </div>
              )}

              <form onSubmit={handleResendReset} className="space-y-3">
                <div>
                  <label
                    htmlFor="reset-email-input"
                    className="block text-xs font-medium text-rack-text"
                  >
                    Email address
                  </label>
                  <input
                    id="reset-email-input"
                    type="email"
                    required
                    value={resendEmail}
                    onChange={(event) => setResendEmail(event.target.value)}
                    placeholder="you@example.com"
                    className="mt-1.5 block w-full rounded-lg border border-rack-border bg-rack-bg px-3 py-2 text-sm text-rack-text placeholder-rack-muted/60 focus:border-rack-accent focus:outline-hidden"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isResending}
                  className="inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-lg bg-rack-accent px-4 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isResending ? 'Sending link...' : 'Send reset link'}
                </button>
              </form>

              <p className="pt-1 text-center text-xs text-rack-muted">
                <Link href="/login" className="font-medium text-rack-accent hover:underline">
                  Return to Sign In
                </Link>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
