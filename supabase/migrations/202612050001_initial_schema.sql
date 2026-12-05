-- KATHA Wedding Photography Platform — Phase 2: Initial PostgreSQL Schema
-- Run via Supabase CLI (`supabase db push`) or Supabase Dashboard SQL Editor.

create extension if not exists "pgcrypto";

do $$
begin
  if not exists (select 1 from pg_type where typname = 'selection_mode') then
    create type public.selection_mode as enum ('overall', 'folder', 'both', 'unlimited');
  end if;
  if not exists (select 1 from pg_type where typname = 'gallery_status') then
    create type public.gallery_status as enum ('active', 'draft', 'expired');
  end if;
  if not exists (select 1 from pg_type where typname = 'submission_status') then
    create type public.submission_status as enum ('not_started', 'in_progress', 'submitted');
  end if;
end $$;

-- 1. Photographers (1:1 with Supabase Auth users)
create table if not exists public.photographers (
  id uuid primary key references auth.users(id) on delete cascade,
  studio_name text not null default 'KATHA Atelier',
  photographer_name text not null default 'Photographer',
  email text not null unique,
  plan_name text not null default 'Atelier Pro · 2 TB Archive',
  storage_quota_bytes bigint not null default 2199023255552 check (storage_quota_bytes > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Weddings
create table if not exists public.weddings (
  id uuid primary key default gen_random_uuid(),
  photographer_id uuid not null references public.photographers(id) on delete cascade,
  slug text not null unique,
  couple_name text not null,
  client_email text,
  client_phone text,
  wedding_date date not null,
  location text,
  description text,
  cover_image text not null,
  status public.gallery_status not null default 'active',

  -- Access Control (password stored strictly as bcrypt hash via pgcrypto)
  password_protected boolean not null default false,
  gallery_password_hash text,
  expiry_date date,

  -- Selection Settings
  selection_mode public.selection_mode not null default 'overall',
  overall_limit integer not null default 100 check (overall_limit > 0),
  allow_editing_after_submit boolean not null default false,

  -- Submission Lifecycle
  submission_status public.submission_status not null default 'not_started',
  submitted_at timestamptz,
  last_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_weddings_photographer on public.weddings(photographer_id);
create index if not exists idx_weddings_slug on public.weddings(slug);
create index if not exists idx_weddings_status_expiry on public.weddings(status, expiry_date);

-- 3. Folders (Wedding Events)
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  name text not null,
  sort_order integer not null default 0,
  cover_image text not null,
  selection_limit integer check (selection_limit is null or selection_limit > 0),
  created_at timestamptz not null default now(),

  constraint uq_folders_wedding_sort_order unique (wedding_id, sort_order) deferrable initially deferred
);

create index if not exists idx_folders_wedding_order on public.folders(wedding_id, sort_order);

-- 4. Photos (Metadata & storage reference only; never stores binary files)
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  folder_id uuid not null references public.folders(id) on delete cascade,
  filename text not null,
  url text not null,
  r2_object_key text,
  size_bytes bigint not null check (size_bytes >= 0),
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  uploaded_at timestamptz not null default now()
);

create index if not exists idx_photos_wedding on public.photos(wedding_id);
create index if not exists idx_photos_folder_uploaded on public.photos(folder_id, uploaded_at desc, id);

-- 5. Photo Selections (Virtual collection join records — zero file duplication)
create table if not exists public.photo_selections (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  folder_id uuid not null references public.folders(id) on delete cascade,
  photo_id uuid not null references public.photos(id) on delete cascade,
  selected_at timestamptz not null default now(),

  constraint uq_photo_selections_photo unique (photo_id)
);

create index if not exists idx_photo_selections_wedding on public.photo_selections(wedding_id);
create index if not exists idx_photo_selections_folder on public.photo_selections(folder_id);

-- 6. Gallery Access Sessions (Server-verified client access tokens)
create table if not exists public.gallery_access_sessions (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_gallery_sessions_wedding on public.gallery_access_sessions(wedding_id);
create index if not exists idx_gallery_sessions_expires on public.gallery_access_sessions(expires_at);

-- Integrity Trigger 1: Photo folder must belong to photo wedding
create or replace function public.enforce_photo_folder_wedding_match()
returns trigger
language plpgsql
as $$
declare
  v_folder_wedding_id uuid;
begin
  select wedding_id into v_folder_wedding_id
  from public.folders
  where id = new.folder_id;

  if v_folder_wedding_id is null or v_folder_wedding_id <> new.wedding_id then
    raise exception 'Folder % does not belong to wedding %', new.folder_id, new.wedding_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_photos_folder_wedding on public.photos;
create trigger trg_photos_folder_wedding
before insert or update on public.photos
for each row execute function public.enforce_photo_folder_wedding_match();

-- Integrity Trigger 2: Selection wedding_id and folder_id must match photo record
create or replace function public.enforce_selection_photo_match()
returns trigger
language plpgsql
as $$
declare
  v_photo record;
begin
  select wedding_id, folder_id into v_photo
  from public.photos
  where id = new.photo_id;

  if not found then
    raise exception 'Photo % does not exist', new.photo_id;
  end if;

  new.wedding_id := v_photo.wedding_id;
  new.folder_id := v_photo.folder_id;
  return new;
end;
$$;

drop trigger if exists trg_photo_selections_match on public.photo_selections;
create trigger trg_photo_selections_match
before insert or update on public.photo_selections
for each row execute function public.enforce_selection_photo_match();

-- Timestamp trigger for photographers
create or replace function public.set_photographer_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_photographers_updated_at on public.photographers;
create trigger trg_photographers_updated_at
before update on public.photographers
for each row execute function public.set_photographer_updated_at();

-- Automatically provision a photographer profile when a user signs up via Supabase Auth
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.photographers (
    id,
    studio_name,
    photographer_name,
    email
  )
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'studio_name'), ''), 'KATHA Atelier'),
    coalesce(nullif(trim(new.raw_user_meta_data->>'photographer_name'), ''), split_part(coalesce(new.email, 'Photographer'), '@', 1)),
    coalesce(new.email, new.id::text || '@studio.local')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();
