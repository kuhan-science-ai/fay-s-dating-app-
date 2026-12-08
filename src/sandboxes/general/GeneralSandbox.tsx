import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Check,
  ChevronLeft,
  Gift,
  Hash,
  Mail,
  Megaphone,
  Mic,
  MicOff,
  Palette,
  Phone,
  PhoneOff,
  Plus,
  Search,
  Send,
  Smile,
  Trash2,
  UserPlus,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { ProfileAvatar } from '../../components/ProfileAvatar';
import { ProfileModal } from './ProfileModal';
import { generalService, MOCK_GENERAL_PEERS } from './storage';
import { api } from '../../services/api';
import { wsClient } from '../../services/websocket';
import { applyTheme, getSavedTheme, THEMES, type ThemeId } from '../../services/theme';
import { pushBackHandler } from '../../services/backHandler';
import type {
  FriendRequest,
  GeneralCallSession,
  GeneralConversation,
  GeneralMessage,
  GeneralUserProfile,
  GlobalChatMessage,
} from './types';
import './GeneralSlixer.css';

type NavMode = 'dms' | 'community' | 'gaming' | 'clubs';
type ActiveChat =
  | { kind: 'dm'; id: string; title: string }
  | { kind: 'global'; id: 'global'; title: 'Global Chat' }
  | { kind: 'channel'; id: string; title: string };

const SERVERS: Record<
  Exclude<NavMode, 'dms'>,
  { name: string; members: string; groups: { name: string; items: [string, 'hash' | 'megaphone'][] }[] }
> = {
  community: {
    name: 'Slixer Community',
    members: 'Connect backend to load members',
    groups: [
      { name: '💬 COMMUNITY', items: [['general', 'hash'], ['global-chat', 'hash']] },
    ],
  },
  gaming: {
    name: 'Gaming Hub',
    members: 'Connect backend to load members',
    groups: [],
  },
  clubs: {
    name: 'Student Clubs',
    members: 'Connect backend to load members',
    groups: [],
  },
};

