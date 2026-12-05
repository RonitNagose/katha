-- KATHA Production Hardening Migration
-- 1. Private client gallery isolation (`is_public_showcase`)
-- 2. WebP derivative keys/URLs on `photos` (`r2_thumb_key`, `r2_display_key`, `thumb_url`, `display_url`)
-- 3. Brute-force rate limiting on `verify_gallery_access`
-- 4. Expired session cleanup + optional pg_cron schedule

-- 1. Showcase isolation flag (private by default)
alter table public.weddings
  add column if not exists is_public_showcase boolean not null default false;

create index if not exists idx_weddings_public_showcase
  on public.weddings(is_public_showcase, status, expiry_date)
  where is_public_showcase = true;

-- 2. Derivative WebP keys/URLs for fast grid & lightbox rendering
alter table public.photos
  add column if not exists r2_thumb_key text,
  add column if not exists r2_display_key text,
  add column if not exists thumb_url text,
  add column if not exists display_url text;

-- 3. Rate limiting table for gallery password attempts
create table if not exists public.gallery_auth_attempts (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  attempted_at timestamptz not null default now()
);

create index if not exists idx_gallery_auth_attempts_slug_time
  on public.gallery_auth_attempts(slug, attempted_at desc);

alter table public.gallery_auth_attempts enable row level security;

-- 4. Update public showcase RPC to return ONLY explicitly approved showcase galleries
create or replace function public.get_public_showcase_galleries()
returns jsonb
language sql
security definer
set search_path = public
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', w.id,
        'slug', w.slug,
        'coupleName', w.couple_name,
        'weddingDate', w.wedding_date,
        'location', w.location,
        'coverImage', w.cover_image,
        'passwordProtected', w.password_protected,
        'selectionMode', w.selection_mode,
        'overallLimit', w.overall_limit,
        'submissionStatus', w.submission_status,
        'photoCount', (select count(*) from public.photos p where p.wedding_id = w.id)
      )
      order by w.created_at desc
    ),
    '[]'::jsonb
  )
  from public.weddings w
  where w.status = 'active'
    and w.is_public_showcase = true
    and (w.expiry_date is null or w.expiry_date >= current_date);
$$;

-- 5. Update photographer wedding summaries to include `isPublicShowcase`
create or replace function public.get_photographer_wedding_summaries()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'UNAUTHORIZED';
  end if;

  return coalesce((
    select jsonb_agg(row_data order by w_created desc)
    from (
      select
        w.created_at as w_created,
        jsonb_build_object(
          'wedding', jsonb_build_object(
            'id', w.id,
            'photographerId', w.photographer_id,
            'slug', w.slug,
            'coupleName', w.couple_name,
            'clientEmail', w.client_email,
            'clientPhone', w.client_phone,
            'weddingDate', w.wedding_date,
            'location', w.location,
            'description', w.description,
            'coverImage', w.cover_image,
            'status', w.status,
            'isPublicShowcase', w.is_public_showcase,
            'passwordProtected', w.password_protected,
            'expiryDate', w.expiry_date,
            'selectionMode', w.selection_mode,
            'overallLimit', w.overall_limit,
            'allowEditingAfterSubmit', w.allow_editing_after_submit,
            'submissionStatus', w.submission_status,
            'submittedAt', w.submitted_at,
            'lastUpdatedAt', w.last_updated_at,
            'createdAt', w.created_at
          ),
          'totalPhotos', (select count(*) from public.photos p where p.wedding_id = w.id),
          'totalSelected', (select count(*) from public.photo_selections ps where ps.wedding_id = w.id),
          'storageBytes', coalesce((select sum(p.size_bytes) from public.photos p where p.wedding_id = w.id), 0),
          'albumCount', (select count(*) from public.folders f where f.wedding_id = w.id)
        ) as row_data
      from public.weddings w
      where w.photographer_id = auth.uid()
    ) sub
  ), '[]'::jsonb);
end;
$$;

