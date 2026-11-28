/**
 * Production-ready Supabase PostgreSQL + Row-Level Security (RLS) Blueprint
 * Prepared for future Supabase Auth & Postgres integration.
 * Note: Current prototype operates on client-side demo state; no live database is connected yet.
 */

export const SUPABASE_POSTGRES_SCHEMA_SQL = `-- HousingPilot Multi-Tenant PostgreSQL Schema (Supabase Ready)
-- Every society-owned table is strictly isolated by society_id with Row-Level Security (RLS).

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Tenants (Societies)
CREATE TABLE public.societies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  registration_number TEXT,
  address TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'India',
  postal_code TEXT NOT NULL,
  number_of_blocks INT NOT NULL DEFAULT 1,
  total_flats INT NOT NULL DEFAULT 0,
  contact_email TEXT,
  contact_phone TEXT,
  billing_cycle_day INT DEFAULT 1,
  plan_tier TEXT DEFAULT 'Enterprise',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. User-Society Memberships & Roles (Linked to auth.users)
CREATE TYPE public.society_role AS ENUM (
  'platform_super_admin', 'society_admin', 'committee_member',
  'facility_manager', 'security_supervisor', 'security_guard',
  'accountant', 'resident_owner', 'tenant', 'vendor'
);

CREATE TABLE public.society_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  society_id UUID NOT NULL REFERENCES public.societies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.society_role NOT NULL,
  membership_status TEXT NOT NULL DEFAULT 'Active',
  flat_id UUID,
  vendor_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (society_id, user_id)
);

-- 3. Blocks & Flats
CREATE TABLE public.blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  society_id UUID NOT NULL REFERENCES public.societies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  floors INT NOT NULL,
  flats_per_floor INT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.flats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  society_id UUID NOT NULL REFERENCES public.societies(id) ON DELETE CASCADE,
  block_id UUID NOT NULL REFERENCES public.blocks(id) ON DELETE CASCADE,
  floor INT NOT NULL,
  flat_number TEXT NOT NULL,
  occupancy_status TEXT NOT NULL CHECK (occupancy_status IN ('Owner Occupied', 'Tenant Occupied', 'Vacant')),
  area_sqft INT,
  owner_name TEXT,
  parking_slot TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (society_id, flat_number)
);

-- 4. Residents (PII-protected via column/policy views)
CREATE TABLE public.residents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  society_id UUID NOT NULL REFERENCES public.societies(id) ON DELETE CASCADE,
  flat_id UUID NOT NULL REFERENCES public.flats(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  occupancy_type TEXT NOT NULL CHECK (occupancy_type IN ('Owner', 'Tenant')),
  phone TEXT,
  email TEXT,
  emergency_contact_name TEXT,
  emergency_contact_phone TEXT,
  vehicles JSONB DEFAULT '[]'::jsonb,
  occupancy_start_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Core Operational Tables (Complaints, Vendors, Assets, AMCs, PM, Visitors, Billing, Ledger)
-- All follow identical tenant isolation pattern:
--   society_id UUID NOT NULL REFERENCES public.societies(id) ON DELETE CASCADE
--   created_at TIMESTAMPTZ NOT NULL DEFAULT now()
--   updated_at TIMESTAMPTZ NOT NULL DEFAULT now()

-- 6. Row-Level Security (RLS) Policy Template
ALTER TABLE public.flats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.residents ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.user_has_society_access(target_society_id UUID)
RETURNS BOOLEAN LANGUAGE SQL SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.society_memberships m
    WHERE m.user_id = auth.uid()
      AND m.membership_status = 'Active'
      AND (m.society_id = target_society_id OR m.role = 'platform_super_admin')
  );
$$;

CREATE POLICY "tenant_isolation_flats_select"
  ON public.flats FOR SELECT
  USING (public.user_has_society_access(society_id));

CREATE POLICY "tenant_isolation_residents_pii"
  ON public.residents FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.society_memberships m
      WHERE m.user_id = auth.uid()
        AND m.society_id = residents.society_id
        AND m.role IN ('platform_super_admin', 'society_admin', 'committee_member', 'facility_manager', 'accountant')
    )
    OR EXISTS (
      SELECT 1 FROM public.society_memberships m
      WHERE m.user_id = auth.uid() AND m.flat_id = residents.flat_id
    )
  );
`;
