-- Stage 5.1: Outfits, Outfit Items, RLS Policies, Immutability Triggers, and Transactional RPCs
--
-- Normalized Coordinate System Specification (Reusable across Stages 5.1 - 5.3):
-- - Styling stage uses a fixed 3:4 portrait aspect ratio (width : height = 3 : 4).
-- - Coordinate origin (0, 0) is the top-left corner of the 3:4 portrait stage.
-- - position_x and position_y represent the CENTER of the garment box in normalized
--   stage coordinates where [0, 1] spans the full stage width (x) and height (y).
-- - width and height represent the bounding box size as fractions of the stage
--   width and height respectively (0 < width <= 2, 0 < height <= 2).
-- - Aspect ratios are preserved inside each bounding box (object-contain), with
--   width / height calibrated against the 3:4 stage aspect ratio:
--     width / height = natural_image_aspect_ratio / 0.75.
-- - rotation is measured in clockwise degrees (-360 to 360), anchored at the
--   garment box center (position_x, position_y).
-- - layer_order is a non-negative integer controlling visual stacking (higher on top).

CREATE TABLE IF NOT EXISTS public.outfits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  occasion text,
  style_tags text[] NOT NULL DEFAULT '{}'::text[],
  is_favorite boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT outfits_name_not_empty CHECK (char_length(btrim(name)) > 0),
  CONSTRAINT outfits_occasion_not_blank CHECK (occasion IS NULL OR char_length(btrim(occasion)) > 0)
);

CREATE INDEX IF NOT EXISTS outfits_user_created_idx
ON public.outfits (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS outfits_user_favorite_created_idx
ON public.outfits (user_id, is_favorite, created_at DESC);

CREATE TABLE IF NOT EXISTS public.outfit_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  outfit_id uuid NOT NULL REFERENCES public.outfits(id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES public.wardrobe_items(id) ON DELETE CASCADE,
  position_x numeric(8, 5) NOT NULL,
  position_y numeric(8, 5) NOT NULL,
  width numeric(8, 5) NOT NULL,
  height numeric(8, 5) NOT NULL,
  rotation numeric(7, 2) NOT NULL DEFAULT 0,
  layer_order integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT outfit_items_unique_membership UNIQUE (outfit_id, item_id),
  CONSTRAINT outfit_items_positive_dimensions CHECK (width > 0 AND width <= 2 AND height > 0 AND height <= 2),
  CONSTRAINT outfit_items_valid_position CHECK (
    position_x >= -0.5 AND position_x <= 1.5 AND
    position_y >= -0.5 AND position_y <= 1.5
  ),
  CONSTRAINT outfit_items_valid_rotation CHECK (rotation >= -360 AND rotation <= 360),
  CONSTRAINT outfit_items_valid_layer_order CHECK (layer_order >= 0 AND layer_order <= 1000)
);

CREATE INDEX IF NOT EXISTS outfit_items_outfit_layer_idx
ON public.outfit_items (outfit_id, layer_order ASC);

CREATE INDEX IF NOT EXISTS outfit_items_item_id_idx
ON public.outfit_items (item_id);

-- Automatically maintain updated_at on outfits updates
CREATE OR REPLACE FUNCTION public.set_outfits_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_outfits_set_updated_at ON public.outfits;
CREATE TRIGGER trg_outfits_set_updated_at
BEFORE UPDATE ON public.outfits
FOR EACH ROW
EXECUTE FUNCTION public.set_outfits_updated_at();

-- Prevent direct outfit_items UPDATE operations from reassigning outfit_id or item_id
-- (ensures UPDATE cannot swap an active garment for an archived garment or cross outfits)
CREATE OR REPLACE FUNCTION public.prevent_outfit_item_membership_reassignment()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.outfit_id IS DISTINCT FROM OLD.outfit_id THEN
    RAISE EXCEPTION 'Cannot reassign outfit_id on an existing outfit item.';
  END IF;

  IF NEW.item_id IS DISTINCT FROM OLD.item_id THEN
    RAISE EXCEPTION 'Cannot change item_id on an existing outfit item. Remove and add a new garment instead.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_outfit_items_prevent_reassignment ON public.outfit_items;
CREATE TRIGGER trg_outfit_items_prevent_reassignment
BEFORE UPDATE ON public.outfit_items
FOR EACH ROW
EXECUTE FUNCTION public.prevent_outfit_item_membership_reassignment();

-- Row Level Security
ALTER TABLE public.outfits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outfit_items ENABLE ROW LEVEL SECURITY;

-- Policies for outfits
DROP POLICY IF EXISTS "Users can view their own outfits" ON public.outfits;
CREATE POLICY "Users can view their own outfits"
ON public.outfits
FOR SELECT
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create their own outfits" ON public.outfits;
CREATE POLICY "Users can create their own outfits"
ON public.outfits
FOR INSERT
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own outfits" ON public.outfits;
CREATE POLICY "Users can update their own outfits"
ON public.outfits
FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own outfits" ON public.outfits;
CREATE POLICY "Users can delete their own outfits"
ON public.outfits
FOR DELETE
USING (auth.uid() = user_id);

-- Policies for outfit_items (verify ownership of both outfit and wardrobe item;
-- block newly inserting archived garments while preserving updates/reads on existing memberships)
DROP POLICY IF EXISTS "Users can view items in their own outfits" ON public.outfit_items;
CREATE POLICY "Users can view items in their own outfits"
ON public.outfit_items
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.outfits o
    WHERE o.id = outfit_id AND o.user_id = auth.uid()
  )
  AND EXISTS (
    SELECT 1 FROM public.wardrobe_items w
    WHERE w.id = item_id AND w.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Users can add active wardrobe items to their own outfits" ON public.outfit_items;
CREATE POLICY "Users can add active wardrobe items to their own outfits"
ON public.outfit_items
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.outfits o
    WHERE o.id = outfit_id AND o.user_id = auth.uid()
  )
  AND EXISTS (
    SELECT 1 FROM public.wardrobe_items w
    WHERE w.id = item_id AND w.user_id = auth.uid() AND w.is_archived = false
  )
);

