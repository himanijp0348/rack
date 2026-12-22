import { redirect } from 'next/navigation';
import { OutfitBuilder } from '@/components/outfits/outfit-builder';
import {
  createSignedWardrobeUrlMap,
  isMissingOutfitsSchemaError,
} from '@/lib/outfits/outfits-utils';
import { getAuthenticatedUser, getServerClient } from '@/lib/supabase/server';
import type { WardrobeItem } from '@/types/clothing';

export const dynamic = 'force-dynamic';

export default async function NewOutfitPage() {
  const supabase = await getServerClient();

  const {
    data: { user },
    error: authError,
  } = await getAuthenticatedUser();

  if (authError || !user) {
    redirect('/login');
  }

  const [wardrobeResult, schemaProbe] = await Promise.all([
    supabase
      .from('wardrobe_items')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    supabase.from('outfits').select('id').limit(1),
  ]);

  if (wardrobeResult.error) {
    return (
      <div className="w-full space-y-4">
        <h1 className="text-2xl font-semibold text-rack-text">Create a look.</h1>
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          Failed to load wardrobe items: {wardrobeResult.error.message}
        </div>
      </div>
    );
  }

  const wardrobeItems = (wardrobeResult.data ?? []) as WardrobeItem[];
  const signedUrlMap = await createSignedWardrobeUrlMap(supabase, user.id, wardrobeItems);
  const schemaMissing = isMissingOutfitsSchemaError(schemaProbe.error);

  return (
    <OutfitBuilder
      userId={user.id}
      mode="create"
      wardrobeItems={wardrobeItems}
      signedUrlMap={signedUrlMap}
      outfitsSchemaReady={!schemaMissing}
    />
  );
}
