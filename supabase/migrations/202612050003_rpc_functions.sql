-- KATHA Wedding Photography Platform — Phase 3 & 6: Server-Side RPCs
-- Enforces password verification, gallery access tokens, expiry/status checks,
-- lazy photo loading, atomic selection limits, and submission locking.

-- Helper: validate client access to a wedding (returns row or raises structured error)
create or replace function public._assert_customer_gallery_access(
  p_wedding_id uuid,
  p_access_token text
)
returns public.weddings
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_wedding public.weddings;
  v_token_hash text;
  v_session_valid boolean;
begin
  select * into v_wedding
  from public.weddings
  where id = p_wedding_id;

  if not found then
    raise exception 'GALLERY_NOT_FOUND';
  end if;

  if v_wedding.status = 'draft' then
    raise exception 'GALLERY_UNAVAILABLE';
  end if;

  if v_wedding.status = 'expired' or (v_wedding.expiry_date is not null and v_wedding.expiry_date < current_date) then
    raise exception 'GALLERY_EXPIRED';
  end if;

  if v_wedding.password_protected then
    if p_access_token is null or length(trim(p_access_token)) = 0 then
      raise exception 'GALLERY_LOCKED';
    end if;

    v_token_hash := encode(digest(trim(p_access_token), 'sha256'), 'hex');
    select exists(
      select 1
      from public.gallery_access_sessions s
      where s.wedding_id = v_wedding.id
        and s.token_hash = v_token_hash
        and s.expires_at > now()
    ) into v_session_valid;

    if not v_session_valid then
      raise exception 'GALLERY_LOCKED';
    end if;
  end if;

  return v_wedding;
end;
$$;

-- 1. Photographer sets/updates/removes gallery password securely (never stored in plaintext)
create or replace function public.set_wedding_gallery_password(
  p_wedding_id uuid,
  p_password_protected boolean,
  p_plain_password text default null
)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_owner uuid;
begin
  select photographer_id into v_owner
  from public.weddings
  where id = p_wedding_id;

  if v_owner is null or v_owner <> auth.uid() then
    raise exception 'FORBIDDEN';
  end if;

  if p_password_protected then
    if p_plain_password is null or length(trim(p_plain_password)) = 0 then
      -- If password protection enabled without a new password, keep existing hash if present
      update public.weddings
      set password_protected = true,
          last_updated_at = now()
      where id = p_wedding_id
        and gallery_password_hash is not null;

      if not found then
        raise exception 'PASSWORD_REQUIRED';
      end if;
    else
      update public.weddings
      set password_protected = true,
          gallery_password_hash = crypt(trim(p_plain_password), gen_salt('bf')),
          last_updated_at = now()
      where id = p_wedding_id;

      -- Revoke existing client sessions when passcode changes
      delete from public.gallery_access_sessions where wedding_id = p_wedding_id;
    end if;
  else
    update public.weddings
    set password_protected = false,
        gallery_password_hash = null,
        last_updated_at = now()
    where id = p_wedding_id;

    delete from public.gallery_access_sessions where wedding_id = p_wedding_id;
  end if;
end;
$$;

-- 2. Photographer folder reorder (atomic)
create or replace function public.reorder_wedding_folders(
  p_wedding_id uuid,
  p_folder_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
  v_idx integer := 0;
  v_fid uuid;
begin
  select photographer_id into v_owner
  from public.weddings
  where id = p_wedding_id;

  if v_owner is null or v_owner <> auth.uid() then
    raise exception 'FORBIDDEN';
  end if;

  foreach v_fid in array p_folder_ids loop
    update public.folders
    set sort_order = v_idx
    where id = v_fid and wedding_id = p_wedding_id;
    v_idx := v_idx + 1;
  end loop;
end;
$$;

-- 3. Photographer dashboard summary queries (avoids downloading all photos at startup)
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

create or replace function public.get_photographer_folder_summaries(p_wedding_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
begin
  select photographer_id into v_owner
  from public.weddings
  where id = p_wedding_id;

  if v_owner is null or v_owner <> auth.uid() then
    raise exception 'FORBIDDEN';
  end if;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'folder', jsonb_build_object(
          'id', f.id,
          'weddingId', f.wedding_id,
          'name', f.name,
          'order', f.sort_order,
          'coverImage', f.cover_image,
          'selectionLimit', f.selection_limit,
          'createdAt', f.created_at
        ),
        'photoCount', (select count(*) from public.photos p where p.folder_id = f.id),
        'selectedCount', (select count(*) from public.photo_selections ps where ps.folder_id = f.id),
        'storageBytes', coalesce((select sum(p.size_bytes) from public.photos p where p.folder_id = f.id), 0)
      )
      order by f.sort_order asc
    )
    from public.folders f
    where f.wedding_id = p_wedding_id
  ), '[]'::jsonb);
end;
$$;

-- 4. Public landing page showcase (exposes only safe active non-expired public fields)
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
    and (w.expiry_date is null or w.expiry_date >= current_date);
$$;

-- 5. Customer gallery password verification -> issues opaque session token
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
begin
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
      return jsonb_build_object('ok', false, 'code', 'INVALID_PASSWORD');
    end if;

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

