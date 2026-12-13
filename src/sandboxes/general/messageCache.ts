import { GeneralMessage } from './types';

const CACHE_PREFIX = 'slixer_msg_cache_v1_';
const MAX_CACHED_MESSAGES = 50;

export interface MessageCacheSnapshot {
  dms: Record<string, GeneralMessage[]>;
  channels: Record<string, GeneralMessage[]>;
  global: GeneralMessage[];
}

const emptySnapshot = (): MessageCacheSnapshot => ({
  dms: {},
  channels: {},
  global: [],
});

const trimMessages = (list: GeneralMessage[]): GeneralMessage[] =>
  list.filter((m) => !m.isPending).slice(-MAX_CACHED_MESSAGES);

export const loadMessageCache = (userId: string): MessageCacheSnapshot => {
  if (!userId) return emptySnapshot();
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${userId}`);
    if (!raw) return emptySnapshot();
    const parsed = JSON.parse(raw) as Partial<MessageCacheSnapshot>;
    return {
      dms: parsed.dms && typeof parsed.dms === 'object' ? parsed.dms : {},
      channels: parsed.channels && typeof parsed.channels === 'object' ? parsed.channels : {},
      global: Array.isArray(parsed.global) ? parsed.global : [],
    };
  } catch {
    return emptySnapshot();
  }
};

export const saveMessageCache = (userId: string, snapshot: MessageCacheSnapshot): void => {
  if (!userId) return;
  try {
    const trimmedDms: Record<string, GeneralMessage[]> = {};
    for (const [id, list] of Object.entries(snapshot.dms)) {
      if (list.length > 0) trimmedDms[id] = trimMessages(list);
    }
    const trimmedChannels: Record<string, GeneralMessage[]> = {};
    for (const [id, list] of Object.entries(snapshot.channels)) {
      if (list.length > 0) trimmedChannels[id] = trimMessages(list);
    }
    const payload: MessageCacheSnapshot = {
      dms: trimmedDms,
      channels: trimmedChannels,
      global: trimMessages(snapshot.global),
    };
    localStorage.setItem(`${CACHE_PREFIX}${userId}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
};
