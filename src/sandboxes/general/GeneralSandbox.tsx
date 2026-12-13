import React, { useEffect, useMemo, useRef, useState } from 'react';
import { loadMessageCache, saveMessageCache } from './messageCache';
import dmLogo from '../../assets/dm-logo.png';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import {
  Bell,
  ChevronLeft,
  CornerUpLeft,
  Gift,
  Hash,
  Mail,
  MessageCircle,
  Mic,
  MicOff,
  Palette,
  Phone,
  PhoneOff,
  Plus,
  Search,
  Send,
  Smile,
  UserPlus,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { ProfileAvatar } from '../../components/ProfileAvatar';
import { MessageReplyPreview } from '../../components/MessageReplyPreview';
import { EmojiPicker } from '../../components/EmojiPicker';
import { EmojiAutocomplete } from '../../components/EmojiAutocomplete';
import { EmojiText } from '../../components/EmojiText';
import { replaceEmojiShortcodes, searchEmojis, type EmojiEntry } from '../../data/emojis';
import { ProfileModal } from './ProfileModal';
import { generalService } from './storage';
import { chatApi } from '../../services/chatApi';
import { applyTheme, getSavedTheme, THEMES, type ThemeId } from '../../services/theme';
import { readUserPreference, writeUserPreference } from '../../services/userPreferences';
import { pushBackHandler } from '../../services/backHandler';
import { CallOverlay } from './CallOverlay';
import type { CallInvite } from '../../services/chatApi';
import type {
  GeneralCallSession,
  GeneralConversation,
  GeneralMessage,
  GeneralUserProfile,
  ReplyPreviewData,
} from './types';
import './GeneralSlixer.css';

type NavMode = 'dms' | string;
type ActiveChat =
  | { kind: 'dm'; id: string; title: string }
  | { kind: 'global'; id: 'global'; title: 'Global Chat' }
  | { kind: 'channel'; id: string; title: string };

type GeneralServer = { id: string; name: string; memberCount: number; channels: Array<{ id: string; name: string; isPending?: boolean }>; isPending?: boolean };

const upsertMessage = (messages: GeneralMessage[], next: GeneralMessage) => [
  ...messages.filter((message) => message.id !== next.id && (!next.clientRequestId || message.clientRequestId !== next.clientRequestId)),
  { ...next, isPending: false },
];

const REPLY_HIGHLIGHT_OPTIONS = [
  { id: 'blue', label: 'Discord Blue', color: '#5865f2' },
  { id: 'purple', label: 'Violet', color: '#a855f7' },
  { id: 'rose', label: 'Rose', color: '#f43f5e' },
  { id: 'emerald', label: 'Emerald', color: '#10b981' },
  { id: 'amber', label: 'Amber', color: '#f59e0b' },
  { id: 'cyan', label: 'Cyan', color: '#06b6d4' },
];

export const GeneralSandbox: React.FC = () => {
  const initialUserId = localStorage.getItem('slixer_auth_active') || '';
  const initialMsgCache = useMemo(() => loadMessageCache(initialUserId), [initialUserId]);
  const [navMode, setNavMode] = useState<NavMode>('dms');
  const [profile, setProfile] = useState<GeneralUserProfile>(() => generalService.getProfile());
  const [conversations, setConversations] = useState<GeneralConversation[]>(() => generalService.getConversations());
  const [activeChat, setActiveChat] = useState<ActiveChat | null>(null);
  const [dmMessagesByConv, setDmMessagesByConv] = useState<Record<string, GeneralMessage[]>>(() => initialMsgCache.dms);
  const [globalMessages, setGlobalMessages] = useState<GeneralMessage[]>(() => initialMsgCache.global);
  const [channelMessages, setChannelMessages] = useState<Record<string, GeneralMessage[]>>(() => initialMsgCache.channels);
  const dmMessages = activeChat?.kind === 'dm' ? (dmMessagesByConv[activeChat.id] ?? []) : [];
  const preloadedChatsRef = useRef<Set<string>>(new Set());
  const [inputText, setInputText] = useState('');
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [emojiActiveIndex, setEmojiActiveIndex] = useState(0);
  const composerInputRef = useRef<HTMLInputElement | null>(null);

  const emojiQueryMatch = inputText.match(/(?:^|\s):([a-zA-Z0-9_+-]{1,32})$/);
  const emojiQuery = emojiQueryMatch ? emojiQueryMatch[1] : '';
  const emojiSuggestions = useMemo(
    () => (emojiQuery ? searchEmojis(emojiQuery, 8) : []),
    [emojiQuery]
  );

  const applyEmojiSuggestion = (entry: EmojiEntry) => {
    setInputText((prev) =>
      prev.replace(/(^|\s):([a-zA-Z0-9_+-]{1,32})$/, `$1${entry.emoji} `)
    );
    setEmojiActiveIndex(0);
    composerInputRef.current?.focus();
  };

  const insertEmojiFromPicker = (entry: EmojiEntry) => {
    setInputText((prev) => prev + entry.emoji);
    setEmojiPickerOpen(false);
    composerInputRef.current?.focus();
  };
  const [replyTo, setReplyTo] = useState<ReplyPreviewData | null>(null);
  const [swipeState, setSwipeState] = useState<{ id: string; offset: number } | null>(null);
  const swipeOriginRef = useRef<{ id: string; x: number; y: number; triggered: boolean } | null>(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const [typingUsers, setTypingUsers] = useState<Record<string, { username: string; displayName: string; expiresAt: number }>>({});
  const socketRef = useRef<WebSocket | null>(null);
  const isTypingRef = useRef(false);
  const typingStopTimerRef = useRef<number | null>(null);
  const lastTypingSentRef = useRef<number>(0);
  const [activeCall, setActiveCall] = useState<GeneralCallSession | null>(null);
  const [incomingCall, setIncomingCall] = useState<CallInvite | null>(null);
  const [outgoingCall, setOutgoingCall] = useState<CallInvite | null>(null);
  const [callError, setCallError] = useState('');
  const earlyActiveCalls = useRef(new Map<string, CallInvite>());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [currentTheme, setCurrentTheme] = useState<ThemeId>(() => getSavedTheme(initialUserId));
  const [replyHighlight, setReplyHighlight] = useState<string>(() => readUserPreference('slixer_reply_highlight', initialUserId, '#5865f2'));
  const [profileModal, setProfileModal] = useState<{ mode: 'self' | 'other'; user: GeneralUserProfile } | null>(null);
  const [showAddFriendsModal, setShowAddFriendsModal] = useState(false);
  const [friendSearchQuery, setFriendSearchQuery] = useState('');
  const [friendSearchResults, setFriendSearchResults] = useState<GeneralUserProfile[]>([]);
  const [servers, setServers] = useState<GeneralServer[]>([]);
  const [showCreateServer, setShowCreateServer] = useState(false);
  const [showServerDirectory, setShowServerDirectory] = useState(false);
  const [showServerActions, setShowServerActions] = useState(false);
  const [discoveredServers, setDiscoveredServers] = useState<GeneralServer[]>([]);
  const [serverSearch, setServerSearch] = useState('');
  const [serverName, setServerName] = useState('');
  const [showCreateChannel, setShowCreateChannel] = useState(false);
  const [channelName, setChannelName] = useState('');
  const [busy, setBusy] = useState(false);
  const [chatError, setChatError] = useState('');
  const [searchingPeople, setSearchingPeople] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let current = true;
    chatApi.accountSettings().then(({ settings }) => {
      if (!current) return;
      setCurrentTheme(settings.theme);
      applyTheme(settings.theme, profile.generalId);
      setReplyHighlight(settings.replyHighlight);
      writeUserPreference('slixer_reply_highlight', profile.generalId, settings.replyHighlight);
    }).catch((error) => {
      if (current) setChatError(error instanceof Error ? error.message : 'Could not load account settings.');
    });
    return () => { current = false; };
  }, [profile.generalId]);

  const syncProfileAcrossViews = (patch: {
    generalId: string;
    profileId?: string;
    authUserId?: string;
    username: string;
    displayName: string;
    pronouns?: string;
    avatarUrl?: string | null;
    bannerUrl?: string | null;
    campus?: string;
    department?: string;
    batchYear?: string;
    bio?: string;
    status?: GeneralUserProfile['status'];
  }) => {
    const patchMessages = (list: GeneralMessage[]) => {
      let changed = false;
      const next = list.map((msg) => {
        if (msg.senderId !== patch.profileId && msg.senderId !== patch.generalId) return msg;
        changed = true;
        return { ...msg, senderName: patch.displayName, senderAvatarUrl: patch.avatarUrl, avatarUrl: patch.avatarUrl, senderUsername: patch.username };
      });
      return changed ? next : list;
    };
    setGlobalMessages(patchMessages);
    setDmMessagesByConv((old) => {
      let anyChanged = false;
      const next: Record<string, GeneralMessage[]> = {};
      for (const [cid, list] of Object.entries(old)) {
        const patched = patchMessages(list);
        if (patched !== list) anyChanged = true;
        next[cid] = patched;
      }
      return anyChanged ? next : old;
    });
    setChannelMessages((old) => {
      let anyChanged = false;
      const next: Record<string, GeneralMessage[]> = {};
      for (const [cid, list] of Object.entries(old)) {
        const patched = patchMessages(list);
        if (patched !== list) anyChanged = true;
        next[cid] = patched;
      }
      return anyChanged ? next : old;
    });
    setConversations((old) => old.map((conv) => {
      const isPeerDm = conv.type === 'dm' && patch.generalId !== profile.generalId && conv.memberIds?.includes(patch.generalId);
      const lastMsgMatches = conv.lastMessage?.senderId === patch.profileId || conv.lastMessage?.senderId === patch.generalId;
      if (!isPeerDm && !lastMsgMatches) return conv;
      return {
        ...conv,
        ...(isPeerDm ? { title: patch.displayName, subtitle: `@${patch.username}`, avatarUrl: patch.avatarUrl, bannerUrl: patch.bannerUrl } : {}),
        ...(lastMsgMatches && conv.lastMessage ? { lastMessage: { ...conv.lastMessage, senderName: patch.displayName, senderAvatarUrl: patch.avatarUrl, avatarUrl: patch.avatarUrl, senderUsername: patch.username } } : {}),
      };
    }));
    setFriendSearchResults((old) => old.map((u) => u.generalId === patch.profileId || u.authUserId === patch.generalId ? { ...u, ...patch } : u));
    setProfileModal((open) => open && (open.user.generalId === patch.generalId || open.user.profileId === patch.profileId || open.user.authUserId === patch.generalId) ? { ...open, user: { ...open.user, ...patch } } : open);
  };

  const saveProfileImmediately = async (updated: GeneralUserProfile) => {
    const { profile: saved } = await chatApi.saveProfile({ username: updated.username, displayName: updated.displayName, pronouns: updated.pronouns, avatarUrl: updated.avatarUrl, bannerUrl: updated.bannerUrl, campus: updated.campus, department: updated.department, batchYear: updated.batchYear, bio: updated.bio, status: updated.status });
    const persisted: GeneralUserProfile = {
      ...updated,
      generalId: saved.auth_user_id,
      profileId: saved.id,
      authUserId: saved.auth_user_id,
      username: saved.username,
      displayName: saved.display_name,
      pronouns: saved.pronouns || updated.pronouns,
      avatarUrl: saved.avatar_url,
      bannerUrl: saved.banner_url || null,
      campus: saved.iiser_campus || '',
      department: saved.department || '',
      batchYear: saved.batch_year || '',
      bio: saved.bio || '',
      status: (['online', 'idle', 'dnd', 'offline'].includes(saved.status || '') ? saved.status : 'offline') as GeneralUserProfile['status'],
    };
    setProfile(persisted);
    setProfileModal((current) => current ? { ...current, user: persisted } : current);
    generalService.saveProfile(persisted);
    syncProfileAcrossViews(persisted);
  };

  useEffect(() => {
    if (!activeChat) return;
    return pushBackHandler(() => {
      setActiveChat(null);
      return true;
    });
  }, [activeChat]);

  useEffect(() => {
    if (!settingsOpen) return;
    return pushBackHandler(() => {
      setSettingsOpen(false);
      return true;
    });
  }, [settingsOpen]);

  useEffect(() => {
    if (!showAddFriendsModal) return;
    return pushBackHandler(() => {
      setShowAddFriendsModal(false);
      return true;
    });
  }, [showAddFriendsModal]);

  useEffect(() => {
    if (!showServerActions && !showServerDirectory && !showCreateServer && !showCreateChannel) return;
    return pushBackHandler(() => {
      if (showCreateChannel) setShowCreateChannel(false);
      else if (showCreateServer) setShowCreateServer(false);
      else if (showServerDirectory) setShowServerDirectory(false);
      else setShowServerActions(false);
      return true;
    });
  }, [showServerActions, showServerDirectory, showCreateServer, showCreateChannel]);

  useEffect(() => {
    if (!profileModal) return;
    return pushBackHandler(() => {
      setProfileModal(null);
      return true;
    });
  }, [profileModal]);

  useEffect(() => {
    chatApi.conversations().then(({ conversations: rows }) => setConversations((old) => {
      const next = rows.map((row) => ({ ...row, type: 'dm' as const, unreadCount: 0 }));
      const serverIds = new Set(next.map((item) => item.id));
      const oldById = new Map(old.map((item) => [item.id, item]));
      // Keep locally known conversations if a server response is partial.
      const merged = [...next.map((item) => ({ ...oldById.get(item.id), ...item })), ...old.filter((item) => !serverIds.has(item.id))];
      generalService.saveConversations(merged);
      return merged;
    })).catch((error) => setChatError(error.message));
    chatApi.servers().then(({ servers: rows }) => setServers((old) => {
      const ids = new Set(rows.map((server) => server.id));
      return [...rows, ...old.filter((server) => !ids.has(server.id))];
    })).catch((error) => setChatError(error.message));
    let socket: WebSocket | null = null;
    let retryTimer: number | undefined;
    let disposed = false;
    const connect = async () => {
      try {
        const socketUrl = await chatApi.socketUrl();
        if (disposed) return;
        socket = new WebSocket(socketUrl);
        socketRef.current = socket;
        socket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.event === 'profile.updated' && data.profile?.auth_user_id) {
              const saved = data.profile;
              const status = (['online', 'idle', 'dnd', 'offline'].includes(saved.status || '') ? saved.status : 'offline') as GeneralUserProfile['status'];
              const patch = {
                generalId: saved.auth_user_id as string,
                profileId: saved.id as string,
                authUserId: saved.auth_user_id as string,
                username: saved.username as string,
                displayName: saved.display_name as string,
                pronouns: (saved.pronouns || 'Prefer not to say') as string,
                avatarUrl: (saved.avatar_url || null) as string | null,
                bannerUrl: (saved.banner_url || null) as string | null,
                campus: (saved.iiser_campus || '') as string,
                department: (saved.department || '') as string,
                batchYear: (saved.batch_year || '') as string,
                bio: (saved.bio || '') as string,
                status,
              };
              if (patch.generalId === profile.generalId) {
                const updated: GeneralUserProfile = { ...generalService.getProfile(), ...patch };
                setProfile(updated);
                generalService.saveProfile(updated);
              }
              syncProfileAcrossViews(patch);
            }
            if (data.event === 'account.settings.updated' && data.settings) {
              const settings = data.settings as { theme: ThemeId; replyHighlight: string };
              setCurrentTheme(settings.theme);
              applyTheme(settings.theme, profile.generalId);
              setReplyHighlight(settings.replyHighlight);
              writeUserPreference('slixer_reply_highlight', profile.generalId, settings.replyHighlight);
            }
            if (data.event === 'conversation.created' && data.conversation) {
              const incoming = { ...data.conversation, type: 'dm' as const, unreadCount: 0 };
              setConversations((old) => [incoming, ...old.filter((item) => item.id !== incoming.id)]);
            }
            if (data.event === 'message.new' && data.message) {
              const msg = { ...data.message, clientRequestId: data.clientRequestId || data.message.clientRequestId } as GeneralMessage;
              if (msg.conversationId === 'global') {
                setGlobalMessages((old) => upsertMessage(old, msg));
              } else {
                const isChannel = servers.some((s) => s.channels.some((c) => c.id === msg.conversationId));
                if (isChannel) {
                  setChannelMessages((old) => ({ ...old, [msg.conversationId]: upsertMessage(old[msg.conversationId] || [], msg) }));
                } else {
                  setDmMessagesByConv((old) => ({ ...old, [msg.conversationId]: upsertMessage(old[msg.conversationId] || [], msg) }));
                }
              }
              if (msg.conversationId !== 'global') setConversations((old) => old.map((item) => item.id === msg.conversationId ? { ...item, lastMessage: msg } : item));
              if (msg.senderId) {
                setTypingUsers((old) => {
                  const key = `${msg.conversationId}:${msg.senderId}`;
                  if (!(key in old)) return old;
                  const next = { ...old };
                  delete next[key];
                  return next;
                });
              }
            }
            if (data.event === 'typing' && data.conversationId && data.userId && data.userId !== profile.generalId) {
              const key = `${data.conversationId}:${data.userId}`;
              if (data.isTyping) {
                setTypingUsers((old) => ({
                  ...old,
                  [key]: {
                    username: (data.username || data.displayName || 'user') as string,
                    displayName: (data.displayName || data.username || 'user') as string,
                    expiresAt: Date.now() + 4500,
                  },
                }));
              } else {
                setTypingUsers((old) => {
                  if (!(key in old)) return old;
                  const next = { ...old };
                  delete next[key];
                  return next;
                });
              }
            }
            if (data.event === 'call.invitation' && data.call && data.call.callerId !== initialUserId) setIncomingCall(data.call as CallInvite);
            if (data.event === 'call.updated' && data.call) {
              const updated = data.call as CallInvite;
              if (updated.status === 'active') earlyActiveCalls.current.set(updated.id, updated);
              if (updated.status === 'active' && (outgoingCall?.id === updated.id || incomingCall?.id === updated.id)) {
                const callerLabel = updated.callerName || outgoingCall?.callerName || incomingCall?.callerName || 'Caller';
                setActiveCall({ id: updated.id, conversationId: updated.conversationId, title: callerLabel, mode: updated.mode, participants: [callerLabel], startedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), isMuted: false, isCameraOn: updated.mode === 'video' });
                setIncomingCall(null); setOutgoingCall(null);
              }
              if (['declined', 'ended', 'missed', 'failed'].includes(updated.status)) { setIncomingCall((call) => call?.id === updated.id ? null : call); setOutgoingCall((call) => call?.id === updated.id ? null : call); setActiveCall((call) => call?.id === updated.id ? null : call); }
            }
          } catch { /* ignore malformed events */ }
        };
        socket.onclose = () => { if (socketRef.current === socket) socketRef.current = null; if (!disposed) retryTimer = window.setTimeout(connect, 2000); };
      } catch { if (!disposed) retryTimer = window.setTimeout(connect, 3000); }
    };
    void connect();
    return () => { disposed = true; if (retryTimer) window.clearTimeout(retryTimer); if (socketRef.current === socket) socketRef.current = null; socket?.close(); };
  }, [activeChat?.id, activeChat?.kind, profile.generalId, initialUserId, incomingCall?.id, outgoingCall?.id]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      setTypingUsers((old) => {
        let changed = false;
        const next: typeof old = {};
        for (const [k, v] of Object.entries(old)) {
          if (v.expiresAt > now) next[k] = v;
          else changed = true;
        }
        return changed ? next : old;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const sendTyping = (isTyping: boolean) => {
    if (activeChat?.kind !== 'dm' || activeChat.id.startsWith('pending:')) return;
    const conv = conversations.find((c) => c.id === activeChat.id);
    const targetUserId = conv?.memberIds.find((id) => id !== profile.generalId);
    if (!targetUserId || socketRef.current?.readyState !== WebSocket.OPEN) return;
    socketRef.current.send(JSON.stringify({
      event: 'typing',
      conversationId: activeChat.id,
      targetUserId,
      username: profile.username,
      displayName: profile.displayName,
      isTyping,
    }));
  };

  useEffect(() => {
    return () => {
      if (typingStopTimerRef.current) window.clearTimeout(typingStopTimerRef.current);
      if (isTypingRef.current) {
        isTypingRef.current = false;
        sendTyping(false);
      }
    };
  }, [activeChat?.id]);

  useEffect(() => {
    const cacheUserId = profile.generalId || initialUserId;
    if (!cacheUserId) return;
    saveMessageCache(cacheUserId, { dms: dmMessagesByConv, channels: channelMessages, global: globalMessages });
  }, [dmMessagesByConv, channelMessages, globalMessages, profile.generalId, initialUserId]);

  useEffect(() => {
    let cancelled = false;
    if (!preloadedChatsRef.current.has('global')) {
      preloadedChatsRef.current.add('global');
      chatApi.globalMessages()
        .then(({ messages }) => {
          if (!cancelled) setGlobalMessages((old) => [...messages, ...old.filter((m) => m.isPending)]);
        })
        .catch(() => {});
    }
    const dmIds = conversations
      .filter((c) => c.type === 'dm' && !c.id.startsWith('pending:') && !preloadedChatsRef.current.has(`dm:${c.id}`))
      .slice(0, 15)
      .map((c) => c.id);
    dmIds.forEach((id) => {
      preloadedChatsRef.current.add(`dm:${id}`);
      chatApi.messages(id)
        .then(({ messages }) => {
          if (!cancelled) setDmMessagesByConv((old) => ({ ...old, [id]: [...messages, ...(old[id] || []).filter((m) => m.isPending)] }));
        })
        .catch(() => {});
    });
    return () => { cancelled = true; };
  }, [conversations]);

  useEffect(() => {
    if (!activeChat) return;
    let current = true;
    if (activeChat.kind === 'dm' && !activeChat.id.startsWith('pending:')) chatApi.messages(activeChat.id).then(({ messages }) => { if (current) setDmMessagesByConv((old) => ({ ...old, [activeChat.id]: [...messages, ...(old[activeChat.id] || []).filter((message) => message.isPending)] })); }).catch((error) => { if (current) setChatError(error.message); });
    if (activeChat.kind === 'channel') chatApi.channelMessages(activeChat.id).then(({ messages }) => setChannelMessages((old) => ({ ...old, [activeChat.id]: [...messages, ...(old[activeChat.id] || []).filter((message) => message.isPending)] }))).catch((error) => setChatError(error.message));
    if (activeChat.kind === 'global') chatApi.globalMessages().then(({ messages }) => { if (current) setGlobalMessages((old) => [...messages, ...old.filter((message) => message.isPending)]); }).catch((error) => { if (current) setChatError(error.message); });
    return () => { current = false; };
  }, [activeChat?.id, activeChat?.kind]);

  useEffect(() => {
    if (!showAddFriendsModal) return;
    const query = friendSearchQuery.trim();
    setFriendSearchResults([]);
    if (query.length < 2) { setSearchingPeople(false); return; }
    let current = true;
    setSearchingPeople(true);
    chatApi.searchUsers(query)
      .then(({ users }) => { if (current) setFriendSearchResults(users.map((u) => ({ ...profile, ...u, status: 'offline' as const, privacy: profile.privacy }))); })
      .catch((error) => { if (current) setChatError(error.message); })
      .finally(() => { if (current) setSearchingPeople(false); });
    return () => { current = false; };
  }, [friendSearchQuery, showAddFriendsModal]);

  useEffect(() => {
    if (!showServerDirectory) return;
    let current = true;
    chatApi.discoverServers(serverSearch.trim()).then(({ servers: rows }) => { if (current) setDiscoveredServers(rows); }).catch((error) => { if (current) setChatError(error.message); });
    return () => { current = false; };
  }, [serverSearch, showServerDirectory]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [dmMessages.length, globalMessages.length, activeChat]);

  // Sort DMs by latest message descending (DMs only, no groups)
  const sortedConversations = [...conversations]
    .filter((c) => c.type === 'dm')
    .sort((a, b) => {
      const tA = a.lastMessage?.createdAt ?? '';
      const tB = b.lastMessage?.createdAt ?? '';
      return tB.localeCompare(tA);
    });
  const currentServer = servers.find((server) => server.id === navMode) ?? null;

  const openDirectMessage = async (user: GeneralUserProfile) => {
    const pendingId = `pending:${user.generalId}:${Date.now()}`;
    const optimistic: GeneralConversation = { id: pendingId, type: 'dm', title: user.displayName, subtitle: `@${user.username}`, avatarUrl: user.avatarUrl, memberIds: [profile.generalId, user.generalId], unreadCount: 0, lastMessage: null };
    setConversations((old) => [optimistic, ...old.filter((item) => !item.memberIds.includes(user.generalId))]);
    setActiveChat({ kind: 'dm', id: pendingId, title: user.displayName });
    setShowAddFriendsModal(false);
    setChatError('');
    try {
      const { conversation } = await chatApi.openDm(user.generalId);
      setConversations((old) => [{ ...conversation, type: 'dm', unreadCount: 0 }, ...old.filter((item) => item.id !== pendingId && item.id !== conversation.id)]);
      setActiveChat((current) => current?.id === pendingId ? { kind: 'dm', id: conversation.id, title: conversation.title } : current);
    } catch (error) {
      setConversations((old) => old.filter((item) => item.id !== pendingId));
      setActiveChat((current) => current?.id === pendingId ? null : current);
      setChatError(error instanceof Error ? error.message : 'Could not start chat.');
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || !activeChat) return;

    if (activeChat.kind === 'dm' && activeChat.id.startsWith('pending:')) return;
    if (activeChat.kind === 'global') {
      const clientRequestId = crypto.randomUUID();
      const optimistic: GeneralMessage = {
        id: `optimistic:${clientRequestId}`, clientRequestId, isPending: true,
        conversationId: 'global', senderId: profile.generalId,
        senderName: profile.displayName, senderUsername: profile.username,
        avatarUrl: profile.avatarUrl, content: trimmed, createdAt: new Date().toISOString(),
      };
      setGlobalMessages((old) => [...old, optimistic]);
      setInputText(''); setChatError('');
      try {
        const { message } = await chatApi.sendGlobalMessage(trimmed, clientRequestId);
        setGlobalMessages((old) => upsertMessage(old, { ...message, clientRequestId }));
      } catch (error) {
        setGlobalMessages((old) => old.filter((message) => message.clientRequestId !== clientRequestId));
        setInputText((current) => current || trimmed);
        setChatError(error instanceof Error ? error.message : 'Message could not be sent.');
      }
      return;
    }
    const clientRequestId = crypto.randomUUID();
    const optimistic: GeneralMessage = {
      id: `optimistic:${clientRequestId}`, clientRequestId, isPending: true,
      conversationId: activeChat.id, senderId: profile.generalId,
      senderName: profile.displayName, senderUsername: profile.username,
      avatarUrl: profile.avatarUrl, content: trimmed, createdAt: new Date().toISOString(),
      replyToId: replyTo?.id ?? null,
      replyPreview: replyTo ?? null,
    };
    const currentReply = replyTo;
    if (activeChat.kind === 'dm') {
      setDmMessagesByConv((old) => ({ ...old, [activeChat.id]: [...(old[activeChat.id] || []), optimistic] }));
      setConversations((old) => old.map((item) => item.id === activeChat.id ? { ...item, lastMessage: optimistic } : item));
    } else {
      setChannelMessages((old) => ({ ...old, [activeChat.id]: [...(old[activeChat.id] || []), optimistic] }));
    }
    if (typingStopTimerRef.current) window.clearTimeout(typingStopTimerRef.current);
    if (isTypingRef.current) { isTypingRef.current = false; sendTyping(false); }
    setInputText(''); setReplyTo(null); setChatError('');
    try {
      if (activeChat.kind === 'dm') {
        const { message } = await chatApi.sendMessage(activeChat.id, trimmed, clientRequestId, currentReply?.id ?? null, currentReply ?? null);
        const merged = { ...message, clientRequestId, replyToId: message.replyToId ?? currentReply?.id ?? null, replyPreview: message.replyPreview ?? currentReply ?? null };
        setDmMessagesByConv((prev) => ({ ...prev, [activeChat.id]: upsertMessage(prev[activeChat.id] ?? [], merged) }));
        setConversations((old) => old.map((item) => item.id === activeChat.id ? { ...item, lastMessage: merged } : item));
      } else if (activeChat.kind === 'channel') {
        const { message } = await chatApi.sendChannelMessage(activeChat.id, trimmed, clientRequestId, currentReply?.id ?? null, currentReply ?? null);
        const merged = { ...message, clientRequestId, replyToId: message.replyToId ?? currentReply?.id ?? null, replyPreview: message.replyPreview ?? currentReply ?? null };
        setChannelMessages((prev) => ({ ...prev, [activeChat.id]: upsertMessage(prev[activeChat.id] ?? [], merged) }));
      }
    } catch (error) {
      if (activeChat.kind === 'dm') setDmMessagesByConv((old) => ({ ...old, [activeChat.id]: (old[activeChat.id] || []).filter((message) => message.clientRequestId !== clientRequestId) }));
      else if (activeChat.kind === 'channel') setChannelMessages((old) => ({ ...old, [activeChat.id]: (old[activeChat.id] || []).filter((message) => message.clientRequestId !== clientRequestId) }));
      setInputText((current) => current || trimmed);
      setChatError(error instanceof Error ? error.message : 'Message could not be sent.');
    }
  };

  const joinServer = async (server: GeneralServer) => {
    const pendingId = `pending:${server.id}`;
    const optimistic = { ...server, id: pendingId, memberCount: server.memberCount + 1, isPending: true };
    setServers((old) => [optimistic, ...old.filter((item) => item.id !== server.id)]);
    setNavMode(pendingId); setActiveChat(null); setShowServerDirectory(false); setChatError('');
    try {
      const { server: joined } = await chatApi.joinServer(server.id);
      setServers((old) => [joined, ...old.filter((item) => item.id !== pendingId && item.id !== joined.id)]);
      setNavMode((mode) => mode === pendingId ? joined.id : mode);
    } catch (error) {
      setServers((old) => old.filter((item) => item.id !== pendingId));
      setNavMode((mode) => mode === pendingId ? 'dms' : mode);
      setChatError(error instanceof Error ? error.message : 'Could not join server.');
    }
  };

  const createServer = async () => {
    const name = serverName.trim();
    if (name.length < 2) return;
    const pendingId = `pending:${crypto.randomUUID()}`;
    const optimistic: GeneralServer = { id: pendingId, name, memberCount: 1, channels: [{ id: `${pendingId}:general`, name: 'general', isPending: true }], isPending: true };
    setServers((old) => [optimistic, ...old]); setNavMode(pendingId); setActiveChat(null); setShowCreateServer(false); setChatError('');
    try {
      const { server } = await chatApi.createServer(name);
      setServers((old) => [server, ...old.filter((item) => item.id !== pendingId && item.id !== server.id)]);
      setNavMode((mode) => mode === pendingId ? server.id : mode);
    } catch (error) {
      setServers((old) => old.filter((item) => item.id !== pendingId));
      setNavMode((mode) => mode === pendingId ? 'dms' : mode);
      setChatError(error instanceof Error ? error.message : 'Could not create server.');
    }
  };

  const createChannel = async () => {
    if (!currentServer || !channelName.trim()) return;
    const serverId = currentServer.id;
    const pendingId = `pending:${crypto.randomUUID()}`;
    const optimisticChannel = { id: pendingId, name: channelName.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-'), isPending: true };
    setServers((old) => old.map((server) => server.id === serverId ? { ...server, channels: [...server.channels, optimisticChannel] } : server));
    setShowCreateChannel(false); setChatError('');
    try {
      const { channel } = await chatApi.createChannel(serverId, channelName);
      setServers((old) => old.map((server) => server.id === serverId ? { ...server, channels: [...server.channels.filter((item) => item.id !== pendingId), channel] } : server));
    } catch (error) {
      setServers((old) => old.map((server) => server.id === serverId ? { ...server, channels: server.channels.filter((item) => item.id !== pendingId) } : server));
      setChatError(error instanceof Error ? error.message : 'Could not create channel.');
    }
  };

  const startCall = (title: string, mode: GeneralCallSession['mode']) => {
    if (!activeChat || activeChat.kind !== 'dm' || activeChat.id.startsWith('pending:')) {
      setCallError('Calls are available from a saved direct message.');
      return;
    }
    setCallError('');
    void chatApi.startCall(activeChat.id, mode.includes('video') ? 'video' : 'voice').then(({ call }) => {
      const accepted = earlyActiveCalls.current.get(call.id);
      earlyActiveCalls.current.delete(call.id);
      if (accepted?.status === 'active') {
        setActiveCall({ id: call.id, conversationId: call.conversationId, title, mode: call.mode, participants: [title], startedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), isMuted: false, isCameraOn: call.mode === 'video' });
        setOutgoingCall(null);
      } else {
        setOutgoingCall({ ...call, callerName: title, status: 'ringing', mode: call.mode });
      }
    }).catch((error) => setCallError(error instanceof Error ? error.message : 'Could not start call.'));
  };

  if (activeCall) {
    return (
      <CallOverlay call={{ ...activeCall, mode: activeCall.mode.includes('video') ? 'video' : 'voice', status: 'active' }} selfName={profile.displayName} selfAvatar={profile.avatarUrl} onClose={() => setActiveCall(null)} onError={setCallError} />
    );
  }

  if (incomingCall || outgoingCall) {
    const invite = incomingCall || outgoingCall!;
    return <div className="call-invite-backdrop"><section className="call-invite-card"><button className="call-invite-dismiss" aria-label="Dismiss" onClick={() => { setIncomingCall(null); setOutgoingCall(null); }}><X /></button><ProfileAvatar name={invite.callerName || invite.callerUsername || 'Caller'} user={{ display_name: invite.callerName, username: invite.callerUsername, avatar_url: invite.callerAvatarUrl }} size={96} /><span>{outgoingCall ? 'Calling…' : 'Incoming'} {invite.mode} call</span><h2>{invite.callerName || invite.callerUsername || 'Slixer user'}</h2>{callError && <p role="alert">{callError}</p>}{incomingCall ? <div className="call-invite-actions"><button className="decline" onClick={() => void chatApi.updateCall(invite.id, 'decline').then(() => setIncomingCall(null)).catch((error) => setCallError(error.message))}><PhoneOff />Decline</button><button className="accept" onClick={() => void chatApi.updateCall(invite.id, 'accept').then(({ call }) => { setActiveCall({ id: call.id, conversationId: call.conversationId, title: invite.callerName || 'Call', mode: call.mode, participants: [invite.callerName || 'Caller'], startedAt: new Date().toLocaleTimeString(), isMuted: false, isCameraOn: call.mode === 'video' }); setIncomingCall(null); }).catch((error) => setCallError(error.message))}><Phone />Accept</button></div> : <button className="decline" onClick={() => void chatApi.updateCall(invite.id, 'end').finally(() => setOutgoingCall(null))}><PhoneOff />Cancel call</button>}</section></div>;
  }

  // Shared Chat View for DMs, Global Chat, and Server Channels
  if (activeChat) {
    const renderedMessages =
      activeChat.kind === 'dm'
        ? dmMessages.map((m) => ({
            id: m.id,
            sender: m.senderName,
            username: m.senderUsername,
            avatarUrl: m.avatarUrl ?? m.senderAvatarUrl,
            time: new Date(m.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
            text: m.content,
            replyToId: m.replyToId,
            reply: m.replyPreview,
            pending: m.isPending,
          }))
        : activeChat.kind === 'global'
        ? globalMessages.map((gm) => ({
            id: gm.id,
            sender: gm.senderName,
            username: gm.senderUsername,
            avatarUrl: gm.avatarUrl ?? gm.senderAvatarUrl,
            time: new Date(gm.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
            text: gm.content,
            replyToId: null,
            reply: null,
            pending: false,
          }))
        : (channelMessages[activeChat.id] ?? []).map((m) => ({
            id: m.id,
            sender: m.senderName,
            username: m.senderUsername,
            avatarUrl: m.avatarUrl ?? m.senderAvatarUrl,
            time: new Date(m.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
            text: m.content,
            replyToId: m.replyToId,
            reply: m.replyPreview,
            pending: m.isPending,
          }));

    return (
      <div className="slixer-general-shell is-conversation-open" style={{ '--reply-highlight': replyHighlight } as React.CSSProperties}>
        <aside className="slixer-server-rail slixer-desktop-chat-rail" aria-label="Servers">
          <button type="button" className={`slixer-rail-btn ${navMode === 'dms' ? 'active' : ''}`} aria-label="Direct Messages" onClick={() => { setNavMode('dms'); setActiveChat(null); }}><img src={dmLogo} alt="" className="slixer-rail-logo" /></button>
          {servers.map((server) => <button key={server.id} type="button" className={`slixer-rail-btn ${navMode === server.id ? 'active' : ''}`} title={server.name} aria-label={server.name} onClick={() => { setNavMode(server.id); setActiveChat(null); }}>{server.name.slice(0, 2).toUpperCase()}</button>)}
          <div className="slixer-rail-spacer" />
        </aside>
        <section className="slixer-nav-panel slixer-desktop-chat-nav" aria-label="Conversation navigation">
          <header className="slixer-panel-header"><h1>{navMode === 'dms' ? 'Messages' : currentServer?.name ?? 'Server'}</h1></header>
          <div className="slixer-nav-content">
            {navMode === 'dms' ? sortedConversations.map((conv) => (
              <button key={conv.id} type="button" className={`slixer-nav-row ${activeChat.id === conv.id ? 'active' : ''}`} onClick={() => setActiveChat({ kind: 'dm', id: conv.id, title: conv.title })}>
                <ProfileAvatar name={conv.title} user={{ avatar_url: conv.avatarUrl }} size={32} />
                <div className="slixer-row-copy"><strong>{conv.title}</strong><span>{conv.lastMessage?.content ?? conv.subtitle ?? 'Tap to chat'}</span></div>
                <span className="slixer-row-time">{conv.lastMessage ? new Date(conv.lastMessage.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''}</span>
              </button>
            )) : currentServer?.channels.map((channel) => (
              <button key={channel.id} type="button" className="slixer-nav-row" onClick={() => setActiveChat({ kind: 'channel', id: channel.id, title: channel.name })}><Hash size={18} /><div className="slixer-row-copy"><strong>{channel.name}</strong></div></button>
            ))}
          </div>
          <footer className="slixer-user-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, flex: 1, minWidth: 0 }}><ProfileAvatar name={profile.displayName} user={{ avatar_url: profile.avatarUrl }} size={44} /><div className="slixer-user-meta"><strong>{profile.displayName}</strong><span>Online</span></div></div>
            <button type="button" className="slixer-act-btn" style={{ width: 44, height: 44 }} onClick={() => setSettingsOpen(true)} aria-label="Appearance Settings"><Palette size={22} /></button>
          </footer>
        </section>
        <section className="slixer-chat-panel">
          <header className="slixer-chat-header">
            <button
              type="button"
              className="slixer-back-btn"
              onClick={() => setActiveChat(null)}
              aria-label="Back"
            >
              <ChevronLeft size={26} />
            </button>
            <div
              className="slixer-chat-peer"
              style={{ display: 'flex', alignItems: 'center', gap: 9, flex: 1, minWidth: 0, cursor: activeChat.kind === 'dm' ? 'pointer' : 'default' }}
              onClick={() => {
                if (activeChat.kind === 'dm') {
                  const peer = conversations.find((c) => c.id === activeChat.id);
                  const peerId = peer?.memberIds.find((id) => id !== profile.generalId) || activeChat.id;
                  const result = friendSearchResults.find((u) => u.generalId === peerId);
                  setProfileModal({
                    mode: 'other',
                    user: result ?? {
                      generalId: peerId,
                      username: peer?.subtitle?.replace(/^@/, '') || activeChat.title.toLowerCase().replace(/\s+/g, '_'),
                      displayName: peer?.title || activeChat.title,
                      avatarUrl: peer?.avatarUrl ?? null,
                      bannerUrl: peer?.bannerUrl ?? null,
                      department: 'Member',
                      batchYear: '',
                      bio: '',
                      status: 'online',
                      privacy: { showCampus: true, showDepartment: true, allowCalls: true },
                    },
                  });
                }
              }}
            >
              <ProfileAvatar name={activeChat.kind === 'global' ? '#' : activeChat.title} size={40} />
              <h2>{activeChat.kind === 'channel' ? `# ${activeChat.title}` : activeChat.title}</h2>
            </div>
            <div className="slixer-chat-tools">
              <button type="button" onClick={() => startCall(activeChat.title, 'voice')} aria-label="Voice call" title={activeChat.kind === 'dm' ? 'Voice call' : 'Calls are only available in direct messages'} disabled={activeChat.kind !== 'dm' || activeChat.id.startsWith('pending:')}>
                <Phone size={20} />
              </button>
              <button type="button" onClick={() => startCall(activeChat.title, 'video')} aria-label="Video call" title={activeChat.kind === 'dm' ? 'Video call' : 'Calls are only available in direct messages'} disabled={activeChat.kind !== 'dm' || activeChat.id.startsWith('pending:')}>
                <Video size={20} />
              </button>
              <button type="button" aria-label="Search">
                <Search size={20} />
              </button>
            </div>
          </header>

          {callError && <div className="chat-inline-error" role="alert">{callError}<button type="button" aria-label="Dismiss call error" onClick={() => setCallError('')}><X size={14} /></button></div>}

          <div className="slixer-message-list">
            {renderedMessages.map((m, index) => {
              const previousMessage = renderedMessages[index - 1];
              const isGrouped = Boolean(previousMessage && previousMessage.sender === m.sender && !m.replyToId && !m.reply);
              const swipeOffset = swipeState?.id === m.id ? swipeState.offset : 0;
              const replyObj = m.reply && typeof m.reply === 'object' ? m.reply : null;
              const originalMessage = m.replyToId ? renderedMessages.find((message) => message.id === m.replyToId) : undefined;
              const replyText = replyObj?.content || (typeof m.reply === 'string' ? m.reply.split(':').slice(1).join(':').trim() : '') || originalMessage?.text || 'Original message unavailable';
              const replySender = replyObj?.sender || (typeof m.reply === 'string' ? m.reply.split(':')[0] : '') || originalMessage?.sender || 'Original message';
              const replyTargetId = m.replyToId ?? replyObj?.id ?? null;

              return (
                <article
                  key={m.id}
                  data-msg-id={m.id}
                  className={`slixer-message ${isGrouped ? 'is-grouped' : ''} ${m.pending ? 'is-pending' : ''} ${m.replyToId || m.reply ? 'has-reply-preview' : ''} ${highlightedMsgId === m.id ? 'is-highlighted' : ''} ${replyTo?.id === m.id ? 'is-reply-target' : ''}`}
                  style={{
                    transform: swipeOffset ? `translateX(${swipeOffset}px)` : undefined,
                    transition: swipeOffset ? 'none' : 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                  onDoubleClick={() =>
                    setReplyTo({ id: m.id, sender: m.sender, username: m.username, avatarUrl: m.avatarUrl, content: m.text })
                  }
                  onTouchStart={(e) => {
                    const t = e.touches[0];
                    swipeOriginRef.current = { id: m.id, x: t.clientX, y: t.clientY, triggered: false };
                  }}
                  onTouchMove={(e) => {
                    const origin = swipeOriginRef.current;
                    if (!origin || origin.id !== m.id) return;
                    const t = e.touches[0];
                    const dx = t.clientX - origin.x;
                    const dy = t.clientY - origin.y;
                    if (dx < -8 && Math.abs(dx) > Math.abs(dy)) {
                      const offset = Math.max(-72, dx);
                      setSwipeState({ id: m.id, offset });
                      if (offset <= -48 && !origin.triggered) {
                        origin.triggered = true;
                        Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
                        setReplyTo({ id: m.id, sender: m.sender, username: m.username, avatarUrl: m.avatarUrl, content: m.text });
                      }
                    }
                  }}
                  onTouchEnd={() => {
                    swipeOriginRef.current = null;
                    setSwipeState(null);
                  }}
                >
                  <div className="slixer-message-avatar-slot">
                    <ProfileAvatar className="slixer-message-avatar" name={m.sender} user={{ display_name: m.sender, avatar_url: m.avatarUrl }} size={40} />
                  </div>
                  <div className="slixer-message-body">
                    {(m.replyToId || m.reply) && (
                      <MessageReplyPreview
                        sender={replySender}
                        content={replyText}
                        avatarUrl={replyObj?.avatarUrl ?? originalMessage?.avatarUrl}
                        onClick={() => {
                          if (!replyTargetId) return;
                          const el = document.querySelector(`[data-msg-id="${replyTargetId}"]`);
                          if (el) {
                            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            setHighlightedMsgId(replyTargetId);
                            setTimeout(() => setHighlightedMsgId((cur) => (cur === replyTargetId ? null : cur)), 1800);
                          }
                        }}
                      />
                    )}
                    {!isGrouped && <div className="slixer-message-heading">
                      <strong>{m.sender}</strong>
                      <time>{m.time}</time>
                      <button
                        type="button"
                        className="slixer-message-reply-action"
                        title="Reply to message"
                        aria-label={`Reply to message from ${m.sender}`}
                        disabled={m.pending}
                        onClick={() => setReplyTo({ id: m.id, sender: m.sender, username: m.username, avatarUrl: m.avatarUrl, content: m.text })}
                      >
                        <CornerUpLeft size={15} />
                      </button>
                    </div>}
                    <div className="slixer-message-text"><EmojiText text={m.text} /></div>
                  </div>
                </article>
              );
            })}
            <div ref={endRef} />
          </div>

          {(() => {
            if (activeChat.kind !== 'dm') return null;
            const prefix = `${activeChat.id}:`;
            const activeTypers = Object.entries(typingUsers)
              .filter(([k, v]) => k.startsWith(prefix) && v.expiresAt > Date.now())
              .map(([, v]) => v);
            if (!activeTypers.length) return null;
            const first = activeTypers[0];
            return (
              <div className="slixer-typing-indicator" aria-live="polite">
                <span className="slixer-typing-dots" aria-hidden="true">
                  <span /><span /><span />
                </span>
                <span><strong>@{first.username}</strong> is typing</span>
              </div>
            );
          })()}

          {replyTo && (
            <div className="mobile-reply-bar">
              <span className="mobile-reply-copy">
                <span>Replying to <strong>{replyTo.sender}</strong></span>
                <small>{replyTo.content || 'Message unavailable'}</small>
              </span>
              <button type="button" onClick={() => setReplyTo(null)} aria-label="Cancel reply">
                <X size={16} />
              </button>
            </div>
          )}

          <div className="slixer-composer-wrap" style={{ position: 'relative' }}>
            <EmojiAutocomplete
              suggestions={emojiSuggestions}
              activeIndex={emojiActiveIndex}
              onSelect={applyEmojiSuggestion}
              onHoverIndex={setEmojiActiveIndex}
            />
            <EmojiPicker
              open={emojiPickerOpen}
              onClose={() => setEmojiPickerOpen(false)}
              onSelect={insertEmojiFromPicker}
            />
            <form className="slixer-composer" onSubmit={handleSend}>
              <button type="button" aria-label="Attach"><Plus size={20} /></button>
              <input
                ref={composerInputRef}
                value={inputText}
                onChange={(e) => {
                  const val = replaceEmojiShortcodes(e.target.value);
                  setInputText(val);
                  setEmojiActiveIndex(0);
                  if (activeChat.kind === 'dm' && !activeChat.id.startsWith('pending:')) {
                    if (val.trim().length > 0) {
                      const now = Date.now();
                      if (!isTypingRef.current || now - lastTypingSentRef.current > 2500) {
                        isTypingRef.current = true;
                        lastTypingSentRef.current = now;
                        sendTyping(true);
                      }
                      if (typingStopTimerRef.current) window.clearTimeout(typingStopTimerRef.current);
                      typingStopTimerRef.current = window.setTimeout(() => {
                        isTypingRef.current = false;
                        sendTyping(false);
                      }, 1800);
                    } else if (isTypingRef.current) {
                      if (typingStopTimerRef.current) window.clearTimeout(typingStopTimerRef.current);
                      isTypingRef.current = false;
                      sendTyping(false);
                    }
                  }
                }}
                onKeyDown={(e) => {
                  if (emojiSuggestions.length === 0) return;
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setEmojiActiveIndex((idx) => (idx + 1) % emojiSuggestions.length);
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setEmojiActiveIndex((idx) => (idx - 1 + emojiSuggestions.length) % emojiSuggestions.length);
                  } else if (e.key === 'Enter' || e.key === 'Tab') {
                    e.preventDefault();
                    const picked = emojiSuggestions[emojiActiveIndex] ?? emojiSuggestions[0];
                    if (picked) applyEmojiSuggestion(picked);
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setInputText((prev) => prev.replace(/:([a-zA-Z0-9_+-]{1,32})$/, ''));
                  }
                }}
                disabled={activeChat.kind === 'dm' && activeChat.id.startsWith('pending:')}
                placeholder={
                  activeChat.kind === 'dm' && activeChat.id.startsWith('pending:')
                    ? 'Opening chat…'
                    : replyTo
                    ? `Message @${replyTo.username || replyTo.sender}`
                    : `Message ${activeChat.title}`
                }
                autoComplete="off"
              />
              <button type="button" aria-label="Gift"><Gift size={20} /></button>
              <button
                type="button"
                aria-label="Emoji"
                aria-expanded={emojiPickerOpen}
                onClick={() => setEmojiPickerOpen((open) => !open)}
              >
                <Smile size={20} />
              </button>
              <button type="submit" aria-label="Send" disabled={busy || (activeChat.kind === 'dm' && activeChat.id.startsWith('pending:'))}><Send size={20} /></button>
            </form>
          </div>
        </section>

        {chatError && <div role="alert" style={{ position: 'absolute', left: 12, right: 12, bottom: 78, zIndex: 20, padding: '10px 12px', borderRadius: 10, background: 'rgba(127, 29, 29, 0.96)', color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>{chatError}<button type="button" aria-label="Dismiss" onClick={() => setChatError('')}><X size={16} /></button></div>}

      {profileModal && (
          <ProfileModal
            mode={profileModal.mode}
            profile={profileModal.user}
            onClose={() => setProfileModal(null)}
            onSaveSelf={saveProfileImmediately}
          onMessagePeer={async (peer) => {
              setProfileModal(null);
            try { const { conversation } = await chatApi.openDm(peer.generalId); setActiveChat({ kind: 'dm', id: conversation.id, title: peer.displayName }); }
            catch (error) { setChatError(error instanceof Error ? error.message : 'Could not start chat.'); }
            }}
            onCallPeer={(peer) => {
              setProfileModal(null);
              startCall(peer.displayName, 'voice');
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="slixer-general-shell">
      {/* Left Vertical Server Rail */}
      <aside className="slixer-server-rail" aria-label="Servers">
        <button
          type="button"
          className={`slixer-rail-btn ${navMode === 'dms' ? 'active' : ''}`}
          onClick={() => setNavMode('dms')}
          aria-label="Direct Messages"
        >
          <img src={dmLogo} alt="" className="slixer-rail-logo" />
        </button>
        {servers.map((server) => <button key={server.id} type="button" className={`slixer-rail-btn ${navMode === server.id ? 'active' : ''} ${server.isPending ? 'is-pending' : ''}`} title={server.name} aria-label={server.name} onClick={() => { setNavMode(server.id); setActiveChat(null); }}>{server.name.slice(0, 2).toUpperCase()}</button>)}
        <button type="button" className="slixer-rail-btn add-srv" aria-label="Create or join a server" title="Create or join a server" onClick={() => setShowServerActions(true)}><Plus size={23} /></button>
        <div className="slixer-rail-divider" />
        <div className="slixer-rail-spacer" />
      </aside>

      {/* Adjacent Navigation Panel */}
      <section className="slixer-nav-panel">
        <header className="slixer-panel-header">
          {navMode === 'dms' ? (
            <>
              <div className="slixer-messages-title"><h1>Messages</h1><span>Private chats with people</span></div>
              <div className="slixer-panel-actions">
                <button
                  type="button"
                  className="slixer-act-btn slixer-find-people"
                  onClick={() => {
                    setFriendSearchQuery('');
                    setFriendSearchResults([]);
                    setChatError('');
                    setShowAddFriendsModal(true);
                  }}
                >
                  <UserPlus size={16} />
                  <span>Find people</span>
                </button>
                <button type="button" className="slixer-act-btn accent slixer-new-chat" aria-label="New message" title="New message" onClick={() => { setFriendSearchQuery(''); setFriendSearchResults([]); setShowAddFriendsModal(true); }}>
                  <MessageCircle size={19} />
                </button>
              </div>
            </>
          ) : (
            currentServer && (
              <div className="slixer-server-heading">
                <h2>{currentServer.name}</h2>
                <p>{currentServer.memberCount} members</p>
                <div className="slixer-server-search">
                  <button type="button" className="search-wide">
                    <Search size={16} />
                    <span>Search</span>
                  </button>
                  <button type="button" className="invite" aria-label="Add channel" disabled={currentServer.isPending} onClick={() => { setChannelName(''); setShowCreateChannel(true); }}>
                    <Plus size={18} />
                  </button>
                </div>
              </div>
            )
          )}
        </header>

        <div className="slixer-nav-content">
          {navMode === 'dms' ? (
            <>
              <div className="slixer-section-label">DIRECT MESSAGES</div>
              {sortedConversations.length === 0 && <p className="helper-text">No conversations yet. Search for a real user to start one.</p>}
              {sortedConversations.map((conv) => {
                return (
                  <div key={conv.id} className="slixer-nav-row" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button
                      type="button"
                      style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, background: 'none', border: 'none', color: 'inherit', textAlign: 'left', cursor: 'pointer', padding: 0 }}
                      onClick={() => setActiveChat({ kind: 'dm', id: conv.id, title: conv.title })}
                    >
                      <ProfileAvatar name={conv.title} size={34} />
                      <div className="slixer-row-copy">
                        <strong>{conv.title}</strong>
                        <span>{conv.lastMessage?.content ?? conv.subtitle ?? 'Tap to chat'}</span>
                      </div>
                    </button>
                    <span className="slixer-row-time">
                      {conv.lastMessage
                        ? new Date(conv.lastMessage.createdAt).toLocaleTimeString([], {
                            hour: 'numeric',
                            minute: '2-digit',
                          })
                        : ''}
                    </span>
                  </div>
                );
              })}
            </>
          ) : (
            currentServer?.channels.map((channel) => (
              <div key={channel.id}>
                  <button
                    type="button"
                    className="slixer-nav-row"
                    disabled={channel.isPending}
                    onClick={() => setActiveChat({ kind: 'channel', id: channel.id, title: channel.name })}
                  >
                    <Hash size={20} />
                    <div className="slixer-row-copy">
                      <strong>{channel.name}</strong>
                    </div>
                  </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Bottom User Bar */}
      <footer className="slixer-user-bar">
        <div
          style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0, cursor: 'pointer' }}
          onClick={() => setProfileModal({ mode: 'self', user: profile })}
        >
          <ProfileAvatar name={profile.displayName} user={{ avatar_url: profile.avatarUrl }} size={44} />
          <div className="slixer-user-meta">
            <strong>{profile.displayName}</strong>
            <span>Online</span>
          </div>
        </div>
        <button
          type="button"
          className="slixer-act-btn"
          style={{ width: 44, height: 44 }}
          onClick={() => setSettingsOpen(true)}
          aria-label="Appearance Settings"
        >
          <Palette size={22} />
        </button>
        <button type="button" className="slixer-act-btn" style={{ width: 44, height: 44 }} aria-label="Notifications">
          <Bell size={22} />
        </button>
      </footer>

      {chatError && <div className="chat-inline-error" role="status">{chatError}<button type="button" aria-label="Dismiss" onClick={() => setChatError('')}><X size={14} /></button></div>}
      {showServerActions && (
        <div className="slixer-modal-backdrop" onClick={() => setShowServerActions(false)}>
          <section className="slixer-modal server-actions-modal" onClick={(e) => e.stopPropagation()}>
            <div className="slixer-modal-header"><div><h3>Servers</h3><p>Build a space or find one to join.</p></div><button type="button" onClick={() => setShowServerActions(false)} aria-label="Close"><X size={18} /></button></div>
            <div className="server-action-grid">
              <button type="button" className="server-action-card" onClick={() => { setServerName(''); setShowServerActions(false); setShowCreateServer(true); }}><span className="server-action-icon"><Plus size={21} /></span><strong>Create a server</strong><small>Start a space for your friends</small></button>
              <button type="button" className="server-action-card" onClick={() => { setServerSearch(''); setShowServerActions(false); setShowServerDirectory(true); }}><span className="server-action-icon"><Search size={20} /></span><strong>Find a server</strong><small>Browse spaces to join</small></button>
            </div>
          </section>
        </div>
      )}
      {showServerDirectory && (
        <div className="slixer-modal-backdrop" onClick={() => setShowServerDirectory(false)}>
          <section className="slixer-modal directory-modal" onClick={(e) => e.stopPropagation()}>
            <div className="slixer-modal-header"><div><h3>Find a server</h3><p>Search public spaces and join the conversation.</p></div><button type="button" onClick={() => setShowServerDirectory(false)} aria-label="Close"><X size={18} /></button></div>
            <label className="chat-search-field"><Search size={17} /><input autoFocus value={serverSearch} onChange={(e) => setServerSearch(e.target.value)} placeholder="Search servers" /></label>
            <div className="directory-results">
              {discoveredServers.filter((server) => !servers.some((mine) => mine.id === server.id)).map((server) => (
                <article className="directory-result" key={server.id}><ProfileAvatar name={server.name} size={44} /><div className="directory-result-copy"><strong>{server.name}</strong><span>{server.memberCount} members · {server.channels.length} channels</span></div><button type="button" className="chat-secondary-btn" onClick={() => void joinServer(server)}>Join</button></article>
              ))}
              {discoveredServers.filter((server) => !servers.some((mine) => mine.id === server.id)).length === 0 && <div className="directory-empty"><span className="server-action-icon"><Search size={20} /></span><strong>No servers found</strong><p>Try another search, or create a server and invite people to join.</p></div>}
            </div>
          </section>
        </div>
      )}
      {showCreateServer && (
        <div className="slixer-modal-backdrop" onClick={() => setShowCreateServer(false)}>
          <form className="slixer-modal create-server-modal" onSubmit={async (e) => { e.preventDefault(); await createServer(); }} onClick={(e) => e.stopPropagation()}>
            <div className="slixer-modal-header"><div><h3>Create your server</h3><p>Your group gets a home of its own.</p></div><button type="button" onClick={() => setShowCreateServer(false)} aria-label="Close"><X size={18} /></button></div>
            <div className="server-create-preview"><span className="server-action-icon"><Hash size={21} /></span><div><strong>A place for your group</strong><span>We’ll add a #general channel so you can start chatting right away.</span></div></div>
            <label className="server-form-label" htmlFor="server-name">Server name</label><input id="server-name" className="chat-form-input" autoFocus value={serverName} onChange={(e) => setServerName(e.target.value)} minLength={2} maxLength={64} placeholder="e.g. Friday Game Night" />
            <div className="server-form-footer"><span>{serverName.trim().length}/64</span><button type="submit" className="chat-primary-btn" disabled={serverName.trim().length < 2}><Plus size={17} /> Create server</button></div>
          </form>
        </div>
      )}
      {showCreateChannel && currentServer && (
        <div className="slixer-modal-backdrop" onClick={() => setShowCreateChannel(false)}>
          <form className="slixer-modal create-server-modal" onSubmit={async (e) => { e.preventDefault(); await createChannel(); }} onClick={(e) => e.stopPropagation()}>
            <div className="slixer-modal-header"><div><h3>Add a channel</h3><p>Create a new room in {currentServer.name}.</p></div><button type="button" onClick={() => setShowCreateChannel(false)} aria-label="Close"><X size={18} /></button></div>
            <label className="server-form-label" htmlFor="channel-name">Channel name</label><input id="channel-name" className="chat-form-input" autoFocus value={channelName} onChange={(e) => setChannelName(e.target.value)} maxLength={64} placeholder="project-chat" />
            <div className="server-form-footer"><span>Letters, numbers, and hyphens</span><button type="submit" className="chat-primary-btn" disabled={!channelName.trim()}>Add channel</button></div>
          </form>
        </div>
      )}
      {showAddFriendsModal && (
        <div className="slixer-modal-backdrop" onClick={() => setShowAddFriendsModal(false)}>
          <section className="slixer-modal people-modal" onClick={(e) => e.stopPropagation()}>
            <div className="slixer-modal-header"><div><h3>Find people</h3><p>Search by username to start a private chat.</p></div><button type="button" onClick={() => setShowAddFriendsModal(false)} aria-label="Close"><X size={18} /></button></div>
            <label className="chat-search-field"><Search size={17} /><input autoFocus value={friendSearchQuery} onChange={(e) => setFriendSearchQuery(e.target.value)} placeholder="Search name or @username" /></label>
            <div className="directory-results people-results">
              {friendSearchQuery.trim().length < 2 && <div className="directory-empty"><span className="server-action-icon"><UserPlus size={20} /></span><strong>Find your people</strong><p>Type at least 2 characters to search real Slixer users.</p></div>}
              {searchingPeople && <div className="directory-loading">Searching users…</div>}
              {!searchingPeople && friendSearchQuery.trim().length >= 2 && friendSearchResults.length === 0 && <div className="directory-empty"><span className="server-action-icon"><Search size={20} /></span><strong>No users found</strong><p>Check the spelling or try their exact username.</p></div>}
              {friendSearchResults.map((user) => (
                <article className="directory-result" key={user.generalId}>
                  <ProfileAvatar name={user.displayName} user={{ avatar_url: user.avatarUrl }} size={44} />
                  <div className="directory-result-copy"><strong>{user.displayName}</strong><span>@{user.username}</span></div>
                  <button type="button" className="chat-secondary-btn" onClick={() => void openDirectMessage(user)}><MessageCircle size={16} /><span>Message</span></button>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {settingsOpen && (
        <div className="appearance-modal-backdrop" onClick={() => setSettingsOpen(false)}>
          <div className="appearance-modal" onClick={(e) => e.stopPropagation()}>
            <div className="appearance-modal-header">
              <h3>Settings → Appearance</h3>
              <button type="button" className="slixer-back-btn" onClick={() => setSettingsOpen(false)} aria-label="Close">
                <X size={20} />
              </button>
            </div>
            <p className="helper-text">Choose a theme. Changes apply immediately across the app.</p>
            <div className="appearance-grid">
              {THEMES.map((theme) => {
                const isSelected = currentTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    className={`theme-preview-card ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => {
                      setCurrentTheme(theme.id);
                      applyTheme(theme.id, profile.generalId);
                      void chatApi.saveAccountSettings({ theme: theme.id }).catch((error) => setChatError(error instanceof Error ? error.message : 'Theme could not be synced to your account.'));
                    }}
                  >
                    <div className="theme-mini-mock" style={{ background: theme.preview.bg }}>
                      <div className="theme-mini-nav" style={{ background: theme.preview.nav }}>
                        <div className="theme-mini-dot" style={{ background: theme.preview.accent }} />
                        <div className="theme-mini-dot" style={{ background: theme.preview.text, opacity: 0.35 }} />
                      </div>
                      <div className="theme-mini-chat">
                        <div className="theme-mini-msg" style={{ background: theme.preview.msg }} />
                        <div className="theme-mini-msg" style={{ background: theme.preview.msg, width: '60%' }} />
                      </div>
                    </div>
                    <div className="theme-card-meta">
                      <strong>{theme.name}</strong>
                      {isSelected && <span className="theme-active-pill">Active</span>}
                    </div>
                    <span className="helper-text">{theme.description}</span>
                  </button>
                );
              })}
            </div>
            <div style={{ marginTop: 16 }}>
              <strong style={{ display: 'block', marginBottom: 8, fontSize: 13 }}>Reply Highlight Color</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {REPLY_HIGHLIGHT_OPTIONS.map((opt) => {
                  const active = replyHighlight === opt.color;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setReplyHighlight(opt.color);
                        writeUserPreference('slixer_reply_highlight', profile.generalId, opt.color);
                        void chatApi.saveAccountSettings({ replyHighlight: opt.color }).catch((error) => setChatError(error instanceof Error ? error.message : 'Reply highlight could not be synced to your account.'));
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '6px 10px',
                        borderRadius: 8,
                        border: active ? `2px solid ${opt.color}` : '1px solid rgba(255,255,255,0.12)',
                        background: active ? 'rgba(255,255,255,0.08)' : 'transparent',
                        color: 'inherit',
                        fontSize: 12,
                        cursor: 'pointer',
                      }}
                    >
                      <span style={{ width: 12, height: 12, borderRadius: '50%', background: opt.color }} />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
      {profileModal && (
        <ProfileModal
          mode={profileModal.mode}
          profile={profileModal.user}
          onClose={() => setProfileModal(null)}
          onSaveSelf={saveProfileImmediately}
          onMessagePeer={(peer) => {
            setProfileModal(null);
            void openDirectMessage(peer);
          }}
          onCallPeer={(peer) => {
            setProfileModal(null);
            startCall(peer.displayName, 'voice');
          }}
        />
      )}
    </div>
  );
};
