-- Stage 3: Custom Clothing Collections & Membership Tables
-- Preserves all existing tables, records, and RLS policies.

CREATE TABLE IF NOT EXISTS public.collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT collections_name_not_empty CHECK (char_length(btrim(name)) > 0)
);

-- Enforce unique collection names (case-insensitive, trimmed) per user
CREATE UNIQUE INDEX IF NOT EXISTS collections_user_lower_name_uidx
ON public.collections (user_id, lower(btrim(name)));

CREATE INDEX IF NOT EXISTS collections_user_created_idx
ON public.collections (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.collection_items (
  collection_id uuid NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES public.wardrobe_items(id) ON DELETE CASCADE,
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (collection_id, item_id)
);

CREATE INDEX IF NOT EXISTS collection_items_item_id_idx
ON public.collection_items (item_id);

-- Row Level Security
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_items ENABLE ROW LEVEL SECURITY;

-- Policies for collections
CREATE POLICY "Users can view their own collections"
ON public.collections
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own collections"
ON public.collections
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own collections"
ON public.collections
FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own collections"
ON public.collections
FOR DELETE
USING (auth.uid() = user_id);

-- Policies for collection_items (require ownership of both collection and wardrobe_item)
CREATE POLICY "Users can view memberships for their own collections and items"
ON public.collection_items
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.collections c
    WHERE c.id = collection_id AND c.user_id = auth.uid()
  )
  AND EXISTS (
    SELECT 1 FROM public.wardrobe_items w
    WHERE w.id = item_id AND w.user_id = auth.uid()
  )
);

CREATE POLICY "Users can add their own wardrobe items to their own collections"
ON public.collection_items
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.collections c
    WHERE c.id = collection_id AND c.user_id = auth.uid()
  )
  AND EXISTS (
    SELECT 1 FROM public.wardrobe_items w
    WHERE w.id = item_id AND w.user_id = auth.uid()
  )
);

CREATE POLICY "Users can remove memberships from their own collections"
ON public.collection_items
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.collections c
    WHERE c.id = collection_id AND c.user_id = auth.uid()
  )
  AND EXISTS (
    SELECT 1 FROM public.wardrobe_items w
    WHERE w.id = item_id AND w.user_id = auth.uid()
  )
);
