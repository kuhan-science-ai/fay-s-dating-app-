export interface Env {
  MEDIA_BUCKET?: R2Bucket;
  CHAT_HUB: DurableObjectNamespace;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  LIVEKIT_API_KEY?: string;
  LIVEKIT_API_SECRET?: string;
  LIVEKIT_URL?: string;
  FCM_SERVER_KEY?: string;
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: corsHeaders });
type Profile = { id: string; auth_user_id: string; username: string; display_name: string; avatar_url: string | null; banner_url?: string | null };
type User = { id: string; email?: string; user_metadata?: Record<string, unknown> };
type AccountSettings = { theme: 'discord-grey' | 'amoled-black' | 'light-mode' | 'gta-vi'; replyHighlight: string };
const DEFAULT_ACCOUNT_SETTINGS: AccountSettings = { theme: 'discord-grey', replyHighlight: '#5865f2' };
const ACCOUNT_THEMES = new Set<AccountSettings['theme']>(['discord-grey', 'amoled-black', 'light-mode', 'gta-vi']);

class ChatError extends Error { constructor(public status: number, message: string) { super(message); } }

async function supabaseRequest<T>(env: Env, path: string, init: RequestInit = {}): Promise<T> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) throw new ChatError(503, 'Chat storage is not configured.');
  const response = await fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const body = await response.text();
  if (!response.ok) {
    let reason = 'Database request failed.';
    try { const parsed = JSON.parse(body); reason = `${parsed.message || reason} ${parsed.details || ''}`; } catch { /* leave generic */ }
    throw new ChatError(500, reason);
  }
  return (body ? JSON.parse(body) : []) as T;
}

async function requireUser(request: Request, env: Env): Promise<User> {
  const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) throw new ChatError(401, 'Sign in to continue.');
  const response = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new ChatError(401, 'Your session is invalid. Sign in again.');
  return await response.json() as User;
}

async function profileFor(env: Env, user: User): Promise<Profile> {
  const rows = await supabaseRequest<Profile[]>(env, `general_profiles?auth_user_id=eq.${encodeURIComponent(user.id)}&select=*`);
  if (!rows[0]) throw new ChatError(409, 'Choose and save your username before opening chat.');
  return rows[0];
}

async function one<T>(env: Env, table: string, query: string): Promise<T> {
  const rows = await supabaseRequest<T[]>(env, `${table}?${query}&limit=1`);
  if (!rows[0]) throw new ChatError(404, 'Not found.');
  return rows[0];
}

async function isConversationMember(env: Env, conversationId: string, profileId: string) {
  const rows = await supabaseRequest<Array<{ profile_id: string }>>(env,
    `general_conversation_members?conversation_id=eq.${encodeURIComponent(conversationId)}&profile_id=eq.${encodeURIComponent(profileId)}&select=profile_id`);
  if (!rows.length) throw new ChatError(403, 'You are not a member of this conversation.');
  return rows;
}

async function isServerMember(env: Env, serverId: string, profileId: string) {
  const rows = await supabaseRequest<Array<{ profile_id: string; role: string }>>(env,
    `general_server_members?server_id=eq.${encodeURIComponent(serverId)}&profile_id=eq.${encodeURIComponent(profileId)}&select=profile_id,role`);
  if (!rows.length) throw new ChatError(403, 'Join this server to access it.');
  return rows[0];
}

async function publish(env: Env, users: string[], event: Record<string, unknown>) {
  const id = env.CHAT_HUB.idFromName('chat');
  await env.CHAT_HUB.get(id).fetch('https://chat-hub/publish', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ users, event }),
  }).catch(() => {});
}

function messageView(row: Record<string, any>) {
  const profile = Array.isArray(row.profile) ? row.profile[0] : row.profile;
  return {
    id: row.id, conversationId: row.conversation_id || row.channel_id, senderId: row.sender_id,
    senderName: profile?.display_name || 'Member', senderUsername: profile?.username || '', avatarUrl: profile?.avatar_url || null,
    content: row.content, createdAt: row.created_at,
    replyToId: row.reply_to_id ?? null,
    replyPreview: row.reply_preview ?? null,
  };
}

