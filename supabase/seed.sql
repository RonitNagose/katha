-- Optional Sample Seed Script for KATHA
-- Run AFTER creating at least one photographer account via Supabase Auth (Sign Up).
-- Picks the first photographer in public.photographers and seeds:
--   1. Rahul & Priya (public, both limits)
--   2. Aman & Sneha (password protected: SNEHA2026, folder limits, submitted)
--   3. Arjun & Ananya (public, overall limit, not_started)

do $$
declare
  v_photog_id uuid;
  v_w_rp uuid := gen_random_uuid();
  v_w_as uuid := gen_random_uuid();
  v_w_aa uuid := gen_random_uuid();

  v_f_rp_haldi uuid := gen_random_uuid();
  v_f_rp_mehendi uuid := gen_random_uuid();
  v_f_rp_wedding uuid := gen_random_uuid();
  v_f_rp_reception uuid := gen_random_uuid();

  v_f_as_haldi uuid := gen_random_uuid();
  v_f_as_mehendi uuid := gen_random_uuid();
  v_f_as_wedding uuid := gen_random_uuid();
  v_f_as_reception uuid := gen_random_uuid();

  v_f_aa_haldi uuid := gen_random_uuid();
  v_f_aa_mehendi uuid := gen_random_uuid();
  v_f_aa_wedding uuid := gen_random_uuid();
  v_f_aa_reception uuid := gen_random_uuid();

  v_p_id uuid;
