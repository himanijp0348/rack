import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { DashboardView } from '@/components/dashboard/dashboard-view';
import {
  extractFirstName,
  selectDiscoveryItems,
} from '@/components/dashboard/dashboard-utils';
import type { WardrobeItem } from '@/types/clothing';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect('/login');
  }

  const firstName = extractFirstName(user.user_metadata);

  const { data: wardrobeItems, error: fetchError } = await supabase
    .from('wardrobe_items')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (fetchError) {
    return (
      <div className="w-full max-w-[1320px] space-y-6">
        <div className="flex items-center justify-between border-b border-rack-border/80 pb-5">
          <h1 className="text-2xl font-semibold text-rack-text">Dashboard</h1>
          <Link
            href="/wardrobe/add"
            className="rounded-lg bg-rack-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover"
          >
            + Add item
          </Link>
        </div>

        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          <p className="font-medium text-red-800">Unable to load your wardrobe overview.</p>
          <p className="mt-1 text-xs text-red-700">{fetchError.message}</p>
        </div>
      </div>
    );
  }

  const allItems = (wardrobeItems ?? []) as WardrobeItem[];
  const items = allItems.filter((item) => !item.is_archived);
  const dateKey = new Date().toISOString().slice(0, 10);

  // Request signed URLs only for unique paths displayed in Discovery and Recently Added
  const recentItems = items.slice(0, 5);
  const recentIds = new Set(recentItems.map((item) => item.id));
  const discoveryItems = selectDiscoveryItems(items, recentIds, dateKey, 4);
  const imagePaths = Array.from(
    new Set([...discoveryItems, ...recentItems].map((item) => item.image_url).filter(Boolean))
  );

  const signedUrlMap: Record<string, string> = {};
  if (imagePaths.length > 0) {
    const { data: signedUrlsData, error: signedUrlsError } = await supabase.storage
      .from('wardrobe-images')
      .createSignedUrls(imagePaths, 60 * 60);

    if (!signedUrlsError && signedUrlsData) {
      for (const entry of signedUrlsData) {
        if (entry.path && entry.signedUrl) {
          signedUrlMap[entry.path] = entry.signedUrl;
        }
      }
    }
  }

  return (
    <DashboardView
      firstName={firstName}
      dateKey={dateKey}
      items={items}
      signedUrlMap={signedUrlMap}
    />
  );
}
