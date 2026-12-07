import {
  GeneralConversation,
  GeneralMessage,
  GeneralNotificationSettings,
  GeneralUserProfile,
  GlobalChatMessage,
} from './types';

const GENERAL_NS = 'iiser_general_v1:';

const readNs = <T>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(`${GENERAL_NS}${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const writeNs = <T>(key: string, value: T): void => {
  try {
    localStorage.setItem(`${GENERAL_NS}${key}`, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in mock mode
  }
};

export const MOCK_GENERAL_ME: GeneralUserProfile = {
  generalId: 'gen_user_me_01',
  username: 'kuhan_phy',
  displayName: 'Kuhan R.',
  avatarUrl: null,
  iiserCampus: 'IISER Tirupati',
  department: 'Physics',
  batchYear: 'BS-MS 2023',
  bio: 'Quantum optics & late-night mess chai. Building IISER Connect.',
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
    iiserCampus: 'IISER Pune',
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
    iiserCampus: 'IISER Kolkata',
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
    iiserCampus: 'IISER Mohali',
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
  saveProfile: (profile: GeneralUserProfile) => {
    writeNs('profile', profile);
    window.dispatchEvent(new CustomEvent('slixer-profile-updated', { detail: profile }));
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
      iiserCampus: me.iiserCampus,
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
