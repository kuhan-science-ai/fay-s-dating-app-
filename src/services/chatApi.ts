import { supabase } from './supabase';

const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!supabase) throw new Error('Sign in to use chat.');
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error('Your session expired. Sign in again.');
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
}

export const chatApi = {
  profile: () => request<{ profile: { id: string; auth_user_id: string; username: string; display_name: string; pronouns?: string | null; avatar_url: string | null; banner_url?: string | null; iiser_campus?: string | null; department?: string | null; batch_year?: string | null; bio?: string | null; status?: string | null } }>('/general/profile'),
  saveProfile: (profile: { username: string; displayName: string; pronouns?: string; avatarUrl?: string | null; bannerUrl?: string | null; campus?: string; department?: string; batchYear?: string; bio?: string; status?: string }) =>
    request('/general/profile', { method: 'PUT', body: JSON.stringify(profile) }),
  searchUsers: (query: string) => request<{ users: Array<{ generalId: string; username: string; displayName: string; avatarUrl: string | null }> }>(`/general/users?q=${encodeURIComponent(query)}`),
  conversations: () => request<{ conversations: Array<{ id: string; title: string; subtitle: string; avatarUrl: string | null; memberIds: string[]; lastMessage: { id: string; conversationId: string; senderId: string; senderName: string; senderUsername: string; content: string; createdAt: string } | null }> }>('/messages/conversations'),
  openDm: (userId: string) => request<{ conversation: { id: string; title: string; subtitle: string; avatarUrl: string | null; memberIds: string[]; lastMessage: null } }>(`/messages/direct/${encodeURIComponent(userId)}`, { method: 'POST' }),
  messages: (conversationId: string) => request<{ messages: Array<{ id: string; conversationId: string; senderId: string; senderName: string; senderUsername: string; content: string; createdAt: string }> }>(`/messages/conversations/${encodeURIComponent(conversationId)}/messages`),
  sendMessage: (conversationId: string, content: string, clientRequestId?: string) => request<{ message: { id: string; conversationId: string; senderId: string; senderName: string; senderUsername: string; content: string; createdAt: string; clientRequestId?: string } }>(`/messages/conversations/${encodeURIComponent(conversationId)}/messages`, { method: 'POST', body: JSON.stringify({ content, clientRequestId }) }),
  servers: () => request<{ servers: Array<{ id: string; name: string; memberCount: number; channels: Array<{ id: string; name: string }> }> }>('/servers'),
  discoverServers: (query = '') => request<{ servers: Array<{ id: string; name: string; memberCount: number; channels: Array<{ id: string; name: string }> }> }>(`/servers/discover?q=${encodeURIComponent(query)}`),
  joinServer: (serverId: string) => request<{ server: { id: string; name: string; memberCount: number; channels: Array<{ id: string; name: string }> } }>(`/servers/${encodeURIComponent(serverId)}/join`, { method: 'POST' }),
  createServer: (name: string) => request<{ server: { id: string; name: string; memberCount: number; channels: Array<{ id: string; name: string }> } }>('/servers', { method: 'POST', body: JSON.stringify({ name }) }),
  createChannel: (serverId: string, name: string) => request<{ channel: { id: string; name: string } }>(`/servers/${encodeURIComponent(serverId)}/channels`, { method: 'POST', body: JSON.stringify({ name }) }),
  channelMessages: (channelId: string) => request<{ messages: Array<{ id: string; conversationId: string; senderId: string; senderName: string; senderUsername: string; content: string; createdAt: string }> }>(`/servers/channels/${encodeURIComponent(channelId)}/messages`),
  sendChannelMessage: (channelId: string, content: string, clientRequestId?: string) => request<{ message: { id: string; conversationId: string; senderId: string; senderName: string; senderUsername: string; content: string; createdAt: string; clientRequestId?: string } }>(`/servers/channels/${encodeURIComponent(channelId)}/messages`, { method: 'POST', body: JSON.stringify({ content, clientRequestId }) }),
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