begin
  set local search_path = public, extensions;
  select id into v_photog_id from public.photographers order by created_at asc limit 1;
  if v_photog_id is null then
    raise notice 'No photographer found in public.photographers. Sign up via the app first, then re-run seed.sql.';
    return;
  end if;

  if exists (select 1 from public.weddings where slug = 'rahul-and-priya') then
    raise notice 'Sample weddings already exist. Skipping seed.';
    return;
  end if;

  -- Weddings
  insert into public.weddings (
    id, photographer_id, slug, couple_name, client_email, client_phone,
    wedding_date, location, description, cover_image, status, is_public_showcase,
    password_protected, gallery_password_hash, expiry_date,
    selection_mode, overall_limit, allow_editing_after_submit, submission_status
  ) values
  (
    v_w_rp, v_photog_id, 'rahul-and-priya', 'Rahul & Priya',
    'rahul.priya@example.com', '+91 98201 44210',
    '2026-11-18', 'Rambagh Palace, Jaipur',
    'Three sunlit days of marigold blessings, hand-painted mehendi, twilight pheras under sandstone arches, and an unforgettable courtyard reception.',
    '/images/wedding-1.jpg', 'active', true,
    false, null, '2027-05-18',
    'both', 12, false, 'in_progress'
  ),
  (
    v_w_as, v_photog_id, 'aman-and-sneha', 'Aman & Sneha',
    'aman.sneha@example.com', '+91 98114 78302',
    '2026-10-29', 'Taj Lake Palace, Udaipur',
    'An intimate lakeside celebration framed by white marble colonnades, quiet morning rituals, and candlelit family portraits.',
    '/images/aman-sneha-cover.jpg', 'active', true,
    true, crypt('SNEHA2026', gen_salt('bf')), '2027-04-29',
    'folder', 20, false, 'submitted'
  ),
  (
    v_w_aa, v_photog_id, 'arjun-and-ananya', 'Arjun & Ananya',
    'arjun.ananya@example.com', '+91 99002 61540',
    '2026-11-28', 'Alila Fort Bishangarh',
    'Editorial monochrome and fine-art documentary frames from a hilltop fort wedding steeped in timeless heritage and quiet emotion.',
    '/images/arjun-ananya-cover.jpg', 'active', true,
    false, null, '2027-06-01',
    'overall', 10, true, 'not_started'
  );

  -- Folders
  insert into public.folders (id, wedding_id, name, sort_order, cover_image, selection_limit) values
  (v_f_rp_haldi, v_w_rp, 'Haldi', 0, '/images/haldi-2.jpg', 4),
  (v_f_rp_mehendi, v_w_rp, 'Mehendi', 1, '/images/mehendi-1.jpg', 4),
  (v_f_rp_wedding, v_w_rp, 'Wedding', 2, '/images/wedding-2.jpg', 6),
  (v_f_rp_reception, v_w_rp, 'Reception', 3, '/images/couple-after.jpg', 4),

  (v_f_as_haldi, v_w_as, 'Haldi', 0, '/images/haldi-1.jpg', 3),
  (v_f_as_mehendi, v_w_as, 'Mehendi', 1, '/images/mehendi-2.jpg', 3),
  (v_f_as_wedding, v_w_as, 'Wedding', 2, '/images/phera-1.jpg', 4),
  (v_f_as_reception, v_w_as, 'Reception', 3, '/images/aman-sneha-cover.jpg', 3),

  (v_f_aa_haldi, v_w_aa, 'Haldi', 0, '/images/haldi-3.jpg', 5),
  (v_f_aa_mehendi, v_w_aa, 'Mehendi', 1, '/images/mehendi-4.jpg', 5),
  (v_f_aa_wedding, v_w_aa, 'Wedding', 2, '/images/wedding-1.jpg', 5),
  (v_f_aa_reception, v_w_aa, 'Reception', 3, '/images/arjun-ananya-cover.jpg', 5);

  -- Photos (Rahul & Priya sample frames + initial selections)
  insert into public.photos (id, wedding_id, folder_id, filename, url, size_bytes, width, height) values
  (gen_random_uuid(), v_w_rp, v_f_rp_haldi, 'RP_HALDI_001.jpg', '/images/haldi-2.jpg', 34200000, 1264, 848),
  (gen_random_uuid(), v_w_rp, v_f_rp_haldi, 'RP_HALDI_002.jpg', '/images/haldi-1.jpg', 28600000, 790, 1106),
  (gen_random_uuid(), v_w_rp, v_f_rp_haldi, 'RP_HALDI_003.jpg', '/images/haldi-3.jpg', 26400000, 767, 1103),
  (gen_random_uuid(), v_w_rp, v_f_rp_haldi, 'RP_HALDI_004.jpg', '/images/diya-1.jpg', 31100000, 1280, 1920),
  (gen_random_uuid(), v_w_rp, v_f_rp_haldi, 'RP_HALDI_005.jpg', '/images/ritual-1.jpg', 33500000, 1280, 853),

  (gen_random_uuid(), v_w_rp, v_f_rp_mehendi, 'RP_MEHENDI_014.jpg', '/images/mehendi-1.jpg', 36400000, 896, 1200),
  (gen_random_uuid(), v_w_rp, v_f_rp_mehendi, 'RP_MEHENDI_018.jpg', '/images/mehendi-2.jpg', 29100000, 1280, 853),
  (gen_random_uuid(), v_w_rp, v_f_rp_mehendi, 'RP_MEHENDI_022.jpg', '/images/mehendi-3.jpg', 24700000, 1280, 853),
  (gen_random_uuid(), v_w_rp, v_f_rp_mehendi, 'RP_MEHENDI_029.jpg', '/images/mehendi-4.jpg', 32800000, 1280, 1920),

  (gen_random_uuid(), v_w_rp, v_f_rp_wedding, 'RP_WEDDING_101.jpg', '/images/wedding-1.jpg', 42500000, 1264, 848),
  (gen_random_uuid(), v_w_rp, v_f_rp_wedding, 'RP_WEDDING_104.jpg', '/images/wedding-2.jpg', 39800000, 1264, 848),
  (gen_random_uuid(), v_w_rp, v_f_rp_wedding, 'RP_WEDDING_118.jpg', '/images/phera-1.jpg', 44100000, 1280, 2841),
  (gen_random_uuid(), v_w_rp, v_f_rp_wedding, 'RP_WEDDING_127.jpg', '/images/jaymal-1.jpg', 37200000, 1280, 848),

  (gen_random_uuid(), v_w_rp, v_f_rp_reception, 'RP_RECEPTION_201.jpg', '/images/couple-after.jpg', 35400000, 1280, 854),
  (gen_random_uuid(), v_w_rp, v_f_rp_reception, 'RP_RECEPTION_208.jpg', '/images/aman-sneha-cover.jpg', 38100000, 1200, 896),
  (gen_random_uuid(), v_w_rp, v_f_rp_reception, 'RP_RECEPTION_215.jpg', '/images/arjun-ananya-cover.jpg', 36800000, 1264, 848);

  -- Pre-select 2 Haldi, 1 Mehendi, 2 Wedding, 1 Reception for Rahul & Priya
  for v_p_id in
    select id from public.photos where folder_id = v_f_rp_haldi order by filename limit 2
  loop
    insert into public.photo_selections (wedding_id, folder_id, photo_id) values (v_w_rp, v_f_rp_haldi, v_p_id);
  end loop;

  for v_p_id in
    select id from public.photos where folder_id = v_f_rp_mehendi order by filename limit 1
  loop
    insert into public.photo_selections (wedding_id, folder_id, photo_id) values (v_w_rp, v_f_rp_mehendi, v_p_id);
  end loop;

  for v_p_id in
    select id from public.photos where folder_id = v_f_rp_wedding order by filename limit 2
  loop
    insert into public.photo_selections (wedding_id, folder_id, photo_id) values (v_w_rp, v_f_rp_wedding, v_p_id);
  end loop;

  for v_p_id in
    select id from public.photos where folder_id = v_f_rp_reception order by filename limit 1
  loop
    insert into public.photo_selections (wedding_id, folder_id, photo_id) values (v_w_rp, v_f_rp_reception, v_p_id);
  end loop;

  -- Aman & Sneha sample photos
  insert into public.photos (id, wedding_id, folder_id, filename, url, size_bytes, width, height) values
  (gen_random_uuid(), v_w_as, v_f_as_haldi, 'AS_HALDI_001.jpg', '/images/haldi-1.jpg', 31200000, 790, 1106),
  (gen_random_uuid(), v_w_as, v_f_as_haldi, 'AS_HALDI_002.jpg', '/images/haldi-2.jpg', 33400000, 1264, 848),
  (gen_random_uuid(), v_w_as, v_f_as_mehendi, 'AS_MEHENDI_001.jpg', '/images/mehendi-2.jpg', 34800000, 1280, 853),
  (gen_random_uuid(), v_w_as, v_f_as_wedding, 'AS_WEDDING_001.jpg', '/images/phera-1.jpg', 41500000, 1280, 2841),
  (gen_random_uuid(), v_w_as, v_f_as_reception, 'AS_RECEPTION_001.jpg', '/images/aman-sneha-cover.jpg', 40200000, 1200, 896);

  insert into public.photo_selections (wedding_id, folder_id, photo_id)
  select wedding_id, folder_id, id from public.photos where wedding_id = v_w_as;

  -- Arjun & Ananya sample photos
  insert into public.photos (id, wedding_id, folder_id, filename, url, size_bytes, width, height) values
  (gen_random_uuid(), v_w_aa, v_f_aa_haldi, 'AA_HALDI_001.jpg', '/images/haldi-3.jpg', 29400000, 767, 1103),
  (gen_random_uuid(), v_w_aa, v_f_aa_mehendi, 'AA_MEHENDI_001.jpg', '/images/mehendi-4.jpg', 34200000, 1280, 1920),
  (gen_random_uuid(), v_w_aa, v_f_aa_wedding, 'AA_WEDDING_001.jpg', '/images/wedding-1.jpg', 42100000, 1264, 848),
  (gen_random_uuid(), v_w_aa, v_f_aa_reception, 'AA_RECEPTION_001.jpg', '/images/arjun-ananya-cover.jpg', 37800000, 1264, 848);
end $$;
