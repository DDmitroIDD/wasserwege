import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.111.0';

const ALLOWED_ORIGINS = new Set([
  'https://ddmitroidd.github.io',
  'http://localhost:8000',
  'http://127.0.0.1:8000',
]);

const MAX_SUBMISSIONS_PER_24H = 3;
const MAX_NAME_LENGTH = 60;
const MAX_PHOTO_SIZE = 3 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function corsHeaders(origin: string | null): Record<string, string> {
  const allowOrigin = origin && ALLOWED_ORIGINS.has(origin)
    ? origin
    : 'https://ddmitroidd.github.io';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey',
    'Vary': 'Origin',
  };
}

function jsonResponse(body: Record<string, unknown>, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(origin),
      'Content-Type': 'application/json',
    },
  });
}

function getClientIp(req: Request): string {
  const cfIp = req.headers.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim();
  const xff = req.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0].trim();
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function verifyTurnstile(token: string, ip: string, secret: string): Promise<boolean> {
  const form = new URLSearchParams();
  form.set('secret', secret);
  form.set('response', token);
  if (ip && ip !== 'unknown') form.set('remoteip', ip);

  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });
  if (!res.ok) return false;
  const data = await res.json();
  return Boolean(data && data.success === true);
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin');

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, origin);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const turnstileSecret = Deno.env.get('TURNSTILE_SECRET_KEY');
  if (!supabaseUrl || !serviceRoleKey || !turnstileSecret) {
    console.error('Missing required environment variables');
    return jsonResponse({ error: 'Server misconfigured' }, 500, origin);
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return jsonResponse({ error: 'Expected multipart/form-data' }, 400, origin);
  }

  const name = String(formData.get('name') ?? '').trim();
  const lat = Number(formData.get('lat'));
  const lng = Number(formData.get('lng'));
  const captchaToken = String(formData.get('captchaToken') ?? '').trim();
  const photoEntry = formData.get('photo');

  if (!name || name.length > MAX_NAME_LENGTH) {
    return jsonResponse({ error: 'Invalid point name' }, 400, origin);
  }
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    return jsonResponse({ error: 'Invalid coordinates' }, 400, origin);
  }
  if (!captchaToken) {
    return jsonResponse({ error: 'Captcha token required' }, 400, origin);
  }

  const clientIp = getClientIp(req);
  const captchaOk = await verifyTurnstile(captchaToken, clientIp, turnstileSecret);
  if (!captchaOk) {
    return jsonResponse({ error: 'Captcha verification failed' }, 403, origin);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Rate limit: max 3 submissions per IP in the last 24 hours
  const ipHash = await sha256Hex(clientIp);
  const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count, error: countError } = await supabase
    .from('rate_limits')
    .select('id', { count: 'exact', head: true })
    .eq('ip_hash', ipHash)
    .gte('created_at', sinceIso);

  if (countError) {
    console.error('Rate limit query error:', countError);
    return jsonResponse({ error: 'Internal error' }, 500, origin);
  }
  if ((count ?? 0) >= MAX_SUBMISSIONS_PER_24H) {
    return jsonResponse({ error: 'Rate limit exceeded (max 3 per 24h)' }, 429, origin);
  }

  // Optional photo upload
  let photoPath: string | null = null;
  if (photoEntry instanceof File && photoEntry.size > 0) {
    const ext = ALLOWED_PHOTO_TYPES[photoEntry.type];
    if (!ext) {
      return jsonResponse({ error: 'Unsupported photo type' }, 400, origin);
    }
    if (photoEntry.size > MAX_PHOTO_SIZE) {
      return jsonResponse({ error: 'Photo too large (max 3 MB)' }, 400, origin);
    }
    const fileName = `${crypto.randomUUID()}.${ext}`;
    const bytes = new Uint8Array(await photoEntry.arrayBuffer());
    const { error: uploadError } = await supabase.storage
      .from('point-photos')
      .upload(fileName, bytes, { upsert: false, contentType: photoEntry.type });
    if (uploadError) {
      console.error('Storage upload error:', uploadError);
      return jsonResponse({ error: 'Photo upload failed' }, 500, origin);
    }
    photoPath = fileName;
  }

  const { data: inserted, error: insertError } = await supabase
    .from('submitted_points')
    .insert([{ name, lat, lng, photo_path: photoPath, status: 'pending' }])
    .select('id')
    .single();

  if (insertError) {
    console.error('Insert submitted_points error:', insertError);
    if (photoPath) {
      await supabase.storage.from('point-photos').remove([photoPath]);
    }
    return jsonResponse({ error: 'Failed to save submission' }, 500, origin);
  }

  const { error: rlInsertError } = await supabase
    .from('rate_limits')
    .insert([{ ip_hash: ipHash }]);
  if (rlInsertError) {
    console.error('Insert rate_limits error:', rlInsertError);
  }

  return jsonResponse({ ok: true, id: inserted?.id ?? null }, 201, origin);
});
