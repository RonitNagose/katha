-- KATHA Wedding Photography Platform — Phase 3: Row Level Security & Column Protection

alter table public.photographers enable row level security;
alter table public.weddings enable row level security;
alter table public.folders enable row level security;
alter table public.photos enable row level security;
alter table public.photo_selections enable row level security;
alter table public.gallery_access_sessions enable row level security;

-- Column-level safeguard: never allow direct SELECT of password hashes by anon or authenticated
revoke select (gallery_password_hash) on public.weddings from anon, authenticated;

-- 1. Photographers: users can only read/insert/update their own profile
drop policy if exists "photographers_select_own" on public.photographers;
create policy "photographers_select_own"
on public.photographers
for select
to authenticated
using (auth.uid() = id);

drop policy if exists "photographers_insert_own" on public.photographers;
create policy "photographers_insert_own"
on public.photographers
for insert
to authenticated
with check (auth.uid() = id);

drop policy if exists "photographers_update_own" on public.photographers;
create policy "photographers_update_own"
on public.photographers
for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

-- 2. Weddings: authenticated photographers manage only their own weddings
-- Anonymous clients have NO direct table policies and must go through verified RPCs.
drop policy if exists "weddings_photographer_all" on public.weddings;
create policy "weddings_photographer_all"
on public.weddings
for all
to authenticated
using (photographer_id = auth.uid())
with check (photographer_id = auth.uid());

-- 3. Folders: authenticated photographers manage folders belonging to their weddings
drop policy if exists "folders_photographer_all" on public.folders;
create policy "folders_photographer_all"
on public.folders
for all
to authenticated
using (
  exists (
    select 1
    from public.weddings w
    where w.id = folders.wedding_id
      and w.photographer_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.weddings w
    where w.id = folders.wedding_id
      and w.photographer_id = auth.uid()
  )
);

-- 4. Photos: authenticated photographers manage photos belonging to their weddings
drop policy if exists "photos_photographer_all" on public.photos;
create policy "photos_photographer_all"
on public.photos
for all
to authenticated
using (
  exists (
    select 1
    from public.weddings w
    where w.id = photos.wedding_id
      and w.photographer_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.weddings w
    where w.id = photos.wedding_id
      and w.photographer_id = auth.uid()
  )
);

-- 5. Photo Selections: authenticated photographers can view/manage selections for their weddings
drop policy if exists "photo_selections_photographer_all" on public.photo_selections;
create policy "photo_selections_photographer_all"
on public.photo_selections
for all
to authenticated
using (
  exists (
    select 1
    from public.weddings w
    where w.id = photo_selections.wedding_id
      and w.photographer_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.weddings w
    where w.id = photo_selections.wedding_id
      and w.photographer_id = auth.uid()
  )
);

-- 6. Gallery Access Sessions: zero direct table policies for anon or authenticated.
-- Only SECURITY DEFINER RPC functions read or write gallery_access_sessions.
