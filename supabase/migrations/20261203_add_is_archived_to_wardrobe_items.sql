-- Stage 2: Add archive flag to wardrobe_items without modifying existing records or RLS policies
ALTER TABLE public.wardrobe_items
ADD COLUMN IF NOT EXISTS is_archived boolean NOT NULL DEFAULT false;

-- Helpful partial/composite index for user active/archived queries
CREATE INDEX IF NOT EXISTS wardrobe_items_user_archived_created_idx
ON public.wardrobe_items (user_id, is_archived, created_at DESC);
