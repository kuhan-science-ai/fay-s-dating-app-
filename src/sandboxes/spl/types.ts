/**
 * SANDBOX B: SPL (Anonymous Social & 18+ Dating)
 *
 * STRICT ISOLATION RULES:
 * - No real names, no profile pictures, no emails, no phone numbers.
 * - No generalUserId or any link to Sandbox A.
 * - Only splId + splHandle + optional IISER verified tag.
 */

export interface SplAnonymousIdentity {
  splId: string;
  splHandle: string;
  iiserVerifiedTag: string | null; // e.g. "IISER Verified" — never reveals campus/name if hidden
  showIiserTag: boolean;
  interests: string[];
  promptBio: string;
  ageVerified18Plus: boolean;
}

export interface SplMessage {
  id: string;
  splConversationId: string;
  senderSplId: string;
  senderSplHandle: string;
  content: string;
  createdAt: string;
  replyToId?: string | null;
  replyPreview?: string | null;
  isDeleted?: boolean;
}

export interface SplConversation {
  id: string;
  peerSplId: string;
  peerSplHandle: string;
  peerIiserTag: string | null;
  isMutualMatch: boolean;
  unreadCount: number;
  lastMessage?: SplMessage | null;
}

export interface SplDiscoveryProfile {
  splId: string;
  splHandle: string;
  iiserVerifiedTag: string | null;
  interests: string[];
  promptQuestion: string;
  promptAnswer: string;
  compatibilityScore: number;
  likedByMe?: boolean;
  blocked?: boolean;
}

export interface SplPrivacySettings {
  discoverableInDating: boolean;
  showIiserVerifiedTag: boolean;
  allowIncomingRequests: boolean;
  blurUntilMutualMatch: boolean;
}

export interface SplNotificationSettings {
  anonymousMessageAlerts: boolean;
  mutualMatchAlerts: boolean;
  hideMessagePreviewOnLockscreen: boolean;
}
