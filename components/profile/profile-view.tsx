'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { Instrument_Serif, Manrope } from 'next/font/google';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { clearSignedUrlCache } from '@/lib/storage/client-signed-url-cache';
import { createClient } from '@/lib/supabase/client';
import './profile.css';

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  display: 'swap',
});

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
});

export interface ProfileUserSnapshot {
  fullName: string | null;
  avatarUrl: string | null;
  email: string | null;
  emailConfirmedAt: string | null;
  createdAt: string;
}

interface ProfileViewProps {
  initialUser: ProfileUserSnapshot;
}

const MAX_FULL_NAME_LENGTH = 100;
const MIN_PASSWORD_LENGTH = 6;

function formatUtcDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return 'Unavailable';
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

function getInitials(fullName: string | null, email: string | null): string {
  if (fullName) {
    const parts = fullName.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
  }

  if (email) {
    const handle = email.split('@')[0]?.trim();
    if (handle) {
      return handle.slice(0, 2).toUpperCase();
    }
  }

  return 'M';
}

function isSessionExpiredError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const record = error as { status?: unknown; message?: unknown; name?: unknown };
  if (record.status === 401 || record.status === 403) return true;
  if (record.name === 'AuthSessionMissingError') return true;
  const msg = typeof record.message === 'string' ? record.message.toLowerCase() : '';
  return (
    msg.includes('session missing') ||
    msg.includes('session_not_found') ||
    msg.includes('refresh token') ||
    msg.includes('jwt expired') ||
    msg.includes('invalid jwt') ||
    msg.includes('not authenticated')
  );
}

function EyeToggleIcon({ visible }: { visible: boolean }) {
  if (visible) {
    return (
      <svg
        className="h-4 w-4"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.7}
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88"
        />
      </svg>
    );
  }

  return (
    <svg
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
      />
    </svg>
  );
}

