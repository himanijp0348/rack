import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isSafeUserStoragePath } from '@/lib/supabase/storage-path';

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const itemId = (id ?? '').trim();

    if (!itemId) {
      return NextResponse.json(
        { success: false, error: 'Item ID is required.' },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: 'Authentication required.' },
        { status: 401 }
      );
    }

    // 1. Fetch record owned by user to verify ownership and obtain authoritative storage path
    const { data: existingItem, error: lookupError } = await supabase
      .from('wardrobe_items')
      .select('id, user_id, image_url')
      .eq('id', itemId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (lookupError) {
      return NextResponse.json(
        { success: false, error: `Failed to verify wardrobe item: ${lookupError.message}` },
        { status: 500 }
      );
    }

    if (!existingItem) {
      return NextResponse.json(
        { success: false, error: 'Clothing item not found or access denied.' },
        { status: 404 }
      );
    }

    // 2. Delete the database record first (so partial storage failures never leave orphan broken cards)
    const { error: deleteError } = await supabase
      .from('wardrobe_items')
      .delete()
      .eq('id', itemId)
      .eq('user_id', user.id);

    if (deleteError) {
      return NextResponse.json(
        { success: false, error: `Failed to delete clothing item: ${deleteError.message}` },
        { status: 500 }
      );
    }

    // 3. Delete the private Supabase Storage image only using server-verified user-scoped path
    let storageWarning: string | undefined;
    const storagePath =
      typeof existingItem.image_url === 'string' ? existingItem.image_url.trim() : '';

    if (storagePath && isSafeUserStoragePath(storagePath, user.id)) {
      const { error: storageError } = await supabase.storage
        .from('wardrobe-images')
        .remove([storagePath]);

      if (storageError) {
        storageWarning =
          'Item was removed from your wardrobe, but its stored image could not be cleaned up.';
      }
    }

    revalidatePath('/wardrobe');
    revalidatePath('/dashboard');

    return NextResponse.json({
      success: true,
      id: itemId,
      storageRemoved: !storageWarning,
      ...(storageWarning ? { warning: storageWarning } : {}),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to delete clothing item.',
      },
      { status: 500 }
    );
  }
}
