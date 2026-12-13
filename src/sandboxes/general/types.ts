export interface GeneralUserProfile {
  generalId: string;
  profileId?: string;
  authUserId?: string;
  username: string;
  displayName: string;
  pronouns?: string;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  campus?: string;
  department: string;
  batchYear: string;
  bio: string;
  status: 'online' | 'idle' | 'dnd' | 'offline';
  privacy: {
    showCampus: boolean;
    showDepartment: boolean;
    allowCalls: boolean;
  };
}

export interface GeneralReaction {
  emoji: string;
  count: number;
  userIds: string[];
}

export interface ReplyPreviewData {
  id: string;
  sender: string;
  username?: string;
  avatarUrl?: string | null;
  content: string;
}

export interface GeneralMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderUsername: string;
  avatarUrl?: string | null;
  senderAvatarUrl?: string | null;
  content: string;
  createdAt: string;
  replyToId?: string | null;
  replyPreview?: ReplyPreviewData | string | null;
  reactions?: GeneralReaction[];
  isDeleted?: boolean;
  clientRequestId?: string;
  isPending?: boolean;
}

export interface GeneralConversation {
  id: string;
  type: 'dm' | 'group';
  title: string;
  subtitle?: string;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  memberIds: string[];
  unreadCount: number;
  lastMessage?: GeneralMessage | null;
}

export interface GlobalChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderUsername: string;
  avatarUrl?: string | null;
  content: string;
  createdAt: string;
  reactions?: GeneralReaction[];
}

export interface GeneralCallSession {
  id: string;
  conversationId: string;
  title: string;
  mode: 'voice' | 'video' | 'group_voice' | 'group_video';
  participants: string[];
  startedAt: string;
  isMuted: boolean;
  isCameraOn: boolean;
}

export interface GeneralNotificationSettings {
  dmAlerts: boolean;
  groupAlerts: boolean;
  globalChatMentionsOnly: boolean;
  incomingCallRingtone: boolean;
}

export interface FriendRequest {
  id: string;
  fromUser: GeneralUserProfile;
  toUserId: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}
