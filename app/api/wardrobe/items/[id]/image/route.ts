import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isSafeUserStoragePath } from '@/lib/supabase/storage-path';

export async function PATCH(
  request: Request,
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

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid request body.' },
        { status: 400 }
      );
    }

    const newStoragePath =
      typeof body === 'object' && body !== null && 'newStoragePath' in body
        ? String((body as { newStoragePath?: unknown }).newStoragePath ?? '').trim()
        : '';

    if (!isSafeUserStoragePath(newStoragePath, user.id)) {
      return NextResponse.json(
        { success: false, error: 'Invalid or unauthorized storage path.' },
        { status: 403 }
      );
    }

    // 1. Verify item ownership and obtain authoritative previous image path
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

    const oldImageUrl =
      typeof existingItem.image_url === 'string' ? existingItem.image_url.trim() : '';

    if (newStoragePath === oldImageUrl) {
      return NextResponse.json(
        { success: false, error: 'New storage path must be distinct from the current image path.' },
        { status: 400 }
      );
    }

    // 2. Update only image_url & updated_at on the existing row
    const updatedAt = new Date().toISOString();
    const { error: updateError } = await supabase
      .from('wardrobe_items')
      .update({
        image_url: newStoragePath,
        updated_at: updatedAt,
      })
      .eq('id', itemId)
      .eq('user_id', user.id);

    if (updateError) {
      // Roll back the newly uploaded object so we do not leave orphan storage files
      await supabase.storage.from('wardrobe-images').remove([newStoragePath]);
      return NextResponse.json(
        { success: false, error: `Database update failed: ${updateError.message}` },
        { status: 500 }
      );
    }

    // 3. Safely clean up old image only if not referenced by any other wardrobe item
    let cleanupWarning: string | undefined;
    if (oldImageUrl && isSafeUserStoragePath(oldImageUrl, user.id)) {
      const { count, error: refError } = await supabase
        .from('wardrobe_items')
        .select('id', { count: 'exact', head: true })
        .eq('image_url', oldImageUrl)
        .neq('id', itemId);

      if (refError) {
        cleanupWarning =
          'Image replaced, but old image reference check failed so the previous file was kept.';
      } else if ((count ?? 0) === 0) {
        const { error: removeError } = await supabase.storage
          .from('wardrobe-images')
          .remove([oldImageUrl]);

        if (removeError) {
          cleanupWarning =
            'Image replaced, but the previous image file could not be removed from storage.';
        }
      }
    }

    // 4. Generate a fresh signed URL for immediate display
    const { data: signedData } = await supabase.storage
      .from('wardrobe-images')
      .createSignedUrl(newStoragePath, 60 * 60);

    revalidatePath('/wardrobe');
    revalidatePath('/dashboard');

    return NextResponse.json({
      success: true,
      id: itemId,
      image_url: newStoragePath,
      signedUrl: signedData?.signedUrl ?? '',
      updated_at: updatedAt,
      ...(cleanupWarning ? { cleanupWarning } : {}),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to replace clothing image.',
      },
      { status: 500 }
    );
  }
}