-- 6. Load customer gallery overview + folder stats (no private photographer/client fields)
create or replace function public.get_customer_gallery(
  p_slug text,
  p_access_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_wedding public.weddings;
  v_token_hash text;
  v_session_valid boolean := false;
  v_folders jsonb;
  v_photographer jsonb;
  v_total_photos bigint;
  v_total_selected bigint;
begin
  select * into v_wedding
  from public.weddings
  where slug = p_slug;

  if not found then
    return jsonb_build_object('state', 'not_found');
  end if;

  if v_wedding.status = 'draft' then
    return jsonb_build_object('state', 'not_found');
  end if;

  if v_wedding.status = 'expired' or (v_wedding.expiry_date is not null and v_wedding.expiry_date < current_date) then
    return jsonb_build_object(
      'state', 'expired',
      'coupleName', v_wedding.couple_name,
      'expiryDate', v_wedding.expiry_date
    );
  end if;

  if v_wedding.password_protected then
    if p_access_token is not null and length(trim(p_access_token)) > 0 then
      v_token_hash := encode(digest(trim(p_access_token), 'sha256'), 'hex');
      select exists(
        select 1
        from public.gallery_access_sessions s
        where s.wedding_id = v_wedding.id
          and s.token_hash = v_token_hash
          and s.expires_at > now()
      ) into v_session_valid;
    end if;

    if not v_session_valid then
      return jsonb_build_object(
        'state', 'locked',
        'coupleName', v_wedding.couple_name,
        'coverImage', v_wedding.cover_image,
        'slug', v_wedding.slug
      );
    end if;
  end if;

  select jsonb_build_object(
    'studioName', p.studio_name,
    'photographerName', p.photographer_name,
    'email', p.email
  ) into v_photographer
  from public.photographers p
  where p.id = v_wedding.photographer_id;

  select count(*) into v_total_photos
  from public.photos ph where ph.wedding_id = v_wedding.id;

  select count(*) into v_total_selected
  from public.photo_selections ps where ps.wedding_id = v_wedding.id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'folder', jsonb_build_object(
          'id', f.id,
          'weddingId', f.wedding_id,
          'name', f.name,
          'order', f.sort_order,
          'coverImage', f.cover_image,
          'selectionLimit', f.selection_limit,
          'createdAt', f.created_at
        ),
        'photoCount', (select count(*) from public.photos ph where ph.folder_id = f.id),
        'selectedCount', (select count(*) from public.photo_selections ps where ps.folder_id = f.id),
        'storageBytes', coalesce((select sum(ph.size_bytes) from public.photos ph where ph.folder_id = f.id), 0)
      )
      order by f.sort_order asc
    ),
    '[]'::jsonb
  ) into v_folders
  from public.folders f
  where f.wedding_id = v_wedding.id;

  return jsonb_build_object(
    'state', 'unlocked',
    'photographer', v_photographer,
    'wedding', jsonb_build_object(
      'id', v_wedding.id,
      'slug', v_wedding.slug,
      'coupleName', v_wedding.couple_name,
      'weddingDate', v_wedding.wedding_date,
      'location', v_wedding.location,
      'description', v_wedding.description,
      'coverImage', v_wedding.cover_image,
      'status', v_wedding.status,
      'passwordProtected', v_wedding.password_protected,
      'expiryDate', v_wedding.expiry_date,
      'selectionMode', v_wedding.selection_mode,
      'overallLimit', v_wedding.overall_limit,
      'allowEditingAfterSubmit', v_wedding.allow_editing_after_submit,
      'submissionStatus', v_wedding.submission_status,
      'submittedAt', v_wedding.submitted_at,
      'lastUpdatedAt', v_wedding.last_updated_at,
      'createdAt', v_wedding.created_at
    ),
    'totalPhotos', v_total_photos,
    'totalSelected', v_total_selected,
    'folderStats', v_folders
  );
end;
$$;

-- 7. Lazy-load paginated folder photos for customer view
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
        'r2ObjectKey', ph.r2_object_key,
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

-- 8. Load only selected photos for My Selections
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
        'r2ObjectKey', ph.r2_object_key,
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

