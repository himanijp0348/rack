import Link from 'next/link';
import { redirect } from 'next/navigation';
import { OutfitsGallery } from '@/components/outfits/outfits-gallery';
import {
  createSignedWardrobeUrlMap,
  hydrateOutfitsWithItems,
  isMissingOutfitsSchemaError,
} from '@/lib/outfits/outfits-utils';
import { getAuthenticatedUser, getServerClient } from '@/lib/supabase/server';
import type { OutfitRecord, WardrobeItem } from '@/types/clothing';

export const dynamic = 'force-dynamic';

export default async function OutfitsPage() {
  const supabase = await getServerClient();

  const {
    data: { user },
    error: authError,
  } = await getAuthenticatedUser();

  if (authError || !user) {
    redirect('/login');
  }

  const [outfitsResult, outfitItemsResult, wardrobeResult] = await Promise.all([
    supabase
      .from('outfits')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('outfit_items')
      .select('*')
      .order('layer_order', { ascending: true }),
    supabase
      .from('wardrobe_items')
      .select('*')
      .eq('user_id', user.id),
  ]);

  if (wardrobeResult.error) {
    return (
      <div className="w-full space-y-6">
        <div className="flex items-center justify-between border-b border-rack-border/80 pb-4">
          <h1 className="text-2xl font-semibold text-rack-text">Your outfits.</h1>
          <Link
            href="/outfits/new"
            className="inline-flex h-11 items-center rounded-lg bg-rack-accent px-5 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover"
          >
            + Create outfit
          </Link>
        </div>

        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-red-700">
          <p className="font-medium">Failed to load outfits.</p>
          <p className="mt-1 text-sm text-red-600">{wardrobeResult.error.message}</p>
        </div>
      </div>
    );
  }

  const schemaMissing =
    isMissingOutfitsSchemaError(outfitsResult.error) ||
    isMissingOutfitsSchemaError(outfitItemsResult.error);

  if (!schemaMissing && (outfitsResult.error || outfitItemsResult.error)) {
    const errMsg =
      outfitsResult.error?.message ||
      outfitItemsResult.error?.message ||
      'Unable to load outfits.';
    return (
      <div className="w-full space-y-6">
        <div className="flex items-center justify-between border-b border-rack-border/80 pb-4">
          <h1 className="text-2xl font-semibold text-rack-text">Your outfits.</h1>
          <Link
            href="/outfits/new"
            className="inline-flex h-11 items-center rounded-lg bg-rack-accent px-5 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover"
          >
            + Create outfit
          </Link>
        </div>

        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-red-700">
          <p className="font-medium">Failed to load outfits.</p>
          <p className="mt-1 text-sm text-red-600">{errMsg}</p>
        </div>
      </div>
    );
  }

  const wardrobeItems = (wardrobeResult.data ?? []) as WardrobeItem[];
  const rawOutfits = schemaMissing ? [] : ((outfitsResult.data ?? []) as OutfitRecord[]);
  const rawOutfitItems = schemaMissing ? [] : (outfitItemsResult.data ?? []);

  const outfits = hydrateOutfitsWithItems(rawOutfits, rawOutfitItems, wardrobeItems);
  const referencedItemIds = new Set(rawOutfitItems.map((entry) => entry.item_id));
  const referencedWardrobeItems = wardrobeItems.filter((item) =>
    referencedItemIds.has(item.id)
  );
  const signedUrlMap = await createSignedWardrobeUrlMap(
    supabase,
    user.id,
    referencedWardrobeItems
  );

  return (
    <OutfitsGallery
      userId={user.id}
      initialOutfits={outfits}
      signedUrlMap={signedUrlMap}
      outfitsSchemaReady={!schemaMissing}
    />
  );
}
