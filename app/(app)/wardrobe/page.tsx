import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { WardrobeCatalog } from '@/components/wardrobe/wardrobe-catalog';
import type { CollectionItem, WardrobeCollection, WardrobeItem } from '@/types/clothing';

export const dynamic = 'force-dynamic';

function isMissingRelationError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('does not exist')) ||
    Boolean(error.message?.includes('schema cache'))
  );
}

export default async function WardrobePage() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect('/login');
  }

  const [itemsResult, collectionsResult, membershipsResult] = await Promise.all([
    supabase
      .from('wardrobe_items')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('collections')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('collection_items')
      .select('collection_id, item_id, added_at')
      .order('added_at', { ascending: false }),
  ]);

  if (itemsResult.error) {
    return (
      <div className="w-full space-y-6">
        <div className="flex items-center justify-between border-b border-rack-border/80 pb-5">
          <h1 className="text-2xl font-semibold text-rack-text">Your wardrobe.</h1>
          <Link
            href="/wardrobe/add"
            className="inline-flex h-11 items-center rounded-lg bg-rack-accent px-5 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover"
          >
            + Add item
          </Link>
        </div>

        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-red-700">
          <p className="font-medium">Failed to load wardrobe items.</p>
          <p className="mt-1 text-sm text-red-600">{itemsResult.error.message}</p>
        </div>
      </div>
    );
  }

  const items = (itemsResult.data ?? []) as WardrobeItem[];

  const collectionsMissing =
    isMissingRelationError(collectionsResult.error) ||
    isMissingRelationError(membershipsResult.error);

  const collections = collectionsMissing
    ? []
    : ((collectionsResult.data ?? []) as WardrobeCollection[]);
  const collectionItems = collectionsMissing
    ? []
    : ((membershipsResult.data ?? []) as CollectionItem[]);

  // Generate signed URLs once on load for private bucket images
  const imagePaths = Array.from(new Set(items.map((item) => item.image_url).filter(Boolean)));
  const signedUrlMap: Record<string, string> = {};

  if (imagePaths.length > 0) {
    const { data: signedUrlsData, error: signedUrlsError } = await supabase.storage
      .from('wardrobe-images')
      .createSignedUrls(imagePaths, 60 * 60);

    if (!signedUrlsError && signedUrlsData) {
      for (const result of signedUrlsData) {
        if (result.signedUrl && result.path) {
          signedUrlMap[result.path] = result.signedUrl;
        }
      }
    }
  }

  return (
    <WardrobeCatalog
      userId={user.id}
      initialItems={items}
      initialCollections={collections}
      initialCollectionItems={collectionItems}
      collectionsSchemaReady={!collectionsMissing}
      signedUrlMap={signedUrlMap}
    />
  );
}