async function handleChat(request: Request, env: Env): Promise<Response> {
  const user = await requireUser(request, env);
  const me = await profileFor(env, user);
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api\/v1/, '');

  if (path === '/general/profile' && request.method === 'PUT') {
    const body = await request.json() as { username?: string; displayName?: string; pronouns?: string; avatarUrl?: string | null; bannerUrl?: string | null; campus?: string; department?: string; batchYear?: string; bio?: string; status?: string };
    const username = (body.username || '').trim().replace(/^@+/, '').toLowerCase();
    const displayName = (body.displayName || '').trim().slice(0, 64);
    if (!/^[a-z0-9_]{3,24}$/.test(username) || !displayName) throw new ChatError(400, 'Enter a valid username and display name.');
    const updates = {
      username, display_name: displayName, pronouns: (body.pronouns || 'Prefer not to say').trim().slice(0, 32),
      avatar_url: body.avatarUrl || null, banner_url: body.bannerUrl || null,
      iiser_campus: (body.campus || '').trim().slice(0, 100), department: (body.department || '').trim().slice(0, 100),
      batch_year: (body.batchYear || '').trim().slice(0, 40), bio: (body.bio || '').trim().slice(0, 500),
      status: ['online', 'idle', 'dnd', 'offline'].includes(body.status || '') ? body.status : 'online',
    };
    const existing = await supabaseRequest<Profile[]>(env, `general_profiles?auth_user_id=eq.${encodeURIComponent(user.id)}&select=id`);
    if (existing[0]) {
      const rows = await supabaseRequest<Profile[]>(env, `general_profiles?id=eq.${existing[0].id}&select=*`, {
        method: 'PATCH', headers: { Prefer: 'return=representation' },
        body: JSON.stringify(updates),
      });
      await publish(env, ['*'], { event: 'profile.updated', profile: rows[0] });
      return json({ profile: rows[0] });
    }
    try {
      const rows = await supabaseRequest<Profile[]>(env, 'general_profiles?select=*', {
        method: 'POST', headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ auth_user_id: user.id, ...updates }),
      });
      await publish(env, ['*'], { event: 'profile.updated', profile: rows[0] });
      return json({ profile: rows[0] }, 201);
    } catch (error) {
      if (error instanceof ChatError && /duplicate key|unique constraint/i.test(error.message)) throw new ChatError(409, 'That username is already in use. Choose another.');
      throw error;
    }
  }

  if (path === '/calls' && request.method === 'POST') {
    const body = await request.json() as { conversationId?: string; mode?: 'voice' | 'video' };
    const conversationId = body.conversationId || '';
    if (!/^[0-9a-f-]{36}$/i.test(conversationId) || !['voice', 'video'].includes(body.mode || '')) throw new ChatError(400, 'Choose a valid direct conversation and call type.');
    const members = await supabaseRequest<Array<{ profile_id: string; general_profiles: Profile & { auth_user_id: string } }>>(env,
      `general_conversation_members?conversation_id=eq.${encodeURIComponent(conversationId)}&select=profile_id,general_profiles(id,auth_user_id,username,display_name,avatar_url)`);
    const mine = members.find((member) => member.profile_id === me.id);
    if (!mine) throw new ChatError(403, 'You are not a member of this conversation.');
    const peers = members.filter((member) => member.profile_id !== me.id);
    if (!peers.length) throw new ChatError(400, 'This conversation has no other participants.');
    const callId = crypto.randomUUID();
    const room = `slixer-${callId}`;
    const now = new Date().toISOString();
    const invite = { id: callId, conversationId, room, mode: body.mode, status: 'ringing', callerId: user.id, callerName: me.display_name, callerUsername: me.username, callerAvatarUrl: me.avatar_url, participantIds: [user.id, ...peers.map((p) => p.general_profiles.auth_user_id)], createdAt: now, expiresAt: new Date(Date.now() + 60_000).toISOString() };
    await supabaseRequest(env, 'general_calls', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ id: callId, conversation_id: conversationId, room, mode: body.mode, status: 'ringing', caller_id: user.id, participant_ids: invite.participantIds, created_at: now, expires_at: invite.expiresAt }) });
    await publish(env, invite.participantIds, { event: 'call.invitation', call: invite });
    return json({ call: invite }, 201);
  }

  if (path.startsWith('/calls/') && path !== '/calls/active' && request.method === 'POST') {
    const [, , callId, action] = path.split('/');
    if (!/^[0-9a-f-]{36}$/i.test(callId || '') || !['accept', 'decline', 'end'].includes(action || '')) throw new ChatError(404, 'Call action not found.');
    const call = await one<Record<string, any>>(env, 'general_calls', `id=eq.${encodeURIComponent(callId)}&select=*`);
    const participants = call.participant_ids as string[];
    if (!participants.includes(user.id)) throw new ChatError(403, 'You are not invited to this call.');
    if (new Date(call.expires_at).getTime() < Date.now() && call.status === 'ringing') throw new ChatError(410, 'This call invitation expired.');
    if (call.status === 'ended' || call.status === 'declined') throw new ChatError(410, 'This call has already ended.');
    if (action === 'accept' && call.caller_id === user.id) throw new ChatError(409, 'Wait for another participant to accept the call.');
    if (action === 'accept' && call.status !== 'ringing' && call.status !== 'active') throw new ChatError(409, 'This call cannot be accepted.');
    if (action === 'decline' && call.status !== 'ringing') throw new ChatError(409, 'Only a ringing call can be declined.');
    const status = action === 'accept' ? 'active' : action === 'decline' ? 'declined' : 'ended';
    const changed = await supabaseRequest<Array<Record<string, unknown>>>(env, `general_calls?id=eq.${encodeURIComponent(callId)}&status=eq.${encodeURIComponent(call.status)}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ status, updated_at: new Date().toISOString() }) });
    if (!changed.length) throw new ChatError(409, 'The call state changed. Refresh and try again.');
    const updated = { id: call.id, conversationId: call.conversation_id, room: call.room, mode: call.mode, status, callerId: call.caller_id, participantIds: participants, createdAt: call.created_at, expiresAt: call.expires_at };
    await publish(env, participants, { event: 'call.updated', call: updated });
    return json({ call: updated });
  }

  if (path === '/calls/active' && request.method === 'GET') {
    const rows = await supabaseRequest<Array<Record<string, any>>>(env, `general_calls?status=eq.active&participant_ids=cs.{${user.id}}&select=*&order=created_at.desc&limit=20`);
    return json({ calls: rows });
  }
  if (path === '/general/profile' && request.method === 'GET') return json({ profile: me });

  if (path === '/general/settings' && request.method === 'GET') {
    const saved = user.user_metadata?.slixer_settings;
    return json({ settings: { ...DEFAULT_ACCOUNT_SETTINGS, ...(saved && typeof saved === 'object' ? saved : {}) } });
  }

  if (path === '/general/settings' && request.method === 'PUT') {
    const body = await request.json() as Partial<AccountSettings>;
    const saved = user.user_metadata?.slixer_settings;
    const current = { ...DEFAULT_ACCOUNT_SETTINGS, ...(saved && typeof saved === 'object' ? saved : {}) };
    const theme = body.theme && ACCOUNT_THEMES.has(body.theme) ? body.theme : current.theme;
    const replyHighlight = typeof body.replyHighlight === 'string' && /^#[0-9a-f]{6}$/i.test(body.replyHighlight)
      ? body.replyHighlight.toLowerCase()
      : current.replyHighlight;
    const settings: AccountSettings = { theme, replyHighlight };
    const response = await fetch(`${env.SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(user.id)}`, {
      method: 'PUT',
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY!,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY!}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ user_metadata: { ...(user.user_metadata || {}), slixer_settings: settings } }),
    });
    if (!response.ok) throw new ChatError(502, 'Account settings could not be saved. Please try again.');
    await publish(env, [user.id], { event: 'account.settings.updated', settings });
    return json({ settings });
  }

  if (path === '/general/users' && request.method === 'GET') {
    const q = (url.searchParams.get('q') || '').trim().replace(/[,*()]/g, '').slice(0, 48);
    if (q.length < 2) return json({ users: [] });
    const term = encodeURIComponent(`*${q}*`);
    const rows = await supabaseRequest<Profile[]>(env,
      `general_profiles?or=(username.ilike.${term},display_name.ilike.${term})&id=neq.${me.id}&select=id,auth_user_id,username,display_name,avatar_url,banner_url&limit=25`);
    return json({ users: rows.map((p) => ({ generalId: p.id, authUserId: p.auth_user_id, username: p.username, displayName: p.display_name, avatarUrl: p.avatar_url, bannerUrl: p.banner_url || null })) });
  }

  if (path === '/global/messages') {
    if (request.method === 'GET') {
      const rows = await supabaseRequest<Array<Record<string, any>>>(env,
        'general_global_chat?select=id,sender_id,content,created_at,profile:general_profiles(username,display_name,avatar_url)&order=created_at.asc&limit=200');
      return json({ messages: rows.map((row) => {
        const profile = Array.isArray(row.profile) ? row.profile[0] : row.profile;
        return { id: row.id, conversationId: 'global', senderId: row.sender_id, senderName: profile?.display_name || 'Member', senderUsername: profile?.username || '', avatarUrl: profile?.avatar_url || null, content: row.content, createdAt: row.created_at };
      }) });
    }
    if (request.method === 'POST') {
      const body = await request.json() as { content?: string; clientRequestId?: string };
      const content = (body.content || '').trim();
      if (!content || content.length > 4000) throw new ChatError(400, 'Messages must be 1–4000 characters.');
      const [row] = await supabaseRequest<Array<Record<string, any>>>(env,
        'general_global_chat?select=id,sender_id,content,created_at', {
          method: 'POST', headers: { Prefer: 'return=representation' },
          body: JSON.stringify({ sender_id: me.id, content }),
        });
      const message = { id: row.id, conversationId: 'global', senderId: row.sender_id, senderName: me.display_name, senderUsername: me.username, avatarUrl: me.avatar_url, content: row.content, createdAt: row.created_at, clientRequestId: body.clientRequestId };
      const profiles = await supabaseRequest<Array<{ auth_user_id: string }>>(env, 'general_profiles?select=auth_user_id');
      await publish(env, profiles.map((profile) => profile.auth_user_id).filter(Boolean), { event: 'message.new', message, clientRequestId: body.clientRequestId });
      return json({ message }, 201);
    }
  }

  if (path === '/messages/conversations' && request.method === 'GET') {
    const members = await supabaseRequest<Array<{ conversation_id: string }>>(env,
      `general_conversation_members?profile_id=eq.${me.id}&select=conversation_id`);
    const ids = members.map((m) => m.conversation_id);
    if (!ids.length) return json({ conversations: [] });
    const conversations = await supabaseRequest<Array<Record<string, any>>>(env,
      `general_conversations?id=in.(${ids.join(',')})&type=eq.dm&select=id,type,title,created_at,general_conversation_members(profile_id,general_profiles(id,auth_user_id,username,display_name,avatar_url,banner_url))&order=created_at.desc&limit=1000`);
    const result = conversations.map((c) => {
      const people = (c.general_conversation_members || []).map((m: any) => m.general_profiles).filter(Boolean);
      const peer = people.find((p: Profile) => p.auth_user_id !== user.id) || me;
      return { id: c.id, title: peer.display_name, subtitle: `@${peer.username}`, avatarUrl: peer.avatar_url, bannerUrl: peer.banner_url || null, memberIds: people.map((p: Profile) => p.auth_user_id), lastMessage: null };
    }).sort((a, b) => (b.lastMessage?.createdAt || '').localeCompare(a.lastMessage?.createdAt || ''));
    return json({ conversations: result });
  }

  const directMatch = path.match(/^\/messages\/direct\/([^/]+)$/);
  if (directMatch && request.method === 'POST') {
    const peer = await one<Profile>(env, 'general_profiles', `id=eq.${encodeURIComponent(directMatch[1])}&select=*`);
    if (peer.id === me.id) throw new ChatError(400, 'You cannot message yourself.');
    const memberships = await supabaseRequest<Array<{ conversation_id: string }>>(env,
      `general_conversation_members?profile_id=eq.${me.id}&select=conversation_id`);
    const ids = memberships.map((r) => r.conversation_id);
    let existing: Array<{ id: string }> = [];
    if (ids.length) existing = await supabaseRequest(env,
      `general_conversations?id=in.(${ids.join(',')})&type=eq.dm&select=id,general_conversation_members!inner(profile_id)&general_conversation_members.profile_id=eq.${peer.id}`);
    let conversationId = existing[0]?.id;
    if (!conversationId) {
      const [conv] = await supabaseRequest<Array<{ id: string }>>(env, 'general_conversations?select=id', {
        method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ type: 'dm' }),
      });
      conversationId = conv.id;
      await supabaseRequest(env, 'general_conversation_members', {
        method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ conversation_id: conversationId, profile_id: me.id }, { conversation_id: conversationId, profile_id: peer.id }]),
      });
      await publish(env, [user.id], { event: 'conversation.created', conversation: { id: conversationId, title: peer.display_name, subtitle: `@${peer.username}`, avatarUrl: peer.avatar_url, bannerUrl: peer.banner_url || null, memberIds: [user.id, peer.auth_user_id], lastMessage: null } });
      await publish(env, [peer.auth_user_id], { event: 'conversation.created', conversation: { id: conversationId, title: me.display_name, subtitle: `@${me.username}`, avatarUrl: me.avatar_url, bannerUrl: me.banner_url || null, memberIds: [user.id, peer.auth_user_id], lastMessage: null } });
    }
    return json({ conversation: { id: conversationId, title: peer.display_name, subtitle: `@${peer.username}`, avatarUrl: peer.avatar_url, bannerUrl: peer.banner_url || null, memberIds: [user.id, peer.auth_user_id], lastMessage: null } });
  }

  const dmMessages = path.match(/^\/messages\/conversations\/([^/]+)\/messages$/);
  if (dmMessages) {
    const conversationId = decodeURIComponent(dmMessages[1]);
    await isConversationMember(env, conversationId, me.id);
    if (request.method === 'GET') {
      const rows = await supabaseRequest<Array<Record<string, any>>>(env,
        `general_messages?conversation_id=eq.${conversationId}&select=id,conversation_id,sender_id,content,created_at,reply_to_id,reply_preview&order=created_at.asc&limit=200`);
      const senderIds = [...new Set(rows.map((row) => row.sender_id).filter(Boolean))];
      const profiles = senderIds.length
        ? await supabaseRequest<Array<Profile>>(env,
          `general_profiles?id=in.(${senderIds.join(',')})&select=id,username,display_name,avatar_url`)
        : [];
      const profilesById = new Map(profiles.map((profile) => [profile.id, profile]));
      return json({ messages: rows.map((row) => messageView({ ...row, profile: profilesById.get(row.sender_id) })) });
    }
    if (request.method === 'POST') {
      const body = await request.json() as { content?: string; clientRequestId?: string; replyToId?: string | null; replyPreview?: Record<string, any> | null };
      const content = (body.content || '').trim();
      if (!content || content.length > 4000) throw new ChatError(400, 'Messages must be 1–4000 characters.');
      const [row] = await supabaseRequest<Array<Record<string, any>>>(env,
        'general_messages?select=id,conversation_id,sender_id,content,created_at,reply_to_id,reply_preview,profile:general_profiles(username,display_name,avatar_url)', {
          method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ conversation_id: conversationId, sender_id: me.id, content, reply_to_id: body.replyToId ?? null, reply_preview: body.replyPreview ?? null }),
        });
      const message = { ...messageView({ ...row, profile: { username: me.username, display_name: me.display_name, avatar_url: me.avatar_url } }), clientRequestId: body.clientRequestId };
      const members = await supabaseRequest<Array<{ profile_id: string; general_profiles: { auth_user_id: string } | null }>>(env,
        `general_conversation_members?conversation_id=eq.${conversationId}&select=profile_id,general_profiles(auth_user_id)`);
      await publish(env, members.map((m) => m.general_profiles?.auth_user_id).filter(Boolean) as string[], { event: 'message.new', message, clientRequestId: body.clientRequestId });
      return json({ message }, 201);
    }
  }

  if (path === '/servers' && request.method === 'GET') {
    const memberships = await supabaseRequest<Array<{ server_id: string }>>(env, `general_server_members?profile_id=eq.${me.id}&select=server_id`);
    const ids = memberships.map((m) => m.server_id);
    if (!ids.length) return json({ servers: [] });
    const rows = await supabaseRequest<Array<Record<string, any>>>(env,
      `general_servers?id=in.(${ids.join(',')})&select=id,name,general_server_members(profile_id),general_server_channels(id,name)&order=created_at.asc`);
    return json({ servers: rows.map((s) => ({ id: s.id, name: s.name, memberCount: s.general_server_members.length, channels: s.general_server_channels })) });
  }
  if (path === '/servers' && request.method === 'POST') {
    const body = await request.json() as { name?: string };
    const name = (body.name || '').trim();
    if (name.length < 2 || name.length > 64) throw new ChatError(400, 'Server names must be 2–64 characters.');
    const [server] = await supabaseRequest<Array<{ id: string; name: string }>>(env, 'general_servers?select=id,name', {
      method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ name, owner_id: me.id }),
    });
    await supabaseRequest(env, 'general_server_members', { method: 'POST', body: JSON.stringify({ server_id: server.id, profile_id: me.id, role: 'owner' }) });
    const [channel] = await supabaseRequest<Array<{ id: string; name: string }>>(env, 'general_server_channels?select=id,name', {
      method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ server_id: server.id, name: 'general' }),
    });
    return json({ server: { ...server, memberCount: 1, channels: [channel] } }, 201);
  }
  if (path === '/servers/discover' && request.method === 'GET') {
    const q = (url.searchParams.get('q') || '').trim().replace(/[,*()]/g, '').slice(0, 48);
    const filter = q ? `&name=ilike.${encodeURIComponent(`*${q}*`)}` : '';
    const rows = await supabaseRequest<Array<Record<string, any>>>(env,
      `general_servers?select=id,name,general_server_members(profile_id),general_server_channels(id,name)&order=created_at.desc&limit=30${filter}`);
    return json({ servers: rows.map((s) => ({ id: s.id, name: s.name, memberCount: s.general_server_members.length, channels: s.general_server_channels })) });
  }
  const joinMatch = path.match(/^\/servers\/([^/]+)\/join$/);
  if (joinMatch && request.method === 'POST') {
    const serverId = decodeURIComponent(joinMatch[1]);
    const existing = await supabaseRequest<Array<{ profile_id: string }>>(env,
      `general_server_members?server_id=eq.${encodeURIComponent(serverId)}&profile_id=eq.${me.id}&select=profile_id`);
    if (!existing.length) {
      await supabaseRequest(env, 'general_server_members', { method: 'POST', body: JSON.stringify({ server_id: serverId, profile_id: me.id, role: 'member' }) });
    }
    const server = await one<{ id: string; name: string }>(env, 'general_servers', `id=eq.${encodeURIComponent(serverId)}&select=id,name`);
    const channels = await supabaseRequest<Array<{ id: string; name: string }>>(env,
      `general_server_channels?server_id=eq.${encodeURIComponent(serverId)}&select=id,name&order=created_at.asc`);
    const count = await supabaseRequest<Array<{ profile_id: string }>>(env,
      `general_server_members?server_id=eq.${encodeURIComponent(serverId)}&select=profile_id`);
    return json({ server: { ...server, memberCount: count.length, channels } });
  }

  const channelsMatch = path.match(/^\/servers\/([^/]+)\/channels$/);
  if (channelsMatch) {
    const serverId = decodeURIComponent(channelsMatch[1]);
    const membership = await isServerMember(env, serverId, me.id);
    if (request.method === 'GET') {
      const channels = await supabaseRequest<Array<{ id: string; name: string }>>(env, `general_server_channels?server_id=eq.${serverId}&select=id,name&order=created_at.asc`);
      return json({ channels });
    }
    if (request.method === 'POST') {
      if (membership.role !== 'owner') throw new ChatError(403, 'Only the server owner can add channels.');
      const body = await request.json() as { name?: string };
      const name = (body.name || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 64);
      if (!name) throw new ChatError(400, 'Enter a channel name.');
      const [channel] = await supabaseRequest<Array<{ id: string; name: string }>>(env, 'general_server_channels?select=id,name', {
        method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ server_id: serverId, name }),
      });
      return json({ channel }, 201);
    }
  }

  const serverMsgs = path.match(/^\/servers\/channels\/([^/]+)\/messages$/);
  if (serverMsgs) {
    const channelId = decodeURIComponent(serverMsgs[1]);
    const channel = await one<{ id: string; server_id: string }>(env, 'general_server_channels', `id=eq.${encodeURIComponent(channelId)}&select=*`);
    await isServerMember(env, channel.server_id, me.id);
    if (request.method === 'GET') {
      const rows = await supabaseRequest<Array<Record<string, any>>>(env,
        `general_server_messages?channel_id=eq.${channelId}&select=id,channel_id,sender_id,content,created_at,reply_to_id,reply_preview,profile:general_profiles(username,display_name,avatar_url)&order=created_at.asc&limit=200`);
      return json({ messages: rows.map(messageView) });
    }
    if (request.method === 'POST') {
      const body = await request.json() as { content?: string; clientRequestId?: string; replyToId?: string | null; replyPreview?: Record<string, any> | null };
      const content = (body.content || '').trim();
      if (!content || content.length > 4000) throw new ChatError(400, 'Messages must be 1–4000 characters.');
      const [row] = await supabaseRequest<Array<Record<string, any>>>(env,
        'general_server_messages?select=id,channel_id,sender_id,content,created_at,reply_to_id,reply_preview,profile:general_profiles(username,display_name,avatar_url)', {
          method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ channel_id: channelId, sender_id: me.id, content, reply_to_id: body.replyToId ?? null, reply_preview: body.replyPreview ?? null }),
        });
      const message = { ...messageView({ ...row, profile: { username: me.username, display_name: me.display_name, avatar_url: me.avatar_url } }), clientRequestId: body.clientRequestId };
      const members = await supabaseRequest<Array<{ general_profiles: { auth_user_id: string } | null }>>(env,
        `general_server_members?server_id=eq.${channel.server_id}&select=general_profiles(auth_user_id)`);
      await publish(env, members.map((m) => m.general_profiles?.auth_user_id).filter(Boolean) as string[], { event: 'message.new', message, clientRequestId: body.clientRequestId });
      return json({ message }, 201);
    }
  }
  throw new ChatError(404, 'Chat route not found.');
}

export class ChatHub {
  private sockets = new Map<WebSocket, string>();
  constructor(private ctx: DurableObjectState) {
    for (const socket of ctx.getWebSockets()) {
      const attachment = socket.deserializeAttachment() as { userId?: string } | null;
      if (attachment?.userId) this.sockets.set(socket, attachment.userId);
    }
  }
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/publish' && request.method === 'POST') {
      const body = await request.json() as { users: string[]; event: unknown };
      const broadcastAll = body.users.includes('*');
      const allowed = new Set(body.users);
      const payload = JSON.stringify(body.event);
      for (const [socket, userId] of this.sockets) {
        if (broadcastAll || allowed.has(userId)) { try { socket.send(payload); } catch { this.sockets.delete(socket); } }
      }
      return new Response('ok');
    }
    if (url.pathname === '/connect') {
      const userId = url.searchParams.get('userId');
      if (!userId) return new Response('Unauthorized', { status: 401 });
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ userId });
      this.sockets.set(server, userId);
      return new Response(null, { status: 101, webSocket: client });
    }
    return new Response('Not found', { status: 404 });
  }
  webSocketMessage(socket: WebSocket, message: string | ArrayBuffer) {
    if (message === 'ping' || message === JSON.stringify({ event: 'ping' })) {
      socket.send(JSON.stringify({ event: 'pong' }));
      return;
    }
    if (typeof message !== 'string') return;
    try {
      const data = JSON.parse(message) as {
        event?: string;
        conversationId?: string;
        targetUserId?: string;
        username?: string;
        displayName?: string;
        isTyping?: boolean;
      };
      if (data.event === 'typing' && data.conversationId && data.targetUserId) {
        const senderId = this.sockets.get(socket) || (socket.deserializeAttachment() as { userId?: string } | null)?.userId;
        if (!senderId) return;
        const payload = JSON.stringify({
          event: 'typing',
          conversationId: data.conversationId,
          userId: senderId,
          username: data.username,
          displayName: data.displayName,
          isTyping: Boolean(data.isTyping),
        });
        for (const [s, uid] of this.sockets) {
          if (uid === data.targetUserId) {
            try { s.send(payload); } catch { this.sockets.delete(s); }
          }
        }
      }
    } catch { /* ignore malformed ws messages */ }
  }
  webSocketClose(socket: WebSocket) { this.sockets.delete(socket); }
  webSocketError(socket: WebSocket) { this.sockets.delete(socket); }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
    const url = new URL(request.url);
    try {
      if (url.pathname === '/api/health') return json({ ok: true, service: 'slixer-backend', r2Configured: Boolean(env.MEDIA_BUCKET), supabaseConfigured: Boolean(env.SUPABASE_URL), livekitConfigured: Boolean(env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET), chatRealtimeConfigured: Boolean(env.CHAT_HUB) });
      if (url.pathname === '/api/v1/realtime') {
        if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return json({ error: 'WebSocket upgrade required.' }, 426);
        const token = url.searchParams.get('token');
        if (!token) throw new ChatError(401, 'Sign in to connect.');
        const user = await requireUser(new Request(request.url, { headers: { Authorization: `Bearer ${token}` } }), env);
        const hub = env.CHAT_HUB.get(env.CHAT_HUB.idFromName('chat'));
        return hub.fetch(`https://chat-hub/connect?userId=${encodeURIComponent(user.id)}`, { headers: { Upgrade: 'websocket' } });
      }
      if (url.pathname.startsWith('/api/v1/')) return await handleChat(request, env);
      if (url.pathname.startsWith('/api/media/') && request.method === 'GET') {
        if (!env.MEDIA_BUCKET) return json({ error: 'R2 storage not enabled yet.' }, 501);
        const obj = await env.MEDIA_BUCKET.get(url.pathname.replace('/api/media/', ''));
        if (!obj) return new Response('Not found', { status: 404, headers: corsHeaders });
        return new Response(obj.body, { headers: { ...corsHeaders, 'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream', 'Cache-Control': 'public, max-age=31536000' } });
      }
      if (url.pathname === '/api/upload' && request.method === 'POST') {
        if (!env.MEDIA_BUCKET) return json({ error: 'R2 storage not enabled yet.' }, 501);
        const formData = await request.formData();
        const file = formData.get('file') as File | null;
        const folder = (formData.get('folder') as string) || 'attachments';
        if (!file) return json({ error: 'Missing file.' }, 400);
        const key = `${folder}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        await env.MEDIA_BUCKET.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
        return json({ key, url: `/api/media/${key}` });
      }
      if (url.pathname === '/api/livekit/token' && request.method === 'POST') {
        if (!env.LIVEKIT_API_KEY || !env.LIVEKIT_API_SECRET) return json({ error: 'LiveKit not configured.' }, 500);
        const user = await requireUser(request, env);
        const profile = await profileFor(env, user);
        const body = await request.json().catch(() => ({})) as { callId?: string };
        if (!body.callId || !/^[0-9a-f-]{36}$/i.test(body.callId)) throw new ChatError(400, 'A valid call ID is required.');
        const calls = await supabaseRequest<Array<{ id: string; room: string; participant_ids: string[]; status: string; expires_at: string }>>(env,
          `general_calls?id=eq.${encodeURIComponent(body.callId)}&select=id,room,participant_ids,status,expires_at&limit=1`);
        const call = calls[0];
        if (!call || !call.participant_ids.includes(user.id)) throw new ChatError(403, 'You are not invited to this call.');
        if (call.status !== 'active') throw new ChatError(410, 'This call is no longer active.');
        const room = call.room;
        const now = Math.floor(Date.now() / 1000);
        const encode = (value: unknown) => btoa(JSON.stringify(value)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
        const head = encode({ alg: 'HS256', typ: 'JWT' });
        const payload = encode({ iss: env.LIVEKIT_API_KEY, sub: profile.id, name: profile.display_name, nbf: now, exp: now + 3600, video: { roomJoin: true, room, canPublish: true, canSubscribe: true, canPublishData: true } });
        const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.LIVEKIT_API_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
        const sig = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${head}.${payload}`))))).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
        return json({ token: `${head}.${payload}.${sig}`, url: env.LIVEKIT_URL || '' });
      }
      return json({ error: 'Not found.' }, 404);
    } catch (error) {
      const status = error instanceof ChatError ? error.status : 500;
      return json({ error: error instanceof Error ? error.message : 'Unexpected server error.' }, status);
    }
  },
};
