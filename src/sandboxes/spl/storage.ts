import {
  SplAnonymousIdentity,
  SplConversation,
  SplDiscoveryProfile,
  SplMessage,
  SplNotificationSettings,
  SplPrivacySettings,
} from './types';

const SPL_NS = 'iiser_spl_v1:';

const readSplNs = <T>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(`${SPL_NS}${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const writeSplNs = <T>(key: string, value: T): void => {
  try {
    localStorage.setItem(`${SPL_NS}${key}`, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in mock mode
  }
};

export const MOCK_SPL_IDENTITY: SplAnonymousIdentity = {
  splId: 'spl_anon_me_9f2a',
  splHandle: 'NebulaWalker_17',
  iiserVerifiedTag: 'IISER Verified',
  showIiserTag: true,
  interests: ['Astrophysics', 'Indie Music', 'Late Night Walks', 'Sci-Fi'],
  promptBio: 'Looking for someone to debate the Fermi paradox over filter coffee.',
  ageVerified18Plus: true,
};

const DEFAULT_SPL_CONVERSATIONS: SplConversation[] = [
  {
    id: 'spl_conv_01',
    peerSplId: 'spl_anon_77c1',
    peerSplHandle: 'StardustOwl_09',
    peerIiserTag: 'IISER Verified',
    isMutualMatch: true,
    unreadCount: 1,
    lastMessage: {
      id: 'spl_msg_02',
      splConversationId: 'spl_conv_01',
      senderSplId: 'spl_anon_77c1',
      senderSplHandle: 'StardustOwl_09',
      content: 'Your prompt about the Fermi paradox made me laugh. Favorite sci-fi book?',
      createdAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
    },
  },
  {
    id: 'spl_conv_02',
    peerSplId: 'spl_anon_31b8',
    peerSplHandle: 'VelvetQuark_42',
    peerIiserTag: 'IISER Verified',
    isMutualMatch: true,
    unreadCount: 0,
    lastMessage: {
      id: 'spl_msg_04',
      splConversationId: 'spl_conv_02',
      senderSplId: 'spl_anon_me_9f2a',
      senderSplHandle: 'NebulaWalker_17',
      content: 'Definitely! Let’s keep chatting here anonymously first.',
      createdAt: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
    },
  },
];

const DEFAULT_SPL_MESSAGES: Record<string, SplMessage[]> = {
  spl_conv_01: [
    {
      id: 'spl_msg_01',
      splConversationId: 'spl_conv_01',
      senderSplId: 'spl_anon_me_9f2a',
      senderSplHandle: 'NebulaWalker_17',
      content: 'Hey! Saw we both matched on Astrophysics & Indie Music.',
      createdAt: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
    },
    {
      id: 'spl_msg_02',
      splConversationId: 'spl_conv_01',
      senderSplId: 'spl_anon_77c1',
      senderSplHandle: 'StardustOwl_09',
      content: 'Your prompt about the Fermi paradox made me laugh. Favorite sci-fi book?',
      createdAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
    },
  ],
  spl_conv_02: [
    {
      id: 'spl_msg_03',
      splConversationId: 'spl_conv_02',
      senderSplId: 'spl_anon_31b8',
      senderSplHandle: 'VelvetQuark_42',
      content: 'Hi! Anonymous coffee chat sometime this week?',
      createdAt: new Date(Date.now() - 1000 * 60 * 110).toISOString(),
    },
    {
      id: 'spl_msg_04',
      splConversationId: 'spl_conv_02',
      senderSplId: 'spl_anon_me_9f2a',
      senderSplHandle: 'NebulaWalker_17',
      content: 'Definitely! Let’s keep chatting here anonymously first.',
      createdAt: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
    },
  ],
};

const DEFAULT_SPL_DISCOVERY: SplDiscoveryProfile[] = [
  {
    splId: 'spl_anon_55d2',
    splHandle: 'CrimsonPhoton_88',
    iiserVerifiedTag: 'IISER Verified',
    interests: ['Photography', 'Jazz', 'Quantum Computing', 'Hiking'],
    promptQuestion: 'Ideal weekend?',
    promptAnswer: 'Golden hour photo walk followed by vinyl records and chai.',
    compatibilityScore: 92,
  },
  {
    splId: 'spl_anon_19e4',
    splHandle: 'MidnightPeptide_23',
    iiserVerifiedTag: 'IISER Verified',
    interests: ['Molecular Bio', 'Baking', 'Board Games', 'Anime'],
    promptQuestion: 'Unpopular opinion?',
    promptAnswer: 'Mess idli at 2 AM hits harder than any 5-star brunch.',
    compatibilityScore: 87,
  },
  {
    splId: 'spl_anon_84a0',
    splHandle: 'SilentManifold_04',
    iiserVerifiedTag: null,
    interests: ['Topology', 'Chess', 'Lo-fi', 'Cycling'],
    promptQuestion: 'Green flag?',
    promptAnswer: 'Someone who respects quiet library hours and shares playlists.',
    compatibilityScore: 81,
  },
];

export const splService = {
  getIdentity: (): SplAnonymousIdentity => readSplNs('identity', MOCK_SPL_IDENTITY),
  saveIdentity: (identity: SplAnonymousIdentity) => writeSplNs('identity', identity),

  getConversations: (): SplConversation[] => readSplNs('conversations', DEFAULT_SPL_CONVERSATIONS),
  saveConversations: (convs: SplConversation[]) => writeSplNs('conversations', convs),

  getMessages: (splConversationId: string): SplMessage[] => {
    const all = readSplNs<Record<string, SplMessage[]>>('messages', DEFAULT_SPL_MESSAGES);
    return all[splConversationId] ?? [];
  },
  sendMessage: (
    splConversationId: string,
    content: string,
    replyTo?: { id: string; preview: string } | null
  ): SplMessage => {
    const me = splService.getIdentity();
    const msg: SplMessage = {
      id: `spl_msg_${Date.now()}`,
      splConversationId,
      senderSplId: me.splId,
      senderSplHandle: me.splHandle,
      content,
      createdAt: new Date().toISOString(),
      replyToId: replyTo?.id ?? null,
      replyPreview: replyTo?.preview ?? null,
    };
    const all = readSplNs<Record<string, SplMessage[]>>('messages', DEFAULT_SPL_MESSAGES);
    all[splConversationId] = [...(all[splConversationId] ?? []), msg];
    writeSplNs('messages', all);

    const convs = splService.getConversations().map((c) =>
      c.id === splConversationId ? { ...c, lastMessage: msg, unreadCount: 0 } : c
    );
    splService.saveConversations(convs);
    return msg;
  },

  getDiscoveryProfiles: (): SplDiscoveryProfile[] => readSplNs('discovery', DEFAULT_SPL_DISCOVERY),
  saveDiscoveryProfiles: (profiles: SplDiscoveryProfile[]) => writeSplNs('discovery', profiles),

  getPrivacySettings: (): SplPrivacySettings =>
    readSplNs('privacy', {
      discoverableInDating: true,
      showIiserVerifiedTag: true,
      allowIncomingRequests: true,
      blurUntilMutualMatch: true,
    }),
  savePrivacySettings: (settings: SplPrivacySettings) => writeSplNs('privacy', settings),

  getNotificationSettings: (): SplNotificationSettings =>
    readSplNs('notifications', {
      anonymousMessageAlerts: true,
      mutualMatchAlerts: true,
      hideMessagePreviewOnLockscreen: true,
    }),
  saveNotificationSettings: (settings: SplNotificationSettings) =>
    writeSplNs('notifications', settings),
};