export function ProfileView({ initialUser }: ProfileViewProps) {
  const router = useRouter();

  const [fullName, setFullName] = useState<string | null>(initialUser.fullName);
  const [avatarUrl] = useState<string | null>(initialUser.avatarUrl);
  const [avatarError, setAvatarError] = useState(false);
  const [email] = useState<string | null>(initialUser.email);
  const [emailConfirmedAt] = useState<string | null>(initialUser.emailConfirmedAt);
  const [createdAt] = useState<string>(initialUser.createdAt);

  // Session expiry banner state
  const [sessionExpired, setSessionExpired] = useState(false);

  // Profile information edit state
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [draftFullName, setDraftFullName] = useState(initialUser.fullName ?? '');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const personalInfoSectionRef = useRef<HTMLElement | null>(null);
  const fullNameInputRef = useRef<HTMLInputElement | null>(null);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Forgot / reset password email state
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [resetNotice, setResetNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Sign out modal state
  const [showSignOutModal, setShowSignOutModal] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const signingOutRef = useRef(false);

  const initials = getInitials(fullName, email);
  const isVerified = Boolean(emailConfirmedAt);
  const createdDateLabel = formatUtcDate(createdAt);
  const verifiedDateLabel = emailConfirmedAt ? formatUtcDate(emailConfirmedAt) : null;

  useEffect(() => {
    if (!showSignOutModal) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSigningOut) {
        setShowSignOutModal(false);
        setSignOutError(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showSignOutModal, isSigningOut]);

  const verifySessionOrFlagExpired = useCallback(async () => {
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) {
        setSessionExpired(true);
        return false;
      }
      return true;
    } catch {
      setSessionExpired(true);
      return false;
    }
  }, []);

  const handleStartEditProfile = () => {
    setDraftFullName(fullName ?? '');
    setProfileNotice(null);
    setIsEditingProfile(true);
    window.requestAnimationFrame(() => {
      personalInfoSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
      fullNameInputRef.current?.focus();
    });
  };

  const handleCancelEditProfile = () => {
    setDraftFullName(fullName ?? '');
    setProfileNotice(null);
    setIsEditingProfile(false);
  };

  const handleSaveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSavingProfile) return;

    setProfileNotice(null);
    const trimmed = draftFullName.trim();

    if (!trimmed) {
      setProfileNotice({
        type: 'error',
        message: 'Please enter your full name.',
      });
      return;
    }

    if (trimmed.length > MAX_FULL_NAME_LENGTH) {
      setProfileNotice({
        type: 'error',
        message: `Full name must be ${MAX_FULL_NAME_LENGTH} characters or fewer.`,
      });
      return;
    }

    if (trimmed === (fullName ?? '')) {
      setIsEditingProfile(false);
      return;
    }

    setIsSavingProfile(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.updateUser({
        data: {
          full_name: trimmed,
        },
      });

      if (error) {
        if (isSessionExpiredError(error)) {
          setSessionExpired(true);
          setProfileNotice({
            type: 'error',
            message: 'Your session has expired. Please sign in again to save changes.',
          });
          return;
        }
        setProfileNotice({
          type: 'error',
          message: error.message || 'Unable to update your profile name.',
        });
        return;
      }

      const updatedRaw =
        typeof data.user?.user_metadata?.full_name === 'string'
          ? data.user.user_metadata.full_name.trim()
          : trimmed;

      setFullName(updatedRaw || trimmed);
      setDraftFullName(updatedRaw || trimmed);
      setIsEditingProfile(false);
      setProfileNotice({
        type: 'success',
        message: 'Your profile information has been saved.',
      });
      router.refresh();
    } catch (err: unknown) {
      if (isSessionExpiredError(err)) {
        setSessionExpired(true);
      } else {
        await verifySessionOrFlagExpired();
      }
      setProfileNotice({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to update your profile right now. Please try again.',
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleChangePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isUpdatingPassword) return;

    setPasswordNotice(null);

    if (!email) {
      setPasswordNotice({
        type: 'error',
        message: 'No email address is associated with this account.',
      });
      return;
    }

    if (!currentPassword) {
      setPasswordNotice({
        type: 'error',
        message: 'Please enter your current password.',
      });
      return;
    }

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setPasswordNotice({
        type: 'error',
        message: `New password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
      });
      return;
    }

    if (newPassword === currentPassword) {
      setPasswordNotice({
        type: 'error',
        message: 'New password must be different from your current password.',
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordNotice({
        type: 'error',
        message: 'New passwords do not match.',
      });
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const supabase = createClient();

      // Confirm the user still has an active session before re-verifying credentials
      const {
        data: { user: activeUser },
        error: userCheckError,
      } = await supabase.auth.getUser();

      if (userCheckError || !activeUser) {
        setSessionExpired(true);
        setPasswordNotice({
          type: 'error',
          message: 'Your session has expired. Please sign in again.',
        });
        return;
      }

      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email,
        password: currentPassword,
      });

      if (verifyError) {
        const lower = verifyError.message.toLowerCase();
        setPasswordNotice({
          type: 'error',
          message: lower.includes('invalid login credentials')
            ? 'Your current password is incorrect.'
            : verifyError.message || 'Unable to verify your current password.',
        });
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) {
        if (isSessionExpiredError(updateError)) {
          setSessionExpired(true);
          setPasswordNotice({
            type: 'error',
            message: 'Your session has expired. Please sign in again.',
          });
          return;
        }
        setPasswordNotice({
          type: 'error',
          message: updateError.message || 'Unable to update your password.',
        });
        return;
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);
      setPasswordNotice({
        type: 'success',
        message: 'Your password has been updated.',
      });
    } catch (err: unknown) {
      if (isSessionExpiredError(err)) {
        setSessionExpired(true);
      } else {
        await verifySessionOrFlagExpired();
      }
      setPasswordNotice({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to update your password right now.',
      });
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleSendPasswordReset = async () => {
    if (isSendingReset) return;
    setResetNotice(null);

    if (!email) {
      setResetNotice({
        type: 'error',
        message: 'No email address is associated with this account.',
      });
      return;
    }

    setIsSendingReset(true);
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo,
      });

      if (error) {
        const lower = error.message.toLowerCase();
        setResetNotice({
          type: 'error',
          message:
            lower.includes('rate limit') || lower.includes('over_email_send_rate_limit')
              ? 'Too many reset emails requested recently. Please wait a few minutes before trying again.'
              : error.message || 'Unable to send password reset email.',
        });
        return;
      }

      setResetNotice({
        type: 'success',
        message: `Password reset link sent to ${email}. Open the email link to set a new password.`,
      });
    } catch (err: unknown) {
      setResetNotice({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to send password reset email right now.',
      });
    } finally {
      setIsSendingReset(false);
    }
  };

  const handleConfirmSignOut = async () => {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    setIsSigningOut(true);
    setSignOutError(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();
      if (error) {
        throw error;
      }

      clearSignedUrlCache();
      router.replace('/login');
      router.refresh();
    } catch (err: unknown) {
      setSignOutError(
        err instanceof Error ? err.message : 'Unable to sign out. Please try again.'
      );
      signingOutRef.current = false;
      setIsSigningOut(false);
    }
  };

  return (
    <div className={`${manrope.className} mx-auto w-full max-w-4xl space-y-6 pb-8`}>
      {/* ── Editorial Page Header ─────────────────────────────────── */}
      <header className="border-b border-rack-border/80 pb-5">
        <h1
          className={`${instrumentSerif.className} profile-serif-display text-[clamp(2.1rem,3.4vw,2.85rem)] font-normal leading-[1.06] tracking-[-0.02em] text-rack-text`}
        >
          Your profile.
        </h1>
        <p className="mt-1.5 text-sm text-rack-muted">
          Personal details, account security, and session settings.
        </p>
      </header>

      {/* ── Expired Session Banner ────────────────────────────────── */}
      {sessionExpired && (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/90 px-5 py-4 text-sm text-amber-900 sm:flex-row sm:items-center"
        >
          <div>
            <p className="font-medium">Your session is no longer active.</p>
            <p className="mt-0.5 text-xs text-amber-800">
              Please sign in again to continue updating your profile or security settings.
            </p>
          </div>
          <Link
            href="/login"
            className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-rack-accent px-4 text-xs font-medium text-white transition-colors hover:bg-rack-accent-hover"
          >
            Sign in again
          </Link>
        </div>
      )}

      {/* ── Profile Overview Header Card ──────────────────────────── */}
      <section
        aria-label="Profile overview"
        className="flex flex-col justify-between gap-6 rounded-xl border border-rack-border bg-[#F4F1EC] p-6 sm:flex-row sm:items-center sm:p-7"
      >
        <div className="flex min-w-0 items-center gap-4 sm:gap-5">
          {avatarUrl && !avatarError ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt={fullName ? `${fullName} avatar` : 'Profile avatar'}
              onError={() => setAvatarError(true)}
              className="h-16 w-16 shrink-0 rounded-full border border-rack-border bg-rack-surface object-cover sm:h-20 sm:w-20"
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-rack-accent/25 bg-rack-accent/10 text-lg font-semibold tracking-wide text-rack-accent select-none sm:h-20 sm:w-20 sm:text-xl"
            >
              {initials}
            </div>
          )}

          <div className="min-w-0 space-y-1">
            <h2
              className={`${instrumentSerif.className} profile-serif-display truncate text-2xl font-normal leading-tight text-rack-text sm:text-[28px]`}
            >
              {fullName ?? 'Rack Member'}
            </h2>
            <p className="truncate text-sm text-rack-muted">
              {email ?? 'No email on file'}
            </p>
            <p className="text-xs text-rack-muted/85">
              Member since {createdDateLabel}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleStartEditProfile}
          className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 self-start rounded-lg border border-rack-border bg-rack-surface px-4 text-sm font-medium text-rack-text transition-colors hover:border-rack-accent/45 hover:text-rack-accent sm:self-center"
        >
          <svg
            className="h-4 w-4 text-rack-muted"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487Zm0 0L19.5 7.125"
            />
          </svg>
          <span>Edit profile</span>
        </button>
      </section>

      {/* ── 1. Profile Information ────────────────────────────────── */}
      <section
        ref={personalInfoSectionRef}
        aria-labelledby="profile-information-heading"
        className="rounded-xl border border-rack-border bg-rack-surface p-6 sm:p-7"
      >
        <div className="flex flex-col justify-between gap-3 border-b border-rack-border/70 pb-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-rack-muted">
              01 · PERSONAL DETAILS
            </p>
            <h2
              id="profile-information-heading"
              className="mt-1 text-base font-semibold text-rack-text"
            >
              Profile information
            </h2>
          </div>

          {!isEditingProfile && (
            <button
              type="button"
              onClick={handleStartEditProfile}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center self-start rounded-lg border border-rack-border bg-rack-bg px-3.5 text-xs font-medium text-rack-text transition-colors hover:border-rack-accent/40 hover:text-rack-accent sm:self-auto"
            >
              Edit name
            </button>
          )}
        </div>

        {profileNotice && (
          <div
            role={profileNotice.type === 'error' ? 'alert' : 'status'}
            className={[
              'mt-4 rounded-lg border px-3.5 py-2.5 text-xs',
              profileNotice.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-700',
            ].join(' ')}
          >
            {profileNotice.message}
          </div>
        )}

        {isEditingProfile ? (
          <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
            <div className="max-w-md">
              <label
                htmlFor="profile-full-name"
                className="block text-xs font-medium text-rack-text"
              >
                Full name
              </label>
              <input
                ref={fullNameInputRef}
                id="profile-full-name"
                type="text"
                autoComplete="name"
                maxLength={MAX_FULL_NAME_LENGTH}
                value={draftFullName}
                onChange={(event) => {
                  setDraftFullName(event.target.value);
                  if (profileNotice) setProfileNotice(null);
                }}
                placeholder="Enter your full name"
                disabled={isSavingProfile}
                className="mt-1.5 block w-full rounded-lg border border-rack-border bg-rack-bg px-3.5 py-2.5 text-sm text-rack-text placeholder-rack-muted/60 focus:border-rack-accent focus:outline-hidden disabled:opacity-60"
              />
              <p className="mt-1.5 text-[11px] text-rack-muted">
                Used to personalize your Rack sidebar and dashboard greeting.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="submit"
                disabled={isSavingProfile}
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-lg bg-rack-accent px-4 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover disabled:cursor-not-allowed disabled:opacity-55"
              >
                {isSavingProfile ? 'Saving...' : 'Save changes'}
              </button>
              <button
                type="button"
                onClick={handleCancelEditProfile}
                disabled={isSavingProfile}
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-lg border border-rack-border bg-rack-surface px-4 text-sm font-medium text-rack-text transition-colors hover:bg-rack-bg disabled:cursor-not-allowed disabled:opacity-55"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <dl className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium text-rack-muted">Full name</dt>
              <dd className="mt-1 text-sm font-medium text-rack-text">
                {fullName ?? (
                  <span className="font-normal text-rack-muted">Not set yet</span>
                )}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-rack-muted">Email address</dt>
              <dd className="mt-1 truncate text-sm font-medium text-rack-text">
                {email ?? 'Not available'}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-rack-muted">Member since</dt>
              <dd className="mt-1 text-sm font-medium text-rack-text">
                {createdDateLabel}
              </dd>
            </div>
          </dl>
        )}
      </section>

      {/* ── 2. Account Security ───────────────────────────────────── */}
      <section
        aria-labelledby="account-security-heading"
        className="rounded-xl border border-rack-border bg-rack-surface p-6 sm:p-7"
      >
        <div className="border-b border-rack-border/70 pb-4">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-rack-muted">
            02 · SIGN-IN &amp; PROTECTION
          </p>
          <h2
            id="account-security-heading"
            className="mt-1 text-base font-semibold text-rack-text"
          >
            Account security
          </h2>
        </div>

        {/* Email & Verification Status */}
        <div className="mt-5 flex flex-col justify-between gap-3 rounded-lg border border-rack-border/80 bg-rack-bg px-4 py-3.5 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <p className="text-xs font-medium text-rack-muted">Primary sign-in email</p>
            <p className="mt-0.5 truncate text-sm font-medium text-rack-text">
              {email ?? 'No email associated'}
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
            {isVerified ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800">
                <svg
                  className="h-3.5 w-3.5 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.2}
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                </svg>
                <span>Email verified</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-600" aria-hidden="true" />
                <span>Pending verification</span>
              </span>
            )}
            {isVerified && verifiedDateLabel && (
              <span className="text-[11px] text-rack-muted">
                Confirmed on {verifiedDateLabel}
              </span>
            )}
          </div>
        </div>

        {/* Change Password Form */}
        <div className="mt-6 border-t border-rack-border/70 pt-6">
          <h3 className="text-sm font-semibold text-rack-text">Change password</h3>
          <p className="mt-1 text-xs text-rack-muted">
            Verify your current password before choosing a new password.
          </p>

          {passwordNotice && (
            <div
              role={passwordNotice.type === 'error' ? 'alert' : 'status'}
              className={[
                'mt-4 rounded-lg border px-3.5 py-2.5 text-xs',
                passwordNotice.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-700',
              ].join(' ')}
            >
              {passwordNotice.message}
            </div>
          )}

          <form onSubmit={handleChangePassword} className="mt-4 max-w-md space-y-4">
            <div>
              <label
                htmlFor="current-password"
                className="block text-xs font-medium text-rack-text"
              >
                Current password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="current-password"
                  type={showCurrentPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => {
                    setCurrentPassword(event.target.value);
                    if (passwordNotice) setPasswordNotice(null);
                  }}
                  placeholder="Enter current password"
                  disabled={isUpdatingPassword}
                  className="block w-full rounded-lg border border-rack-border bg-rack-bg py-2.5 pr-10 pl-3.5 text-sm text-rack-text placeholder-rack-muted/60 focus:border-rack-accent focus:outline-hidden disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword((prev) => !prev)}
                  aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
                  className="absolute inset-y-0 right-0 inline-flex w-10 cursor-pointer items-center justify-center text-rack-muted hover:text-rack-text"
                >
                  <EyeToggleIcon visible={showCurrentPassword} />
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="new-password"
                className="block text-xs font-medium text-rack-text"
              >
                New password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="new-password"
                  type={showNewPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={MIN_PASSWORD_LENGTH}
                  value={newPassword}
                  onChange={(event) => {
                    setNewPassword(event.target.value);
                    if (passwordNotice) setPasswordNotice(null);
                  }}
                  placeholder="At least 6 characters"
                  disabled={isUpdatingPassword}
                  className="block w-full rounded-lg border border-rack-border bg-rack-bg py-2.5 pr-10 pl-3.5 text-sm text-rack-text placeholder-rack-muted/60 focus:border-rack-accent focus:outline-hidden disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                  className="absolute inset-y-0 right-0 inline-flex w-10 cursor-pointer items-center justify-center text-rack-muted hover:text-rack-text"
                >
                  <EyeToggleIcon visible={showNewPassword} />
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="confirm-new-password"
                className="block text-xs font-medium text-rack-text"
              >
                Confirm new password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="confirm-new-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={MIN_PASSWORD_LENGTH}
                  value={confirmPassword}
                  onChange={(event) => {
                    setConfirmPassword(event.target.value);
                    if (passwordNotice) setPasswordNotice(null);
                  }}
                  placeholder="Re-enter new password"
                  disabled={isUpdatingPassword}
                  className="block w-full rounded-lg border border-rack-border bg-rack-bg py-2.5 pr-10 pl-3.5 text-sm text-rack-text placeholder-rack-muted/60 focus:border-rack-accent focus:outline-hidden disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                  }
                  className="absolute inset-y-0 right-0 inline-flex w-10 cursor-pointer items-center justify-center text-rack-muted hover:text-rack-text"
                >
                  <EyeToggleIcon visible={showConfirmPassword} />
                </button>
              </div>
            </div>

            <div className="pt-1">
              <button
                type="submit"
                disabled={isUpdatingPassword}
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-lg bg-rack-accent px-4 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isUpdatingPassword ? 'Updating password...' : 'Update password'}
              </button>
            </div>
          </form>
        </div>

        {/* Forgot / Reset Password via Email */}
        <div className="mt-6 flex flex-col justify-between gap-4 border-t border-rack-border/70 pt-6 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-rack-text">
              Forgot or reset password via email
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-rack-muted">
              Send a secure recovery link to{' '}
              <span className="font-medium text-rack-text">
                {email ?? 'your account email'}
              </span>{' '}
              to reset your password without entering the current one.
            </p>
          </div>

          <button
            type="button"
            onClick={handleSendPasswordReset}
            disabled={isSendingReset || !email}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-rack-border bg-rack-bg px-4 text-sm font-medium text-rack-text transition-colors hover:border-rack-accent/45 hover:text-rack-accent disabled:cursor-not-allowed disabled:opacity-55"
          >
            {isSendingReset ? 'Sending reset link...' : 'Send reset email'}
          </button>
        </div>

        {resetNotice && (
          <div
            role={resetNotice.type === 'error' ? 'alert' : 'status'}
            className={[
              'mt-4 rounded-lg border px-3.5 py-2.5 text-xs',
              resetNotice.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-700',
            ].join(' ')}
          >
            {resetNotice.message}
          </div>
        )}
      </section>

      {/* ── 3. Account Actions ────────────────────────────────────── */}
      <section
        aria-labelledby="account-actions-heading"
        className="rounded-xl border border-rack-border bg-rack-surface p-6 sm:p-7"
      >
        <div className="border-b border-rack-border/70 pb-4">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-rack-muted">
            03 · WORKSPACE &amp; SESSION
          </p>
          <h2
            id="account-actions-heading"
            className="mt-1 text-base font-semibold text-rack-text"
          >
            Account actions
          </h2>
        </div>

        <div className="mt-5 divide-y divide-rack-border/70">
          <div className="flex flex-col justify-between gap-4 pb-5 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-sm font-medium text-rack-text">Your wardrobe</h3>
              <p className="mt-0.5 text-xs text-rack-muted">
                Browse your pieces, organize collections, and curate outfits.
              </p>
            </div>
            <Link
              href="/wardrobe"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-rack-border bg-rack-bg px-4 text-sm font-medium text-rack-text transition-colors hover:border-rack-accent/45 hover:text-rack-accent sm:self-auto"
            >
              <span>Go to Wardrobe</span>
              <svg
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.75}
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3"
                />
              </svg>
            </Link>
          </div>

          <div className="flex flex-col justify-between gap-4 pt-5 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-sm font-medium text-rack-text">Sign out</h3>
              <p className="mt-0.5 text-xs text-rack-muted">
                End your active Rack session on this device.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSignOutError(null);
                setShowSignOutModal(true);
              }}
              className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 self-start rounded-lg border border-red-200 bg-white px-4 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 sm:self-auto"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.75}
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15m3 0 3-3m0 0-3-3m3 3H9"
                />
              </svg>
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </section>

      {/* ── Sign Out Confirmation Dialog ──────────────────────────── */}
      {showSignOutModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-rack-text/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sign-out-modal-title"
          onClick={() => {
            if (!isSigningOut) {
              setShowSignOutModal(false);
              setSignOutError(null);
            }
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-rack-border bg-rack-surface p-6 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="sign-out-modal-title"
                  className="text-lg font-semibold text-rack-text"
                >
                  Sign out of Rack?
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-rack-muted">
                  You will be returned to the sign-in screen. Your wardrobe items and
                  saved outfits will remain safely stored.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!isSigningOut) {
                    setShowSignOutModal(false);
                    setSignOutError(null);
                  }
                }}
                disabled={isSigningOut}
                aria-label="Close confirmation dialog"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-rack-muted transition-colors hover:bg-rack-bg hover:text-rack-text disabled:cursor-not-allowed disabled:opacity-50"
              >
                <svg
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.75}
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {signOutError && (
              <p
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {signOutError}
              </p>
            )}

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowSignOutModal(false);
                  setSignOutError(null);
                }}
                disabled={isSigningOut}
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-lg border border-rack-border bg-rack-surface px-4 text-sm font-medium text-rack-text transition-colors hover:bg-rack-bg disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSignOut}
                disabled={isSigningOut}
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-lg bg-rack-accent px-4 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover disabled:cursor-not-allowed disabled:opacity-55"
              >
                {isSigningOut ? 'Signing out...' : 'Sign out'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