-- 6. Update verify_gallery_access with brute-force rate limiting (max 10 failed tries / 15 min per slug)
create or replace function public.verify_gallery_access(
  p_slug text,
  p_password text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_wedding public.weddings;
  v_raw_token text;
  v_token_hash text;
  v_recent_failures integer;
begin
  -- Purge stale attempt records (> 1 hour) opportunistically
  delete from public.gallery_auth_attempts
  where attempted_at < now() - interval '1 hour';

  select count(*) into v_recent_failures
  from public.gallery_auth_attempts
  where slug = p_slug
    and attempted_at > now() - interval '15 minutes';

  if v_recent_failures >= 10 then
    return jsonb_build_object(
      'ok', false,
      'code', 'TOO_MANY_ATTEMPTS'
    );
  end if;

  select * into v_wedding
  from public.weddings
  where slug = p_slug;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  if v_wedding.status = 'draft' then
    return jsonb_build_object('ok', false, 'code', 'UNAVAILABLE');
  end if;

  if v_wedding.status = 'expired' or (v_wedding.expiry_date is not null and v_wedding.expiry_date < current_date) then
    return jsonb_build_object(
      'ok', false,
      'code', 'EXPIRED',
      'coupleName', v_wedding.couple_name,
      'expiryDate', v_wedding.expiry_date
    );
  end if;

  if v_wedding.password_protected then
    if p_password is null or v_wedding.gallery_password_hash is null
       or crypt(trim(p_password), v_wedding.gallery_password_hash) <> v_wedding.gallery_password_hash then
      insert into public.gallery_auth_attempts (slug) values (p_slug);
      return jsonb_build_object('ok', false, 'code', 'INVALID_PASSWORD');
    end if;

    delete from public.gallery_auth_attempts where slug = p_slug;

    v_raw_token := encode(gen_random_bytes(32), 'hex');
    v_token_hash := encode(digest(v_raw_token, 'sha256'), 'hex');

    insert into public.gallery_access_sessions (wedding_id, token_hash, expires_at)
    values (v_wedding.id, v_token_hash, now() + interval '7 days');
  else
    v_raw_token := null;
  end if;

  return jsonb_build_object(
    'ok', true,
    'accessToken', v_raw_token,
    'gallery', public.get_customer_gallery(p_slug, v_raw_token)
  );
end;
$$;

-- 7. Update customer folder & selected photo RPCs to include WebP thumb/display URLs
create or replace function public.get_customer_folder_photos(
  p_wedding_id uuid,
  p_folder_id uuid,
  p_access_token text default null,
  p_limit integer default 120,
  p_offset integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_wedding public.weddings;
begin
  v_wedding := public._assert_customer_gallery_access(p_wedding_id, p_access_token);

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', ph.id,
        'weddingId', ph.wedding_id,
        'folderId', ph.folder_id,
        'filename', ph.filename,
        'url', ph.url,
        'thumbUrl', coalesce(ph.thumb_url, ph.url),
        'displayUrl', coalesce(ph.display_url, ph.url),
        'r2ObjectKey', ph.r2_object_key,
        'r2ThumbKey', ph.r2_thumb_key,
        'r2DisplayKey', ph.r2_display_key,
        'sizeBytes', ph.size_bytes,
        'width', ph.width,
        'height', ph.height,
        'uploadedAt', ph.uploaded_at,
        'selected', (ps.id is not null),
        'selectedAt', ps.selected_at
      )
      order by ph.uploaded_at desc, ph.id asc
    )
    from (
      select *
      from public.photos
      where wedding_id = v_wedding.id
        and folder_id = p_folder_id
      order by uploaded_at desc, id asc
      limit greatest(1, least(p_limit, 500))
      offset greatest(0, p_offset)
    ) ph
    left join public.photo_selections ps on ps.photo_id = ph.id
  ), '[]'::jsonb);
end;
$$;

create or replace function public.get_customer_selected_photos(
  p_wedding_id uuid,
  p_access_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_wedding public.weddings;
begin
  v_wedding := public._assert_customer_gallery_access(p_wedding_id, p_access_token);

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', ph.id,
        'weddingId', ph.wedding_id,
        'folderId', ph.folder_id,
        'filename', ph.filename,
        'url', ph.url,
        'thumbUrl', coalesce(ph.thumb_url, ph.url),
        'displayUrl', coalesce(ph.display_url, ph.url),
        'r2ObjectKey', ph.r2_object_key,
        'r2ThumbKey', ph.r2_thumb_key,
        'r2DisplayKey', ph.r2_display_key,
        'sizeBytes', ph.size_bytes,
        'width', ph.width,
        'height', ph.height,
        'uploadedAt', ph.uploaded_at,
        'selected', true,
        'selectedAt', ps.selected_at
      )
      order by ps.selected_at asc
    )
    from public.photo_selections ps
    join public.photos ph on ph.id = ps.photo_id
    where ps.wedding_id = v_wedding.id
  ), '[]'::jsonb);
end;
$$;

-- 8. Cleanup function & pg_cron hourly schedule (when pg_cron extension is enabled)
create or replace function public.cleanup_expired_gallery_sessions()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted integer;
begin
  delete from public.gallery_access_sessions where expires_at <= now();
  get diagnostics v_deleted = row_count;
  delete from public.gallery_auth_attempts where attempted_at < now() - interval '1 hour';
  return v_deleted;
end;
$$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule(
      'katha-cleanup-expired-gallery-sessions',
      '0 * * * *',
      $cron$select public.cleanup_expired_gallery_sessions();$cron$
    );
  end if;
exception when others then
  -- Safe no-op if pg_cron permissions are unavailable
  null;
end $$;
