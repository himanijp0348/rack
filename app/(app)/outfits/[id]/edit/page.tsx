import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { OutfitBuilder } from '@/components/outfits/outfit-builder';
import {
  createSignedWardrobeUrlMap,
  hydrateOutfitsWithItems,
  isMissingOutfitsSchemaError,
} from '@/lib/outfits/outfits-utils';
import { getAuthenticatedUser, getServerClient } from '@/lib/supabase/server';
import type { OutfitRecord, WardrobeItem } from '@/types/clothing';

export const dynamic = 'force-dynamic';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface EditOutfitPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditOutfitPage({ params }: EditOutfitPageProps) {
  const { id } = await params;

  if (!UUID_REGEX.test(id)) {
    notFound();
  }
  const supabase = await getServerClient();

  const {
    data: { user },
    error: authError,
  } = await getAuthenticatedUser();

  if (authError || !user) {
    redirect('/login');
  }

  const [outfitResult, outfitItemsResult, wardrobeResult] = await Promise.all([
    supabase
      .from('outfits')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase
      .from('outfit_items')
      .select('*')
      .eq('outfit_id', id)
      .order('layer_order', { ascending: true }),
    supabase
      .from('wardrobe_items')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
  ]);

  const schemaMissing =
    isMissingOutfitsSchemaError(outfitResult.error) ||
    isMissingOutfitsSchemaError(outfitItemsResult.error);

  if (schemaMissing) {
    return (
      <div className="w-full space-y-4">
        <Link
          href="/outfits"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-rack-muted hover:text-rack-accent"
        >
          ← Back to outfits
        </Link>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
          Outfits database tables have not been created yet. Run{' '}
          <code className="rounded bg-amber-100 px-1 py-0.5">
            supabase/migrations/20261206_add_outfits_tables.sql
          </code>{' '}
          first.
        </div>
      </div>
    );
  }

  if (outfitResult.error || outfitItemsResult.error || wardrobeResult.error) {
    const errMsg =
      outfitResult.error?.message ||
      outfitItemsResult.error?.message ||
      wardrobeResult.error?.message ||
      'Unable to load outfit.';
    return (
      <div className="w-full space-y-4">
        <Link
          href="/outfits"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-rack-muted hover:text-rack-accent"
        >
          ← Back to outfits
        </Link>
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          {errMsg}
        </div>
      </div>
    );
  }

  if (!outfitResult.data) {
    notFound();
  }

  const wardrobeItems = (wardrobeResult.data ?? []) as WardrobeItem[];
  const [hydratedOutfit] = hydrateOutfitsWithItems(
    [outfitResult.data as OutfitRecord],
    outfitItemsResult.data ?? [],
    wardrobeItems
  );

  const signedUrlMap = await createSignedWardrobeUrlMap(supabase, user.id, wardrobeItems);

  return (
    <OutfitBuilder
      userId={user.id}
      mode="edit"
      initialOutfit={hydratedOutfit}
      wardrobeItems={wardrobeItems}
      signedUrlMap={signedUrlMap}
      outfitsSchemaReady
    />
  );
}
