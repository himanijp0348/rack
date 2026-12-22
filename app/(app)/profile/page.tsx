import { redirect } from 'next/navigation';
import { ProfileView, type ProfileUserSnapshot } from '@/components/profile/profile-view';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

function extractSafeAvatarUrl(metadata: unknown): string | null {
  if (typeof metadata !== 'object' || metadata === null) return null;
  const record = metadata as Record<string, unknown>;
  const rawUrl =
    typeof record.avatar_url === 'string'
      ? record.avatar_url
      : typeof record.picture === 'string'
        ? record.picture
        : null;

  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }

  return null;
}

function extractFullName(metadata: unknown): string | null {
  if (typeof metadata !== 'object' || metadata === null) return null;
  const raw = (metadata as Record<string, unknown>).full_name;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export default async function ProfilePage() {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect('/login');
  }

  const snapshot: ProfileUserSnapshot = {
    fullName: extractFullName(user.user_metadata),
    avatarUrl: extractSafeAvatarUrl(user.user_metadata),
    email: user.email ?? null,
    emailConfirmedAt: user.email_confirmed_at ?? user.confirmed_at ?? null,
    createdAt: user.created_at,
  };

  return <ProfileView initialUser={snapshot} />;
}
