'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import type { User } from '@supabase/supabase-js';

export default function ProfilePage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);

  const router = useRouter();

  useEffect(() => {
    async function loadUser() {
      try {
        const supabase = createClient();
        const { data } = await supabase.auth.getUser();
        setUser(data.user ?? null);
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    }
    loadUser();
  }, []);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push('/login');
      router.refresh();
    } catch (err) {
      console.error('Sign out error:', err);
      setSigningOut(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      {/* ── Page Header ─────────────────────────────────────── */}
      <h1 className="text-2xl font-semibold tracking-tight text-rack-text">Profile</h1>

      {loading ? (
        <div className="rounded-xl border border-rack-border bg-rack-surface p-6 text-sm text-rack-muted">
          Loading account details...
        </div>
      ) : user ? (
        /* ── Authenticated User Info ─────────────────────────── */
        <div className="rounded-xl border border-rack-border bg-rack-surface p-6 space-y-6 shadow-xs">
          <div className="space-y-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-rack-muted">
                User ID
              </p>
              <p className="mt-1 font-mono text-xs text-rack-text break-all bg-rack-bg p-2 rounded border border-rack-border/60">
                {user.id}
              </p>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-rack-muted">
                Email Address
              </p>
              <p className="mt-1 text-sm font-medium text-rack-text">{user.email}</p>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-rack-muted">
                Created At
              </p>
              <p className="mt-1 text-xs text-rack-muted">
                {new Date(user.created_at).toLocaleDateString(undefined, {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </p>
            </div>
          </div>

          {/* Action Footer */}
          <div className="border-t border-rack-border/60 pt-5 flex items-center justify-between">
            <Link
              href="/wardrobe/add"
              className="rounded-lg bg-rack-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover"
            >
              Add Item to Wardrobe
            </Link>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
            >
              {signingOut ? 'Signing out...' : 'Sign Out'}
            </button>
          </div>
        </div>
      ) : (
        /* ── Unauthenticated State ───────────────────────────── */
        <div className="rounded-xl border border-rack-border bg-rack-surface p-8 text-center space-y-4 shadow-xs">
          <p className="text-sm font-medium text-rack-text">You are not signed in.</p>
          <p className="text-xs text-rack-muted">
            Sign in to upload clothing items and manage your digital wardrobe.
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <Link
              href="/login"
              className="rounded-lg bg-rack-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover"
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="rounded-lg border border-rack-border bg-rack-surface px-4 py-2 text-sm font-medium text-rack-text transition-colors hover:bg-rack-bg"
            >
              Create Account
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
