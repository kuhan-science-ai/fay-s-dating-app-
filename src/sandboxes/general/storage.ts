import {
  FriendRequest,
  GeneralConversation,
  GeneralMessage,
  GeneralNotificationSettings,
  GeneralUserProfile,
  GlobalChatMessage,
} from './types';

const GENERAL_NS = 'slixer_general_v2:';

const getActiveUserId = (): string =>
  localStorage.getItem('slixer_auth_active') || MOCK_GENERAL_ME.generalId;

const readUserNs = <T>(userId: string, key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(`${GENERAL_NS}${userId}:${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const writeUserNs = <T>(userId: string, key: string, value: T): void => {
  try {
    localStorage.setItem(`${GENERAL_NS}${userId}:${key}`, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in mock mode
  }
};

const readNs = <T>(key: string, fallback: T): T =>
  readUserNs(getActiveUserId(), key, fallback);

const writeNs = <T>(key: string, value: T): void =>
  writeUserNs(getActiveUserId(), key, value);

const readShared = <T>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(`${GENERAL_NS}shared:${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const writeShared = <T>(key: string, value: T): void => {
  try {
    localStorage.setItem(`${GENERAL_NS}shared:${key}`, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in mock mode
  }
};

export const MOCK_GENERAL_ME: GeneralUserProfile = {
  generalId: 'gen_user_me_01',
  username: 'kuhan_phy',
  displayName: 'Kuhan R.',
  avatarUrl: null,
  department: 'Physics',
  batchYear: 'BS-MS 2023',
  bio: 'Quantum optics & late-night mess chai. Building Slixer.',
  status: 'online',
  privacy: {
    showCampus: true,
    showDepartment: true,
    allowCalls: true,
  },
};

export const MOCK_GENERAL_PEERS: GeneralUserProfile[] = [
  {
    generalId: 'gen_user_02',
    username: 'ananya_bio',
    displayName: 'Ananya Sharma',
    avatarUrl: null,
    department: 'Biology',
    batchYear: 'BS-MS 2022',
    bio: 'Neuroscience lab | Coffee enthusiast',
    status: 'online',
    privacy: { showCampus: true, showDepartment: true, allowCalls: true },
  },
  {
    generalId: 'gen_user_03',
    username: 'rohan_chem',
    displayName: 'Rohan Verma',
    avatarUrl: null,
    department: 'Chemistry',
    batchYear: 'BS-MS 2024',
    bio: 'Organic synthesis & badminton',
    status: 'idle',
    privacy: { showCampus: true, showDepartment: true, allowCalls: true },
  },
  {
    generalId: 'gen_user_04',
    username: 'meera_math',
    displayName: 'Meera Nair',
    avatarUrl: null,
    department: 'Mathematics',
    batchYear: 'PhD 2023',
    bio: 'Algebraic topology & classical music',
    status: 'dnd',
    privacy: { showCampus: true, showDepartment: true, allowCalls: false },
  },
];

const DEFAULT_CONVERSATIONS: GeneralConversation[] = [];

const DEFAULT_MESSAGES: Record<string, GeneralMessage[]> = {};

const DEFAULT_GLOBAL_CHAT: GlobalChatMessage[] = [];

export const generalService = {
  getProfile: (): GeneralUserProfile => readNs('profile', MOCK_GENERAL_ME),
  initProfileIfMissing: (profile: GeneralUserProfile) => {
    const uid = getActiveUserId();
    if (!localStorage.getItem(`${GENERAL_NS}${uid}:profile`)) {
      writeNs('profile', profile);
    }
  },
  saveProfile: (profile: GeneralUserProfile) => {
    writeNs('profile', profile);
    generalService.registerUser(profile);
    window.dispatchEvent(new CustomEvent('slixer-profile-updated', { detail: profile }));
  },

  registerUser: (profile: GeneralUserProfile) => {
    const dir = readShared<GeneralUserProfile[]>('directory', []);
    const idx = dir.findIndex((u) => u.generalId === profile.generalId);
    if (idx >= 0) {
      dir[idx] = profile;
    } else {
      dir.push(profile);
    }
    writeShared('directory', dir);
  },

  getDirectoryUsers: (): GeneralUserProfile[] => {
    const dir = readShared<GeneralUserProfile[]>('directory', []);
    const byId = new Map<string, GeneralUserProfile>();
    for (const p of MOCK_GENERAL_PEERS) byId.set(p.generalId, p);
    for (const u of dir) byId.set(u.generalId, u);
    const meId = getActiveUserId();
    byId.delete(meId);
    return Array.from(byId.values());
  },

  searchUsers: (query: string): GeneralUserProfile[] => {
    const q = query.trim().toLowerCase();
    const users = generalService.getDirectoryUsers();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q)
    );
  },

  isUsernameAvailable: (username: string, userId: string): boolean => {
    const normalized = username.trim().replace(/^@+/, '').toLowerCase();
    const directory = readShared<GeneralUserProfile[]>('directory', []);
    return [...MOCK_GENERAL_PEERS, ...directory].every(
      (user) => user.generalId === userId || user.username.toLowerCase() !== normalized
    );
  },

  getFriends: (): GeneralUserProfile[] => readNs('friends', []),
  saveFriends: (friends: GeneralUserProfile[]) => writeNs('friends', friends),
  removeFriend: (friendId: string) => {
    const nextFriends = generalService.getFriends().filter((f) => f.generalId !== friendId);
    generalService.saveFriends(nextFriends);
    const nextConvs = generalService.getConversations().filter(
      (c) => !(c.type === 'dm' && c.memberIds.includes(friendId))
    );
    generalService.saveConversations(nextConvs);
  },

  getIncomingRequests: (): FriendRequest[] => {
    const meId = getActiveUserId();
    return readShared<FriendRequest[]>('friend_requests', []).filter(
      (r) => r.toUserId === meId && r.status === 'pending'
    );
  },

  getOutgoingRequestIds: (): string[] => {
    const meId = getActiveUserId();
    return readShared<FriendRequest[]>('friend_requests', [])
      .filter((r) => r.fromUser.generalId === meId && r.status === 'pending')
      .map((r) => r.toUserId);
  },

  sendFriendRequest: (toUser: GeneralUserProfile): void => {
    const me = generalService.getProfile();
    const all = readShared<FriendRequest[]>('friend_requests', []);
    const exists = all.some(
      (r) =>
        r.status === 'pending' &&
        ((r.fromUser.generalId === me.generalId && r.toUserId === toUser.generalId) ||
          (r.fromUser.generalId === toUser.generalId && r.toUserId === me.generalId))
    );
    if (exists) return;
    all.push({
      id: `freq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      fromUser: me,
      toUserId: toUser.generalId,
      status: 'pending',
      createdAt: new Date().toISOString(),
    });
    writeShared('friend_requests', all);
  },

  acceptFriendRequest: (requestId: string): void => {
    const me = generalService.getProfile();
    const all = readShared<FriendRequest[]>('friend_requests', []);
    const req = all.find((r) => r.id === requestId);
    if (!req) return;
    req.status = 'accepted';
    writeShared('friend_requests', all);

    // Add to my friends list
    const myFriends = generalService.getFriends();
    if (!myFriends.some((f) => f.generalId === req.fromUser.generalId)) {
      generalService.saveFriends([...myFriends, req.fromUser]);
    }

    // Create DM conversation for me if not present
    const myConvs = generalService.getConversations();
    if (!myConvs.some((c) => c.type === 'dm' && c.memberIds.includes(req.fromUser.generalId))) {
      generalService.saveConversations([
        {
          id: `dm_${[me.generalId, req.fromUser.generalId].sort().join('_')}`,
          type: 'dm',
          title: req.fromUser.displayName,
          subtitle: `@${req.fromUser.username}`,
          avatarUrl: req.fromUser.avatarUrl,
          memberIds: [me.generalId, req.fromUser.generalId],
          unreadCount: 0,
          lastMessage: null,
        },
        ...myConvs,
      ]);
    }

    // Add me to sender's friends list & DM conversation in their own namespace
    const theirFriends = readUserNs<GeneralUserProfile[]>(req.fromUser.generalId, 'friends', []);
    if (!theirFriends.some((f) => f.generalId === me.generalId)) {
      writeUserNs(req.fromUser.generalId, 'friends', [...theirFriends, me]);
    }
    const theirConvs = readUserNs<GeneralConversation[]>(req.fromUser.generalId, 'conversations', []);
    if (!theirConvs.some((c) => c.type === 'dm' && c.memberIds.includes(me.generalId))) {
      writeUserNs(req.fromUser.generalId, 'conversations', [
        {
          id: `dm_${[me.generalId, req.fromUser.generalId].sort().join('_')}`,
          type: 'dm',
          title: me.displayName,
          subtitle: `@${me.username}`,
          avatarUrl: me.avatarUrl,
          memberIds: [me.generalId, req.fromUser.generalId],
          unreadCount: 0,
          lastMessage: null,
        },
        ...theirConvs,
      ]);
    }
  },

  declineFriendRequest: (requestId: string): void => {
    const all = readShared<FriendRequest[]>('friend_requests', []);
    const next = all.map((r) => (r.id === requestId ? { ...r, status: 'declined' as const } : r));
    writeShared('friend_requests', next);
  },

  getConversations: (): GeneralConversation[] => readNs('conversations', DEFAULT_CONVERSATIONS),
  saveConversations: (convs: GeneralConversation[]) => writeNs('conversations', convs),

  getMessages: (conversationId: string): GeneralMessage[] => {
    const all = readNs<Record<string, GeneralMessage[]>>('messages', DEFAULT_MESSAGES);
    return all[conversationId] ?? [];
  },
  sendMessage: (
    conversationId: string,
    content: string,
    replyTo?: { id: string; preview: string } | null
  ): GeneralMessage => {
    const me = generalService.getProfile();
    const msg: GeneralMessage = {
      id: `gen_msg_${Date.now()}`,
      conversationId,
      senderId: me.generalId,
      senderName: me.displayName,
      senderUsername: me.username,
      avatarUrl: me.avatarUrl,
      content,
      createdAt: new Date().toISOString(),
      replyToId: replyTo?.id ?? null,
      replyPreview: replyTo?.preview ?? null,
    };
    const all = readNs<Record<string, GeneralMessage[]>>('messages', DEFAULT_MESSAGES);
    all[conversationId] = [...(all[conversationId] ?? []), msg];
    writeNs('messages', all);

    const convs = generalService.getConversations().map((c) =>
      c.id === conversationId ? { ...c, lastMessage: msg, unreadCount: 0 } : c
    );
    generalService.saveConversations(convs);
    return msg;
  },

  getGlobalMessages: (): GlobalChatMessage[] => readNs('global_chat', DEFAULT_GLOBAL_CHAT),
  sendGlobalMessage: (content: string): GlobalChatMessage => {
    const me = generalService.getProfile();
    const msg: GlobalChatMessage = {
      id: `gen_global_${Date.now()}`,
      senderId: me.generalId,
      senderName: me.displayName,
      senderUsername: me.username,
      avatarUrl: me.avatarUrl,
      content,
      createdAt: new Date().toISOString(),
    };
    const list = [...generalService.getGlobalMessages(), msg];
    writeNs('global_chat', list);
    return msg;
  },

  getNotificationSettings: (): GeneralNotificationSettings =>
    readNs('notifications', {
      dmAlerts: true,
      groupAlerts: true,
      globalChatMentionsOnly: false,
      incomingCallRingtone: true,
    }),
  saveNotificationSettings: (settings: GeneralNotificationSettings) =>
    writeNs('notifications', settings),
};
