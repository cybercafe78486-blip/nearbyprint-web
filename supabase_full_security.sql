-- ============================================================================
-- NearbyPrint Complete Security & Row Level Security (RLS) Policy Script
-- Run this in Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)
-- ============================================================================

-- 1. Ensure required columns exist
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS device_id text;
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS last_active_at timestamptz;

ALTER TABLE public.print_jobs ADD COLUMN IF NOT EXISTS client_session_id text;

CREATE TABLE IF NOT EXISTS public.supporters (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  shop_or_city text,
  created_at timestamptz DEFAULT now() NOT NULL
);

-- ============================================================================
-- 2. SHOPS TABLE RLS
-- ============================================================================
ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read shops" ON public.shops;
DROP POLICY IF EXISTS "Shopkeeper insert own shop" ON public.shops;
DROP POLICY IF EXISTS "Shopkeeper update own shop" ON public.shops;
DROP POLICY IF EXISTS "Admin delete shops" ON public.shops;

-- Public & Customers can read shop metadata (shop_name, last_active_at) for /upload?shop=...
CREATE POLICY "Public read shops"
  ON public.shops
  FOR SELECT
  USING (true);

-- Authenticated shopkeeper can create their own shop linked to their auth.uid()
CREATE POLICY "Shopkeeper insert own shop"
  ON public.shops
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    OR lower(auth.jwt() ->> 'email') = 'menootankumar@gmail.com'
  );

-- Shopkeeper can update ONLY their own shop (heartbeat, shop_name); Admin can update any
CREATE POLICY "Shopkeeper update own shop"
  ON public.shops
  FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = user_id
    OR lower(auth.jwt() ->> 'email') = 'menootankumar@gmail.com'
  )
  WITH CHECK (
    auth.uid() = user_id
    OR lower(auth.jwt() ->> 'email') = 'menootankumar@gmail.com'
  );

-- Only Super Admin can delete shops
CREATE POLICY "Admin delete shops"
  ON public.shops
  FOR DELETE
  TO authenticated
  USING (lower(auth.jwt() ->> 'email') = 'menootankumar@gmail.com');

-- ============================================================================
-- 3. PRINT_JOBS TABLE RLS
-- ============================================================================
ALTER TABLE public.print_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anonymous customer insert pending job" ON public.print_jobs;
DROP POLICY IF EXISTS "Shopkeeper select own jobs" ON public.print_jobs;
DROP POLICY IF EXISTS "Shopkeeper update own jobs" ON public.print_jobs;
DROP POLICY IF EXISTS "Shopkeeper delete own jobs" ON public.print_jobs;

-- Customers (anon & authenticated) can ONLY insert new pending print jobs
-- They CANNOT SELECT, UPDATE, or DELETE any print_jobs rows!
CREATE POLICY "Anonymous customer insert pending job"
  ON public.print_jobs
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (status = 'pending');

-- Shopkeepers can view ONLY jobs belonging to their own shop_unique_id; Admin can view all
CREATE POLICY "Shopkeeper select own jobs"
  ON public.print_jobs
  FOR SELECT
  TO authenticated
  USING (
    lower(auth.jwt() ->> 'email') = 'menootankumar@gmail.com'
    OR shop_unique_id IN (
      SELECT s.shop_unique_id FROM public.shops s WHERE s.user_id = auth.uid()
    )
  );

-- Shopkeepers can update ONLY their own shop's jobs (e.g. 'printed', 'rejected')
CREATE POLICY "Shopkeeper update own jobs"
  ON public.print_jobs
  FOR UPDATE
  TO authenticated
  USING (
    lower(auth.jwt() ->> 'email') = 'menootankumar@gmail.com'
    OR shop_unique_id IN (
      SELECT s.shop_unique_id FROM public.shops s WHERE s.user_id = auth.uid()
    )
  )
  WITH CHECK (
    lower(auth.jwt() ->> 'email') = 'menootankumar@gmail.com'
    OR shop_unique_id IN (
      SELECT s.shop_unique_id FROM public.shops s WHERE s.user_id = auth.uid()
    )
  );

-- Shopkeepers can delete ONLY their own shop's jobs; Admin can delete any
CREATE POLICY "Shopkeeper delete own jobs"
  ON public.print_jobs
  FOR DELETE
  TO authenticated
  USING (
    lower(auth.jwt() ->> 'email') = 'menootankumar@gmail.com'
    OR shop_unique_id IN (
      SELECT s.shop_unique_id FROM public.shops s WHERE s.user_id = auth.uid()
    )
  );

-- Safe Rate-Limit RPC: returns ONLY the integer count for a customer's session
-- without exposing any print_jobs rows or file URLs to anonymous users!
CREATE OR REPLACE FUNCTION public.count_pending_jobs_for_session(
  p_shop_id text,
  p_session_id text
)
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::integer
  FROM public.print_jobs
  WHERE shop_unique_id = p_shop_id
    AND status = 'pending'
    AND client_session_id = p_session_id;
$$;

REVOKE ALL ON FUNCTION public.count_pending_jobs_for_session(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.count_pending_jobs_for_session(text, text) TO anon, authenticated;

-- ============================================================================
-- 4. SUPPORTERS TABLE RLS
-- ============================================================================
ALTER TABLE public.supporters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read supporters" ON public.supporters;
DROP POLICY IF EXISTS "Admin insert supporters" ON public.supporters;
DROP POLICY IF EXISTS "Admin delete supporters" ON public.supporters;

CREATE POLICY "Public read supporters"
  ON public.supporters
  FOR SELECT
  USING (true);

CREATE POLICY "Admin insert supporters"
  ON public.supporters
  FOR INSERT
  TO authenticated
  WITH CHECK (lower(auth.jwt() ->> 'email') = 'menootankumar@gmail.com');

CREATE POLICY "Admin delete supporters"
  ON public.supporters
  FOR DELETE
  TO authenticated
  USING (lower(auth.jwt() ->> 'email') = 'menootankumar@gmail.com');

-- ============================================================================
-- 5. STORAGE BUCKET ('temp_docs') RLS POLICIES
-- ============================================================================
-- Customers can upload files into temp_docs, but CANNOT list/read other customers' files.
-- Only the owning shopkeeper (or Admin) can read/download or delete files in their shop folder.

DROP POLICY IF EXISTS "Customers upload temp_docs" ON storage.objects;
DROP POLICY IF EXISTS "Shopkeepers read own temp_docs" ON storage.objects;
DROP POLICY IF EXISTS "Shopkeepers delete own temp_docs" ON storage.objects;

CREATE POLICY "Customers upload temp_docs"
  ON storage.objects
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id = 'temp_docs');

CREATE POLICY "Shopkeepers read own temp_docs"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'temp_docs'
    AND (
      lower(auth.jwt() ->> 'email') = 'menootankumar@gmail.com'
      OR (storage.foldername(name))[1] IN (
        SELECT s.shop_unique_id FROM public.shops s WHERE s.user_id = auth.uid()
      )
    )
  );

CREATE POLICY "Shopkeepers delete own temp_docs"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'temp_docs'
    AND (
      lower(auth.jwt() ->> 'email') = 'menootankumar@gmail.com'
      OR (storage.foldername(name))[1] IN (
        SELECT s.shop_unique_id FROM public.shops s WHERE s.user_id = auth.uid()
      )
    )
  );
