-- Apply once to a new Supabase database. No owner is configured by this script.
-- Disable Supabase Auth sign-ups, create the one owner explicitly, then run as
-- an administrative SQL role:
--   INSERT INTO private.order_owner (owner_id) VALUES ('<auth-user-uuid>');
-- Only the configured owner may read orders or update their status.

BEGIN;

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated, service_role;
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT USAGE ON SCHEMA public TO authenticated, service_role;

CREATE TABLE private.order_owner (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  owner_id uuid NOT NULL UNIQUE REFERENCES auth.users (id) ON DELETE CASCADE
);
ALTER TABLE private.order_owner ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.order_owner FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public.orders (
  id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'processing', 'done', 'cancelled')),
  payload jsonb NOT NULL
);
CREATE INDEX orders_created_at_idx ON public.orders (created_at DESC);
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.orders FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.orders TO authenticated;
GRANT UPDATE (status) ON TABLE public.orders TO authenticated;

-- The function reveals only whether the current authenticated user is owner.
-- Its owner, not the caller, reads the otherwise inaccessible owner table.
CREATE FUNCTION private.is_order_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1 FROM private.order_owner AS o WHERE o.owner_id = (SELECT auth.uid())
  );
$$;
REVOKE ALL ON FUNCTION private.is_order_owner() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_order_owner() TO authenticated;

CREATE POLICY orders_owner_select ON public.orders
  FOR SELECT TO authenticated
  USING ((SELECT private.is_order_owner()));
CREATE POLICY orders_owner_update_status ON public.orders
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_order_owner()))
  WITH CHECK ((SELECT private.is_order_owner()));

-- PostgREST calls this as service_role; the definer owns the tables. The lock
-- serializes both idempotency and the global rolling-window insertion limit.
-- This is not a per-client limit or a complete abuse-prevention mechanism.
CREATE FUNCTION public.submit_order(p_request_id uuid, p_payload jsonb)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_saved_id uuid;
  v_existing_payload jsonb;
  v_now timestamptz;
BEGIN
  IF p_request_id IS NULL OR pg_catalog.jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0400', MESSAGE = 'invalid request';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(7231459274912231::bigint);

  SELECT o.id, o.payload INTO v_saved_id, v_existing_payload
  FROM public.orders AS o WHERE o.id = p_request_id;
  IF FOUND THEN
    IF v_existing_payload = p_payload THEN
      RETURN v_saved_id;
    END IF;
    RAISE EXCEPTION USING ERRCODE = 'P0409', MESSAGE = 'request conflict';
  END IF;

  -- Never start accepting orders until an operator has configured the owner.
  IF NOT EXISTS (SELECT 1 FROM private.order_owner) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0503', MESSAGE = 'service unavailable';
  END IF;

  -- Use wall-clock time after acquiring the lock, not transaction start time.
  v_now := pg_catalog.clock_timestamp();
  IF (SELECT pg_catalog.count(*) FROM public.orders AS o
      WHERE o.created_at > v_now - interval '1 minute') >= 20 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0429', MESSAGE = 'rate limit';
  END IF;

  INSERT INTO public.orders (id, created_at, payload)
  VALUES (p_request_id, v_now, p_payload)
  RETURNING id INTO v_saved_id;
  RETURN v_saved_id;
END;
$$;
REVOKE ALL ON FUNCTION public.submit_order(uuid, jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_order(uuid, jsonb) TO service_role;

COMMIT;
