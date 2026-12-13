import { supabase } from './supabase';

const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
type ApiReplyPreview = { id: string; sender: string; username?: string; avatarUrl?: string | null; content: string };
type ApiMessage = { id: string; conversationId: string; senderId: string; senderName: string; senderUsername: string; avatarUrl?: string | null; content: string; createdAt: string; clientRequestId?: string; replyToId?: string | null; replyPreview?: ApiReplyPreview | string | null };
export type GeneralAccountSettings = { theme: 'discord-grey' | 'amoled-black' | 'light-mode' | 'gta-vi'; replyHighlight: string };

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!supabase) throw new Error('Sign in to use chat.');
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error('Your session expired. Sign in again.');
  const isGet = !init.method || init.method.toUpperCase() === 'GET';
  const maxAttempts = isGet ? 3 : 1;
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const response = await fetch(`${apiBase}/api/v1${path}`, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
          ...init.headers,
        },
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || `Chat request failed (${response.status})`);
      return body as T;
    } catch (err) {
      lastError = err;
      const isNetworkError = err instanceof TypeError;
      if (!isGet || !isNetworkError || attempt === maxAttempts - 1) throw err;
      await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
    }
  }
  throw lastError;
}

export const chatApi = {
  profile: () => request<{ profile: { id: string; auth_user_id: string; username: string; display_name: string; pronouns?: string | null; avatar_url: string | null; banner_url?: string | null; iiser_campus?: string | null; department?: string | null; batch_year?: string | null; bio?: string | null; status?: string | null } }>('/general/profile'),
  saveProfile: (profile: { username: string; displayName: string; pronouns?: string; avatarUrl?: string | null; bannerUrl?: string | null; campus?: string; department?: string; batchYear?: string; bio?: string; status?: string }) =>
    request<{ profile: { id: string; auth_user_id: string; username: string; display_name: string; pronouns?: string | null; avatar_url: string | null; banner_url?: string | null; iiser_campus?: string | null; department?: string | null; batch_year?: string | null; bio?: string | null; status?: string | null } }>('/general/profile', { method: 'PUT', body: JSON.stringify(profile) }),
  accountSettings: () => request<{ settings: GeneralAccountSettings }>('/general/settings'),
  saveAccountSettings: (settings: Partial<GeneralAccountSettings>) =>
    request<{ settings: GeneralAccountSettings }>('/general/settings', { method: 'PUT', body: JSON.stringify(settings) }),
  searchUsers: (query: string) => request<{ users: Array<{ generalId: string; authUserId?: string; username: string; displayName: string; avatarUrl: string | null; bannerUrl?: string | null }> }>(`/general/users?q=${encodeURIComponent(query)}`),
  conversations: () => request<{ conversations: Array<{ id: string; title: string; subtitle: string; avatarUrl: string | null; bannerUrl?: string | null; memberIds: string[]; lastMessage: { id: string; conversationId: string; senderId: string; senderName: string; senderUsername: string; content: string; createdAt: string } | null }> }>('/messages/conversations'),
  openDm: (userId: string) => request<{ conversation: { id: string; title: string; subtitle: string; avatarUrl: string | null; bannerUrl?: string | null; memberIds: string[]; lastMessage: null } }>(`/messages/direct/${encodeURIComponent(userId)}`, { method: 'POST' }),
  messages: (conversationId: string) => request<{ messages: ApiMessage[] }>(`/messages/conversations/${encodeURIComponent(conversationId)}/messages`),
  sendMessage: (conversationId: string, content: string, clientRequestId?: string, replyToId?: string | null, replyPreview?: ApiReplyPreview | null) => request<{ message: ApiMessage }>(`/messages/conversations/${encodeURIComponent(conversationId)}/messages`, { method: 'POST', body: JSON.stringify({ content, clientRequestId, replyToId: replyToId ?? null, replyPreview: replyPreview ?? null }) }),
  servers: () => request<{ servers: Array<{ id: string; name: string; memberCount: number; channels: Array<{ id: string; name: string }> }> }>('/servers'),
  discoverServers: (query = '') => request<{ servers: Array<{ id: string; name: string; memberCount: number; channels: Array<{ id: string; name: string }> }> }>(`/servers/discover?q=${encodeURIComponent(query)}`),
  joinServer: (serverId: string) => request<{ server: { id: string; name: string; memberCount: number; channels: Array<{ id: string; name: string }> } }>(`/servers/${encodeURIComponent(serverId)}/join`, { method: 'POST' }),
  createServer: (name: string) => request<{ server: { id: string; name: string; memberCount: number; channels: Array<{ id: string; name: string }> } }>('/servers', { method: 'POST', body: JSON.stringify({ name }) }),
  createChannel: (serverId: string, name: string) => request<{ channel: { id: string; name: string } }>(`/servers/${encodeURIComponent(serverId)}/channels`, { method: 'POST', body: JSON.stringify({ name }) }),
  channelMessages: (channelId: string) => request<{ messages: ApiMessage[] }>(`/servers/channels/${encodeURIComponent(channelId)}/messages`),
  sendChannelMessage: (channelId: string, content: string, clientRequestId?: string, replyToId?: string | null, replyPreview?: ApiReplyPreview | null) => request<{ message: ApiMessage }>(`/servers/channels/${encodeURIComponent(channelId)}/messages`, { method: 'POST', body: JSON.stringify({ content, clientRequestId, replyToId: replyToId ?? null, replyPreview: replyPreview ?? null }) }),
  globalMessages: () => request<{ messages: ApiMessage[] }>('/global/messages'),
  sendGlobalMessage: (content: string, clientRequestId?: string) => request<{ message: ApiMessage }>('/global/messages', { method: 'POST', body: JSON.stringify({ content, clientRequestId }) }),
  startCall: (conversationId: string, mode: 'voice' | 'video') => request<{ call: CallInvite }>('/calls', { method: 'POST', body: JSON.stringify({ conversationId, mode }) }),
  updateCall: (callId: string, action: 'accept' | 'decline' | 'end') => request<{ call: CallInvite }>(`/calls/${encodeURIComponent(callId)}/${action}`, { method: 'POST' }),
  activeCalls: () => request<{ calls: CallInvite[] }>('/calls/active'),
  liveKitToken: async (callId: string) => {
    if (!supabase) throw new Error('Sign in to call.');
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) throw new Error('Your session expired. Sign in again.');
    const response = await fetch(`${apiBase}/api/livekit/token`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ callId }) });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || `Call request failed (${response.status})`);
    return body as { token: string; url: string };
  },
  socketUrl: async () => {
    if (!supabase) throw new Error('Sign in to use chat.');
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) throw new Error('Your session expired.');
    const base = new URL(apiBase || window.location.origin, window.location.origin);
    base.protocol = base.protocol === 'https:' ? 'wss:' : 'ws:';
    base.pathname = '/api/v1/realtime';
    base.search = `?token=${encodeURIComponent(session.access_token)}`;
    return base.toString();
  },
};

export type CallInvite = { id: string; conversationId: string; room?: string; mode: 'voice' | 'video'; status: 'ringing' | 'active' | 'declined' | 'ended' | 'missed' | 'failed'; callerId?: string; callerName?: string; callerUsername?: string; callerAvatarUrl?: string | null; participantIds?: string[]; createdAt?: string; expiresAt?: string };