-- 9. Atomic server-side selection mutation with limit & lock enforcement
create or replace function public.client_set_photo_selection(
  p_wedding_id uuid,
  p_photo_id uuid,
  p_selected boolean,
  p_select_only boolean default false,
  p_access_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_wedding public.weddings;
  v_photo public.photos;
  v_folder public.folders;
  v_already_selected boolean;
  v_total_selected integer;
  v_folder_selected integer;
  v_now timestamptz := now();
  v_next_status public.submission_status;
begin
  -- Verify access first
  perform public._assert_customer_gallery_access(p_wedding_id, p_access_token);

  -- Lock wedding row for atomic selection counting
  select * into v_wedding
  from public.weddings
  where id = p_wedding_id
  for update;

  if v_wedding.submission_status = 'submitted' and not v_wedding.allow_editing_after_submit then
    return jsonb_build_object(
      'allowed', false,
      'reason', 'Your selections have been submitted and locked by the photographer.'
    );
  end if;

  select * into v_photo
  from public.photos
  where id = p_photo_id and wedding_id = p_wedding_id;

  if not found then
    return jsonb_build_object('allowed', false, 'reason', 'Photo not found.');
  end if;

  select * into v_folder
  from public.folders
  where id = v_photo.folder_id;

  select exists(
    select 1 from public.photo_selections where photo_id = p_photo_id
  ) into v_already_selected;

  -- Double-click / select-only must never unselect an already selected photo
  if p_select_only and v_already_selected then
    return jsonb_build_object(
      'allowed', true,
      'alreadySelected', true,
      'selected', true
    );
  end if;

  if p_selected and not v_already_selected then
    select count(*) into v_total_selected
    from public.photo_selections
    where wedding_id = p_wedding_id;

    select count(*) into v_folder_selected
    from public.photo_selections
    where folder_id = v_folder.id;

    if (v_wedding.selection_mode in ('overall', 'both')) and v_total_selected >= v_wedding.overall_limit then
      return jsonb_build_object(
        'allowed', false,
        'reason', format('Overall selection limit reached (%s / %s photos). Unselect an existing photo to choose another.', v_total_selected, v_wedding.overall_limit)
      );
    end if;

    if (v_wedding.selection_mode in ('folder', 'both'))
       and v_folder.selection_limit is not null
       and v_folder_selected >= v_folder.selection_limit then
      return jsonb_build_object(
        'allowed', false,
        'reason', format('%s limit reached (%s / %s photos). Unselect a photo in %s to select this one.', v_folder.name, v_folder_selected, v_folder.selection_limit, v_folder.name)
      );
    end if;

    insert into public.photo_selections (wedding_id, folder_id, photo_id, selected_at)
    values (p_wedding_id, v_folder.id, p_photo_id, v_now)
    on conflict (photo_id) do nothing;
  elsif not p_selected and v_already_selected then
    delete from public.photo_selections where photo_id = p_photo_id;
  end if;

  select count(*) into v_total_selected
  from public.photo_selections
  where wedding_id = p_wedding_id;

  select count(*) into v_folder_selected
  from public.photo_selections
  where folder_id = v_folder.id;

  if v_wedding.submission_status = 'submitted' then
    v_next_status := 'submitted';
  elsif v_total_selected > 0 then
    v_next_status := 'in_progress';
  else
    v_next_status := 'not_started';
  end if;

  update public.weddings
  set submission_status = v_next_status,
      last_updated_at = v_now
  where id = p_wedding_id;

  return jsonb_build_object(
    'allowed', true,
    'alreadySelected', false,
    'selected', p_selected,
    'selectedAt', case when p_selected then v_now else null end,
    'totalSelected', v_total_selected,
    'folderSelected', v_folder_selected,
    'submissionStatus', v_next_status
  );
end;
$$;

-- 10. Customer final selection submission
create or replace function public.client_submit_selections(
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
  v_selected_count integer;
  v_now timestamptz := now();
begin
  perform public._assert_customer_gallery_access(p_wedding_id, p_access_token);

  select * into v_wedding
  from public.weddings
  where id = p_wedding_id
  for update;

  if v_wedding.submission_status = 'submitted' and not v_wedding.allow_editing_after_submit then
    return jsonb_build_object(
      'ok', false,
      'reason', 'Selections have already been submitted and locked.'
    );
  end if;

  select count(*) into v_selected_count
  from public.photo_selections
  where wedding_id = p_wedding_id;

  if v_selected_count = 0 then
    return jsonb_build_object(
      'ok', false,
      'reason', 'Please select at least one photograph before submitting.'
    );
  end if;

  update public.weddings
  set submission_status = 'submitted',
      submitted_at = v_now,
      last_updated_at = v_now
  where id = p_wedding_id;

  return jsonb_build_object(
    'ok', true,
    'submittedAt', v_now,
    'totalSelected', v_selected_count
  );
end;
$$;

-- Explicit EXECUTE grants
grant execute on function public.set_wedding_gallery_password(uuid, boolean, text) to authenticated;
grant execute on function public.reorder_wedding_folders(uuid, uuid[]) to authenticated;
grant execute on function public.get_photographer_wedding_summaries() to authenticated;
grant execute on function public.get_photographer_folder_summaries(uuid) to authenticated;

grant execute on function public.get_public_showcase_galleries() to anon, authenticated;
grant execute on function public.verify_gallery_access(text, text) to anon, authenticated;
grant execute on function public.get_customer_gallery(text, text) to anon, authenticated;
grant execute on function public.get_customer_folder_photos(uuid, uuid, text, integer, integer) to anon, authenticated;
grant execute on function public.get_customer_selected_photos(uuid, text) to anon, authenticated;
grant execute on function public.client_set_photo_selection(uuid, uuid, boolean, boolean, text) to anon, authenticated;
grant execute on function public.client_submit_selections(uuid, text) to anon, authenticated;

revoke all on function public._assert_customer_gallery_access(uuid, text) from public, anon, authenticated;