export const GeneralSandbox: React.FC = () => {
  const [navMode, setNavMode] = useState<NavMode>('dms');
  const [profile, setProfile] = useState<GeneralUserProfile>(() => generalService.getProfile());
  const [conversations, setConversations] = useState<GeneralConversation[]>(() =>
    generalService.getConversations()
  );
  const [activeChat, setActiveChat] = useState<ActiveChat | null>(null);
  const [dmMessages, setDmMessages] = useState<GeneralMessage[]>([]);
  const [globalMessages, setGlobalMessages] = useState<GlobalChatMessage[]>(() =>
    generalService.getGlobalMessages()
  );
  const [channelMessages, setChannelMessages] = useState<Record<string, GeneralMessage[]>>({});
  const [inputText, setInputText] = useState('');
  const [replyTo, setReplyTo] = useState<{ sender: string; text: string } | null>(null);
  const [activeCall, setActiveCall] = useState<GeneralCallSession | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [currentTheme, setCurrentTheme] = useState<ThemeId>(() => getSavedTheme());
  const [profileModal, setProfileModal] = useState<{ mode: 'self' | 'other'; user: GeneralUserProfile } | null>(null);
  const [friends, setFriends] = useState<GeneralUserProfile[]>(() => generalService.getFriends());
  const [incomingRequests, setIncomingRequests] = useState<FriendRequest[]>(() =>
    generalService.getIncomingRequests()
  );
  const [outgoingIds, setOutgoingIds] = useState<string[]>(() =>
    generalService.getOutgoingRequestIds()
  );
  const [showAddFriendsModal, setShowAddFriendsModal] = useState(false);
  const [showRequestsModal, setShowRequestsModal] = useState(false);
  const [friendSearchQuery, setFriendSearchQuery] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  const refreshSocialState = () => {
    setFriends(generalService.getFriends());
    setConversations(generalService.getConversations());
    setIncomingRequests(generalService.getIncomingRequests());
    setOutgoingIds(generalService.getOutgoingRequestIds());
  };

  const friendSearchResults = generalService.searchUsers(friendSearchQuery);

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
    if (!showRequestsModal) return;
    return pushBackHandler(() => {
      setShowRequestsModal(false);
      return true;
    });
  }, [showRequestsModal]);

  useEffect(() => {
    if (!profileModal) return;
    return pushBackHandler(() => {
      setProfileModal(null);
      return true;
    });
  }, [profileModal]);

  useEffect(() => {
    // Sync conversations & friend requests from NEXUS backend when available
    api.listConversations()
      .then((rows) => {
        if (Array.isArray(rows) && rows.length > 0) {
          setConversations(rows);
        }
      })
      .catch(() => {
        // Backend not hosted yet; keep local cache
      });
    if (activeChat?.kind === 'dm') {
      setDmMessages(generalService.getMessages(activeChat.id));
    }
  }, [activeChat]);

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

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || !activeChat) return;

    if (activeChat.kind === 'dm') {
      const sent = generalService.sendMessage(activeChat.id, trimmed, null);
      setDmMessages((prev) => [...prev, sent]);
      setConversations(generalService.getConversations());
    } else if (activeChat.kind === 'global') {
      const sent = generalService.sendGlobalMessage(trimmed);
      setGlobalMessages((prev) => [...prev, sent]);
    } else {
      const msg: GeneralMessage = {
        id: `chan_${Date.now()}`,
        conversationId: activeChat.id,
        senderId: profile.generalId,
        senderName: profile.displayName,
        senderUsername: profile.username,
        content: trimmed,
        createdAt: new Date().toISOString(),
        replyPreview: replyTo ? `${replyTo.sender}: ${replyTo.text}` : null,
      };
      setChannelMessages((prev) => ({
        ...prev,
        [activeChat.id]: [...(prev[activeChat.id] ?? []), msg],
      }));
    }
    setInputText('');
    setReplyTo(null);
  };

  const startCall = (title: string, mode: GeneralCallSession['mode']) => {
    setActiveCall({
      id: `call_${Date.now()}`,
      conversationId: activeChat?.id ?? 'voice_room',
      title,
      mode,
      participants: [profile.displayName, title],
      startedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isMuted: false,
      isCameraOn: mode === 'video' || mode === 'group_video',
    });
  };

  if (activeCall) {
    return (
      <div className="mobile-call-overlay">
        <div className="mobile-call-header">
          <span className="sandbox-badge general">GENERAL • {activeCall.mode.replace('_', ' ').toUpperCase()}</span>
          <h2>{activeCall.title}</h2>
          <p>Connected since {activeCall.startedAt}</p>
        </div>
        <div className="mobile-call-grid">
          {activeCall.participants.map((p) => (
            <div key={p} className="mobile-call-tile">
              <ProfileAvatar name={p} size={56} />
              <span>{p}</span>
            </div>
          ))}
        </div>
        <div className="mobile-call-controls">
          <button
            type="button"
            className={`call-ctrl-btn ${activeCall.isMuted ? 'is-off' : ''}`}
            onClick={() => setActiveCall({ ...activeCall, isMuted: !activeCall.isMuted })}
            aria-label="Toggle microphone"
          >
            {activeCall.isMuted ? <MicOff size={22} /> : <Mic size={22} />}
          </button>
          <button
            type="button"
            className={`call-ctrl-btn ${!activeCall.isCameraOn ? 'is-off' : ''}`}
            onClick={() => setActiveCall({ ...activeCall, isCameraOn: !activeCall.isCameraOn })}
            aria-label="Toggle camera"
          >
            {activeCall.isCameraOn ? <Video size={22} /> : <VideoOff size={22} />}
          </button>
          <button
            type="button"
            className="call-ctrl-btn is-end"
            onClick={() => setActiveCall(null)}
            aria-label="End call"
          >
            <PhoneOff size={22} />
          </button>
        </div>
      </div>
    );
  }

  // Shared Chat View for DMs, Global Chat, and Server Channels
  if (activeChat) {
    const renderedMessages =
      activeChat.kind === 'dm'
        ? dmMessages.map((m) => ({
            id: m.id,
            sender: m.senderName,
            time: new Date(m.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
            text: m.content,
            reply: m.replyPreview,
          }))
        : activeChat.kind === 'global'
        ? globalMessages.map((gm) => ({
            id: gm.id,
            sender: gm.senderName,
            time: new Date(gm.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
            text: gm.content,
            reply: null,
          }))
        : (channelMessages[activeChat.id] ?? [
            {
              id: 'welcome',
              conversationId: activeChat.id,
              senderId: 'sys',
              senderName: 'Slixer Bot',
              senderUsername: 'bot',
              content: `Welcome to #${activeChat.title}! Start the conversation.`,
              createdAt: new Date().toISOString(),
            },
          ]).map((m) => ({
            id: m.id,
            sender: m.senderName,
            time: new Date(m.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
            text: m.content,
            reply: m.replyPreview,
          }));

    return (
      <div className="slixer-general-shell">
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
              style={{ display: 'flex', alignItems: 'center', gap: 9, flex: 1, minWidth: 0, cursor: activeChat.kind === 'dm' ? 'pointer' : 'default' }}
              onClick={() => {
                if (activeChat.kind === 'dm') {
                  const peer = MOCK_GENERAL_PEERS.find((p) => p.displayName === activeChat.title) ?? MOCK_GENERAL_PEERS[0];
                  setProfileModal({ mode: 'other', user: peer });
                }
              }}
            >
              <ProfileAvatar name={activeChat.kind === 'global' ? '#' : activeChat.title} size={40} />
              <h2>{activeChat.kind === 'channel' ? `# ${activeChat.title}` : activeChat.title}</h2>
            </div>
            <div className="slixer-chat-tools">
              <button type="button" onClick={() => startCall(activeChat.title, 'voice')} aria-label="Voice call">
                <Phone size={20} />
              </button>
              <button type="button" onClick={() => startCall(activeChat.title, 'video')} aria-label="Video call">
                <Video size={20} />
              </button>
              <button type="button" aria-label="Search">
                <Search size={20} />
              </button>
            </div>
          </header>

          <div className="slixer-message-list">
            {renderedMessages.map((m) => (
              <article
                key={m.id}
                className="slixer-message"
                onDoubleClick={() => setReplyTo({ sender: m.sender, text: m.text })}
              >
                <ProfileAvatar name={m.sender} size={42} />
                <div className="slixer-message-body">
                  {m.reply && (
                    <div className="slixer-reply-preview">
                      <span>{m.reply}</span>
                    </div>
                  )}
                  <div className="slixer-message-heading">
                    <strong>{m.sender}</strong>
                    <time>{m.time}</time>
                  </div>
                  <div className="slixer-message-text">{m.text}</div>
                </div>
              </article>
            ))}
            <div ref={endRef} />
          </div>

          {replyTo && (
            <div className="mobile-reply-bar">
              <span>Replying to {replyTo.sender}: {replyTo.text}</span>
              <button type="button" onClick={() => setReplyTo(null)} aria-label="Cancel reply">
                <X size={16} />
              </button>
            </div>
          )}

          <div className="slixer-composer-wrap">
            <form className="slixer-composer" onSubmit={handleSend}>
              <button type="button" aria-label="Attach"><Plus size={20} /></button>
              <input
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={`Message ${activeChat.title}`}
                autoComplete="off"
              />
              <button type="button" aria-label="Gift"><Gift size={20} /></button>
              <button type="button" aria-label="Emoji"><Smile size={20} /></button>
              <button type="submit" aria-label="Send"><Send size={20} /></button>
            </form>
          </div>
        </section>

        {showAddFriendsModal && (
        <div className="slixer-modal-backdrop" onClick={() => setShowAddFriendsModal(false)}>
          <div className="slixer-modal" onClick={(e) => e.stopPropagation()}>
            <div className="slixer-modal-header">
              <h3>Find Friends</h3>
              <button type="button" onClick={() => setShowAddFriendsModal(false)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="slixer-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <input
                type="text"
                value={friendSearchQuery}
                onChange={(e) => setFriendSearchQuery(e.target.value)}
                placeholder="Search by username or name..."
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: 8,
                  border: '1px solid rgba(255,255,255,0.12)',
                  background: 'rgba(255,255,255,0.06)',
                  color: 'inherit',
                }}
              />
              {friendSearchResults.length === 0 ? (
                <p style={{ opacity: 0.7, fontSize: 13 }}>No matching users found.</p>
              ) : (
                friendSearchResults.map((user) => {
                  const isFriend = friends.some((f) => f.generalId === user.generalId);
                  const isRequested = outgoingIds.includes(user.generalId);
                  return (
                    <div
                      key={user.generalId}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'rgba(255,255,255,0.04)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <ProfileAvatar name={user.displayName} size={36} />
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>{user.displayName}</div>
                          <div style={{ fontSize: 12, opacity: 0.7 }}>@{user.username}</div>
                        </div>
                      </div>
                      {isFriend ? (
                        <span style={{ fontSize: 12, opacity: 0.7 }}>Friends</span>
                      ) : isRequested ? (
                        <span style={{ fontSize: 12, opacity: 0.7 }}>Requested</span>
                      ) : (
                        <button
                          type="button"
                          className="slixer-act-btn accent"
                          onClick={() => {
                            generalService.sendFriendRequest(user);
                            refreshSocialState();
                          }}
                        >
                          <UserPlus size={14} />
                          <span>Add</span>
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {showRequestsModal && (
        <div className="slixer-modal-backdrop" onClick={() => setShowRequestsModal(false)}>
          <div className="slixer-modal" onClick={(e) => e.stopPropagation()}>
            <div className="slixer-modal-header">
              <h3>Friend Requests ({incomingRequests.length})</h3>
              <button type="button" onClick={() => setShowRequestsModal(false)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="slixer-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {incomingRequests.length === 0 ? (
                <p style={{ opacity: 0.7, fontSize: 13 }}>No pending friend requests.</p>
              ) : (
                incomingRequests.map((req) => (
                  <div
                    key={req.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: 'rgba(255,255,255,0.04)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <ProfileAvatar name={req.fromUser.displayName} size={36} />
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 14 }}>{req.fromUser.displayName}</div>
                        <div style={{ fontSize: 12, opacity: 0.7 }}>@{req.fromUser.username}</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        aria-label="Accept friend request"
                        title="Accept"
                        onClick={() => {
                          generalService.acceptFriendRequest(req.id);
                          refreshSocialState();
                        }}
                        style={{
                          background: '#22c55e',
                          color: '#fff',
                          border: 'none',
                          borderRadius: 6,
                          padding: '6px 8px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                        }}
                      >
                        <Check size={16} />
                      </button>
                      <button
                        type="button"
                        aria-label="Decline friend request"
                        title="Decline"
                        onClick={() => {
                          generalService.declineFriendRequest(req.id);
                          refreshSocialState();
                        }}
                        style={{
                          background: '#ef4444',
                          color: '#fff',
                          border: 'none',
                          borderRadius: 6,
                          padding: '6px 8px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                        }}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {profileModal && (
          <ProfileModal
            mode={profileModal.mode}
            profile={profileModal.user}
            onClose={() => setProfileModal(null)}
            onSaveSelf={(updated) => {
              setProfile(updated);
              generalService.saveProfile(updated);
            }}
            onMessagePeer={(peer) => {
              setProfileModal(null);
              setActiveChat({ kind: 'dm', id: 'gen_conv_dm_01', title: peer.displayName });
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

  const currentServer = navMode !== 'dms' ? SERVERS[navMode] : null;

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
          ●
        </button>
        <div className="slixer-rail-divider" />
        <div className="slixer-rail-spacer" />
      </aside>

      {/* Adjacent Navigation Panel */}
      <section className="slixer-nav-panel">
        <header className="slixer-panel-header">
          {navMode === 'dms' ? (
            <>
              <h1>Messages</h1>
              <div className="slixer-panel-actions">
                <button type="button" className="slixer-act-btn" aria-label="Search">
                  <Search size={18} />
                </button>
                <button
                  type="button"
                  className="slixer-act-btn"
                  aria-label="Requests"
                  onClick={() => {
                    refreshSocialState();
                    setShowRequestsModal(true);
                  }}
                >
                  <Mail size={16} />
                  <span>{incomingRequests.length}</span>
                </button>
                <button
                  type="button"
                  className="slixer-act-btn"
                  onClick={() => {
                    refreshSocialState();
                    setFriendSearchQuery('');
                    setShowAddFriendsModal(true);
                  }}
                >
                  <UserPlus size={16} />
                  <span>Add Friends</span>
                </button>
                <button type="button" className="slixer-act-btn accent" aria-label="New message">
                  <Plus size={20} />
                </button>
              </div>
            </>
          ) : (
            currentServer && (
              <div className="slixer-server-heading">
                <h2>{currentServer.name}</h2>
                <p>{currentServer.members}</p>
                <div className="slixer-server-search">
                  <button type="button" className="search-wide">
                    <Search size={16} />
                    <span>Search</span>
                  </button>
                  <button type="button" className="invite" aria-label="Invite">
                    <UserPlus size={18} />
                  </button>
                </div>
              </div>
            )
          )}
        </header>

        <div className="slixer-nav-content">
          {navMode === 'dms' ? (
            <>
              {/* Global Chat directly below top DM controls */}
              <button
                type="button"
                className="slixer-nav-row global-entry"
                onClick={() => setActiveChat({ kind: 'global', id: 'global', title: 'Global Chat' })}
              >
                <ProfileAvatar name="#" size={42} />
                <div className="slixer-row-copy">
                  <strong>Global Chat</strong>
                  <span>Community-wide conversation</span>
                </div>
                <span className="slixer-row-time">LIVE</span>
              </button>

              <div className="slixer-section-label">DIRECT MESSAGES</div>
              {sortedConversations.map((conv) => {
                const peerId = conv.memberIds.find((id) => id !== profile.generalId);
                return (
                  <div key={conv.id} className="slixer-nav-row" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button
                      type="button"
                      style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, background: 'none', border: 'none', color: 'inherit', textAlign: 'left', cursor: 'pointer', padding: 0 }}
                      onClick={() => setActiveChat({ kind: 'dm', id: conv.id, title: conv.title })}
                    >
                      <ProfileAvatar name={conv.title} size={42} />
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
                    {peerId && (
                      <button
                        type="button"
                        aria-label={`Remove ${conv.title}`}
                        title="Remove contact"
                        onClick={() => {
                          generalService.removeFriend(peerId);
                          refreshSocialState();
                        }}
                        style={{ background: 'none', border: 'none', color: 'var(--text-muted, #94a3b8)', cursor: 'pointer', padding: 4 }}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                );
              })}
            </>
          ) : (
            currentServer?.groups.map((g) => (
              <div key={g.name}>
                <div className="slixer-section-label">{g.name} ⌄</div>
                {g.items.map(([name, type]) => (
                  <button
                    key={name}
                    type="button"
                    className="slixer-nav-row"
                    onClick={() => setActiveChat({ kind: 'channel', id: `${navMode}_${name}`, title: name })}
                  >
                    {type === 'hash' ? <Hash size={20} /> : <Megaphone size={20} />}
                    <div className="slixer-row-copy">
                      <strong>{name}</strong>
                    </div>
                  </button>
                ))}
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
          <ProfileAvatar name={profile.displayName} user={{ avatar_url: profile.avatarUrl }} size={40} />
          <div className="slixer-user-meta">
            <strong>{profile.displayName}</strong>
            <span>Online</span>
          </div>
        </div>
        <button
          type="button"
          className="slixer-act-btn"
          style={{ width: 40, height: 40 }}
          onClick={() => setSettingsOpen(true)}
          aria-label="Appearance Settings"
        >
          <Palette size={18} />
        </button>
        <button type="button" className="slixer-act-btn" style={{ width: 40, height: 40 }} aria-label="Notifications">
          <Bell size={18} />
        </button>
      </footer>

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
                      applyTheme(theme.id);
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
          </div>
        </div>
      )}
      {showAddFriendsModal && (
        <div className="slixer-modal-backdrop" onClick={() => setShowAddFriendsModal(false)}>
          <div className="slixer-modal" onClick={(e) => e.stopPropagation()}>
            <div className="slixer-modal-header">
              <h3>Find Friends</h3>
              <button type="button" onClick={() => setShowAddFriendsModal(false)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="slixer-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <input
                type="text"
                value={friendSearchQuery}
                onChange={(e) => setFriendSearchQuery(e.target.value)}
                placeholder="Search by username or name..."
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: 8,
                  border: '1px solid rgba(255,255,255,0.12)',
                  background: 'rgba(255,255,255,0.06)',
                  color: 'inherit',
                }}
              />
              {friendSearchResults.length === 0 ? (
                <p style={{ opacity: 0.7, fontSize: 13 }}>No matching users found.</p>
              ) : (
                friendSearchResults.map((user) => {
                  const isFriend = friends.some((f) => f.generalId === user.generalId);
                  const isRequested = outgoingIds.includes(user.generalId);
                  return (
                    <div
                      key={user.generalId}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'rgba(255,255,255,0.04)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <ProfileAvatar name={user.displayName} size={36} />
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>{user.displayName}</div>
                          <div style={{ fontSize: 12, opacity: 0.7 }}>@{user.username}</div>
                        </div>
                      </div>
                      {isFriend ? (
                        <span style={{ fontSize: 12, opacity: 0.7 }}>Friends</span>
                      ) : isRequested ? (
                        <span style={{ fontSize: 12, opacity: 0.7 }}>Requested</span>
                      ) : (
                        <button
                          type="button"
                          className="slixer-act-btn accent"
                          onClick={() => {
                            generalService.sendFriendRequest(user);
                            refreshSocialState();
                          }}
                        >
                          <UserPlus size={14} />
                          <span>Add</span>
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {showRequestsModal && (
        <div className="slixer-modal-backdrop" onClick={() => setShowRequestsModal(false)}>
          <div className="slixer-modal" onClick={(e) => e.stopPropagation()}>
            <div className="slixer-modal-header">
              <h3>Friend Requests ({incomingRequests.length})</h3>
              <button type="button" onClick={() => setShowRequestsModal(false)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="slixer-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {incomingRequests.length === 0 ? (
                <p style={{ opacity: 0.7, fontSize: 13 }}>No pending friend requests.</p>
              ) : (
                incomingRequests.map((req) => (
                  <div
                    key={req.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: 'rgba(255,255,255,0.04)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <ProfileAvatar name={req.fromUser.displayName} size={36} />
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 14 }}>{req.fromUser.displayName}</div>
                        <div style={{ fontSize: 12, opacity: 0.7 }}>@{req.fromUser.username}</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        aria-label="Accept friend request"
                        title="Accept"
                        onClick={() => {
                          generalService.acceptFriendRequest(req.id);
                          refreshSocialState();
                        }}
                        style={{
                          background: '#22c55e',
                          color: '#fff',
                          border: 'none',
                          borderRadius: 6,
                          padding: '6px 8px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                        }}
                      >
                        <Check size={16} />
                      </button>
                      <button
                        type="button"
                        aria-label="Decline friend request"
                        title="Decline"
                        onClick={() => {
                          generalService.declineFriendRequest(req.id);
                          refreshSocialState();
                        }}
                        style={{
                          background: '#ef4444',
                          color: '#fff',
                          border: 'none',
                          borderRadius: 6,
                          padding: '6px 8px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                        }}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {profileModal && (
        <ProfileModal
          mode={profileModal.mode}
          profile={profileModal.user}
          onClose={() => setProfileModal(null)}
          onSaveSelf={(updated) => {
            setProfile(updated);
            generalService.saveProfile(updated);
          }}
          onMessagePeer={(peer) => {
            setProfileModal(null);
            setActiveChat({ kind: 'dm', id: 'gen_conv_dm_01', title: peer.displayName });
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
