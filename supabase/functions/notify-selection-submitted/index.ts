import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { corsHeaders, jsonResponse } from '../_shared/r2Client.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { weddingId } = await req.json();
    if (!weddingId) {
      return jsonResponse({ error: 'weddingId is required' }, 400);
    }

    const resendApiKey = Deno.env.get('RESEND_API_KEY') ?? '';
    const fromEmail =
      Deno.env.get('NOTIFICATION_FROM_EMAIL') ?? 'KATHA Studio <notifications@katha-archives.example>';
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    if (!resendApiKey || !supabaseUrl || !serviceRoleKey) {
      return jsonResponse(
        { ok: false, skipped: 'RESEND_API_KEY or Supabase service role not configured.' },
        200,
      );
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);

    const { data: wedding, error: wErr } = await admin
      .from('weddings')
      .select('id, couple_name, slug, submission_status, submitted_at, photographer_id')
      .eq('id', weddingId)
      .maybeSingle();

    if (wErr || !wedding || wedding.submission_status !== 'submitted') {
      return jsonResponse({ error: 'Submitted wedding not found' }, 404);
    }

    const [{ data: photographer }, { count: selectedCount }] = await Promise.all([
      admin
        .from('photographers')
        .select('email, studio_name, photographer_name')
        .eq('id', wedding.photographer_id)
        .maybeSingle(),
      admin
        .from('photo_selections')
        .select('id', { count: 'exact', head: true })
        .eq('wedding_id', weddingId),
    ]);

    if (!photographer?.email) {
      return jsonResponse({ ok: false, skipped: 'Photographer email missing' }, 200);
    }

    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [photographer.email],
        subject: `${wedding.couple_name} submitted ${selectedCount ?? 0} photo selections`,
        html: `
          <div style="font-family: Georgia, serif; color: #111111; max-width: 560px; margin: 0 auto; padding: 32px;">
            <p style="font-family: sans-serif; font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase; color: #737373;">
              KATHA · Client Selection Notification
            </p>
            <h1 style="font-size: 28px; font-weight: normal; margin: 12px 0;">
              ${wedding.couple_name}
            </h1>
            <p style="font-family: sans-serif; font-size: 14px; line-height: 1.6; color: #111111;">
              ${wedding.couple_name} have finalized and submitted <strong>${selectedCount ?? 0}</strong> photographs in their private gallery.
            </p>
            <p style="font-family: sans-serif; font-size: 12px; color: #737373; margin-top: 24px;">
              Open your KATHA Studio dashboard under Customer Selections to review and export their ZIP archive.
            </p>
          </div>
        `,
      }),
    });

    if (!resendRes.ok) {
      const errText = await resendRes.text();
      return jsonResponse({ error: `Resend failed: ${errText}` }, 502);
    }

    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Notification failed' },
      500,
    );
  }
});
