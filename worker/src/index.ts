export interface Env {
  MEDIA_BUCKET: R2Bucket;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  LIVEKIT_API_KEY?: string;
  LIVEKIT_API_SECRET?: string;
  LIVEKIT_URL?: string;
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      return Response.json(
        {
          ok: true,
          service: 'slixer-backend',
          r2Configured: Boolean(env.MEDIA_BUCKET),
          supabaseConfigured: Boolean(env.SUPABASE_URL),
          livekitConfigured: Boolean(env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET),
        },
        { headers: corsHeaders }
      );
    }

    if (url.pathname === '/api/upload' && request.method === 'POST') {
      const formData = await request.formData();
      const file = formData.get('file') as File | null;
      const folder = (formData.get('folder') as string) || 'attachments';
      if (!file) {
        return Response.json({ error: 'Missing file' }, { status: 400, headers: corsHeaders });
      }
      const key = `${folder}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      await env.MEDIA_BUCKET.put(key, await file.arrayBuffer(), {
        httpMetadata: { contentType: file.type },
      });
      return Response.json({ key, url: `/api/media/${key}` }, { headers: corsHeaders });
    }

    if (url.pathname.startsWith('/api/media/') && request.method === 'GET') {
      const key = url.pathname.replace('/api/media/', '');
      const obj = await env.MEDIA_BUCKET.get(key);
      if (!obj) return new Response('Not found', { status: 404, headers: corsHeaders });
      return new Response(obj.body, {
        headers: {
          ...corsHeaders,
          'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream',
          'Cache-Control': 'public, max-age=31536000',
        },
      });
    }

    return Response.json({ error: 'Not found' }, { status: 404, headers: corsHeaders });
  },
};