DROP POLICY IF EXISTS "Users can update items in their own outfits" ON public.outfit_items;
CREATE POLICY "Users can update items in their own outfits"
ON public.outfit_items
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.outfits o
    WHERE o.id = outfit_id AND o.user_id = auth.uid()
  )
  AND EXISTS (
    SELECT 1 FROM public.wardrobe_items w
    WHERE w.id = item_id AND w.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.outfits o
    WHERE o.id = outfit_id AND o.user_id = auth.uid()
  )
  AND EXISTS (
    SELECT 1 FROM public.wardrobe_items w
    WHERE w.id = item_id AND w.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Users can remove items from their own outfits" ON public.outfit_items;
CREATE POLICY "Users can remove items from their own outfits"
ON public.outfit_items
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.outfits o
    WHERE o.id = outfit_id AND o.user_id = auth.uid()
  )
  AND EXISTS (
    SELECT 1 FROM public.wardrobe_items w
    WHERE w.id = item_id AND w.user_id = auth.uid()
  )
);

-- Transactional RPC: Create an outfit and its active garments atomically
CREATE OR REPLACE FUNCTION public.create_outfit_with_items(
  p_name text,
  p_occasion text DEFAULT NULL,
  p_style_tags text[] DEFAULT '{}'::text[],
  p_items jsonb DEFAULT '[]'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_outfit_id uuid;
  v_clean_name text := btrim(COALESCE(p_name, ''));
  v_clean_occasion text := NULLIF(btrim(COALESCE(p_occasion, '')), '');
  v_clean_tags text[];
  v_input_count integer;
  v_inserted_count integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF char_length(v_clean_name) = 0 THEN
    RAISE EXCEPTION 'Outfit name is required.';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Select at least one clothing item to create an outfit.';
  END IF;

  SELECT COALESCE(array_agg(DISTINCT t), '{}'::text[])
  INTO v_clean_tags
  FROM unnest(COALESCE(p_style_tags, '{}'::text[])) AS t
  WHERE char_length(btrim(t)) > 0;

  v_input_count := jsonb_array_length(p_items);

  INSERT INTO public.outfits (user_id, name, occasion, style_tags)
  VALUES (v_user_id, v_clean_name, v_clean_occasion, v_clean_tags)
  RETURNING id INTO v_outfit_id;

  WITH parsed_items AS (
    SELECT *
    FROM jsonb_to_recordset(p_items) AS x(
      item_id uuid,
      position_x numeric,
      position_y numeric,
      width numeric,
      height numeric,
      rotation numeric,
      layer_order integer
    )
  ),
  inserted AS (
    INSERT INTO public.outfit_items (
      outfit_id,
      item_id,
      position_x,
      position_y,
      width,
      height,
      rotation,
      layer_order
    )
    SELECT
      v_outfit_id,
      p.item_id,
      p.position_x,
      p.position_y,
      p.width,
      p.height,
      COALESCE(p.rotation, 0),
      COALESCE(p.layer_order, 1)
    FROM parsed_items p
    JOIN public.wardrobe_items w
      ON w.id = p.item_id
     AND w.user_id = v_user_id
     AND w.is_archived = false
    RETURNING id
  )
  SELECT count(*) INTO v_inserted_count FROM inserted;

  IF v_inserted_count <> v_input_count THEN
    RAISE EXCEPTION 'One or more selected wardrobe items are invalid, duplicated, or archived.';
  END IF;

  RETURN v_outfit_id;
END;
$$;

-- Transactional RPC: Update outfit metadata and sync garments atomically
-- Separates DELETE, UPDATE, and INSERT so existing archived memberships are updated
-- cleanly without triggering INSERT RLS archived-item checks.
CREATE OR REPLACE FUNCTION public.update_outfit_with_items(
  p_outfit_id uuid,
  p_name text,
  p_occasion text DEFAULT NULL,
  p_style_tags text[] DEFAULT '{}'::text[],
  p_items jsonb DEFAULT '[]'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_clean_name text := btrim(COALESCE(p_name, ''));
  v_clean_occasion text := NULLIF(btrim(COALESCE(p_occasion, '')), '');
  v_clean_tags text[];
  v_existing_item_ids uuid[];
  v_input_count integer;
  v_valid_count integer;
  v_final_count integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF char_length(v_clean_name) = 0 THEN
    RAISE EXCEPTION 'Outfit name is required.';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'An outfit must contain at least one clothing item.';
  END IF;

  PERFORM 1
  FROM public.outfits
  WHERE id = p_outfit_id AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Outfit not found or access denied.';
  END IF;

  SELECT COALESCE(array_agg(item_id), '{}'::uuid[])
  INTO v_existing_item_ids
  FROM public.outfit_items
  WHERE outfit_id = p_outfit_id;

  SELECT COALESCE(array_agg(DISTINCT t), '{}'::text[])
  INTO v_clean_tags
  FROM unnest(COALESCE(p_style_tags, '{}'::text[])) AS t
  WHERE char_length(btrim(t)) > 0;

  v_input_count := jsonb_array_length(p_items);

  SELECT count(DISTINCT p.item_id)
  INTO v_valid_count
  FROM jsonb_to_recordset(p_items) AS p(item_id uuid)
  JOIN public.wardrobe_items w
    ON w.id = p.item_id
   AND w.user_id = v_user_id
   AND (w.is_archived = false OR p.item_id = ANY(v_existing_item_ids));

  IF v_valid_count <> v_input_count THEN
    RAISE EXCEPTION 'One or more wardrobe items are invalid, duplicated, or cannot be newly added while archived.';
  END IF;

  UPDATE public.outfits
  SET
    name = v_clean_name,
    occasion = v_clean_occasion,
    style_tags = v_clean_tags,
    updated_at = now()
  WHERE id = p_outfit_id AND user_id = v_user_id;

  -- 1. Delete removed memberships
  DELETE FROM public.outfit_items oi
  WHERE oi.outfit_id = p_outfit_id
    AND NOT EXISTS (
      SELECT 1
      FROM jsonb_to_recordset(p_items) AS p(item_id uuid)
      WHERE p.item_id = oi.item_id
    );

  -- 2. Update existing memberships (preserves existing archived items via UPDATE RLS)
  UPDATE public.outfit_items oi
  SET
    position_x = p.position_x,
    position_y = p.position_y,
    width = p.width,
    height = p.height,
    rotation = COALESCE(p.rotation, 0),
    layer_order = COALESCE(p.layer_order, 1)
  FROM jsonb_to_recordset(p_items) AS p(
    item_id uuid,
    position_x numeric,
    position_y numeric,
    width numeric,
    height numeric,
    rotation numeric,
    layer_order integer
  )
  WHERE oi.outfit_id = p_outfit_id
    AND oi.item_id = p.item_id;

  -- 3. Insert only genuinely new, active memberships (validated by INSERT RLS)
  INSERT INTO public.outfit_items (
    outfit_id,
    item_id,
    position_x,
    position_y,
    width,
    height,
    rotation,
    layer_order
  )
  SELECT
    p_outfit_id,
    p.item_id,
    p.position_x,
    p.position_y,
    p.width,
    p.height,
    COALESCE(p.rotation, 0),
    COALESCE(p.layer_order, 1)
  FROM jsonb_to_recordset(p_items) AS p(
    item_id uuid,
    position_x numeric,
    position_y numeric,
    width numeric,
    height numeric,
    rotation numeric,
    layer_order integer
  )
  JOIN public.wardrobe_items w
    ON w.id = p.item_id
   AND w.user_id = v_user_id
   AND w.is_archived = false
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.outfit_items oi
    WHERE oi.outfit_id = p_outfit_id
      AND oi.item_id = p.item_id
  );

  SELECT count(*)
  INTO v_final_count
  FROM public.outfit_items
  WHERE outfit_id = p_outfit_id;

  IF v_final_count <> v_input_count THEN
    RAISE EXCEPTION 'Failed to save all outfit garments consistently.';
  END IF;

  RETURN p_outfit_id;
END;
$$;

-- Transactional RPC: Duplicate an outfit and all garment transformations
-- Rejects duplication if the source outfit contains archived items instead of creating a partial copy.
CREATE OR REPLACE FUNCTION public.duplicate_outfit(
  p_source_outfit_id uuid,
  p_new_name text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_source public.outfits%ROWTYPE;
  v_new_outfit_id uuid;
  v_target_name text;
  v_source_count integer;
  v_archived_count integer;
  v_copied_count integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT *
  INTO v_source
  FROM public.outfits
  WHERE id = p_source_outfit_id AND user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Outfit not found or access denied.';
  END IF;

  SELECT
    count(*),
    count(*) FILTER (WHERE w.is_archived = true)
  INTO v_source_count, v_archived_count
  FROM public.outfit_items oi
  JOIN public.wardrobe_items w
    ON w.id = oi.item_id
   AND w.user_id = v_user_id
  WHERE oi.outfit_id = p_source_outfit_id;

  IF v_source_count = 0 THEN
    RAISE EXCEPTION 'This outfit has no clothing items left to duplicate.';
  END IF;

  IF v_archived_count > 0 THEN
    RAISE EXCEPTION 'This outfit contains archived clothing items and cannot be duplicated until those items are restored or removed.';
  END IF;

  v_target_name := COALESCE(
    NULLIF(btrim(COALESCE(p_new_name, '')), ''),
    v_source.name || ' — Copy'
  );

  INSERT INTO public.outfits (user_id, name, occasion, style_tags, is_favorite)
  VALUES (v_user_id, v_target_name, v_source.occasion, v_source.style_tags, false)
  RETURNING id INTO v_new_outfit_id;

  WITH inserted AS (
    INSERT INTO public.outfit_items (
      outfit_id,
      item_id,
      position_x,
      position_y,
      width,
      height,
      rotation,
      layer_order
    )
    SELECT
      v_new_outfit_id,
      oi.item_id,
      oi.position_x,
      oi.position_y,
      oi.width,
      oi.height,
      oi.rotation,
      oi.layer_order
    FROM public.outfit_items oi
    JOIN public.wardrobe_items w
      ON w.id = oi.item_id
     AND w.user_id = v_user_id
     AND w.is_archived = false
    WHERE oi.outfit_id = p_source_outfit_id
    RETURNING id
  )
  SELECT count(*) INTO v_copied_count FROM inserted;

  IF v_copied_count <> v_source_count THEN
    RAISE EXCEPTION 'Unable to duplicate all garments in this outfit cleanly.';
  END IF;

  RETURN v_new_outfit_id;
END;
$$;

-- Tighten function execution privileges: revoke from PUBLIC and anon, allow authenticated only
REVOKE ALL ON FUNCTION public.create_outfit_with_items(text, text, text[], jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_outfit_with_items(uuid, text, text, text[], jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.duplicate_outfit(uuid, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_outfit_with_items(text, text, text[], jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_outfit_with_items(uuid, text, text, text[], jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.duplicate_outfit(uuid, text) TO authenticated;
