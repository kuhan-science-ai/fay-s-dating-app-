import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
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
  UserPlus,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { ProfileAvatar } from '../../components/ProfileAvatar';
import { ProfileModal } from './ProfileModal';
import { generalService, MOCK_GENERAL_PEERS } from './storage';
import { applyTheme, getSavedTheme, THEMES, type ThemeId } from '../../services/theme';
import type {
  GeneralCallSession,
  GeneralConversation,
  GeneralMessage,
  GeneralUserProfile,
  GlobalChatMessage,
} from './types';
import './GeneralSlixer.css';

type NavMode = 'dms' | 'iiser' | 'gaming' | 'clubs';
type ActiveChat =
  | { kind: 'dm'; id: string; title: string }
  | { kind: 'global'; id: 'global'; title: 'Global Chat' }
  | { kind: 'channel'; id: string; title: string };

const SERVERS: Record<
  Exclude<NavMode, 'dms'>,
  { name: string; members: string; groups: { name: string; items: [string, 'hash' | 'megaphone'][] }[] }
> = {
  iiser: {
    name: 'IISER Community',
    members: '1,248 Members • Discoverable',
    groups: [
      { name: '📢 IMPORTANT', items: [['announcements', 'megaphone'], ['events', 'megaphone'], ['updates', 'hash']] },
      { name: '💬 COMMUNITY', items: [['general', 'hash'], ['introductions', 'hash'], ['questions', 'hash']] },
      { name: '📚 ACADEMICS', items: [['biology', 'hash'], ['chemistry', 'hash'], ['physics', 'hash'], ['mathematics', 'hash']] },
    ],
  },
  gaming: {
    name: 'Gaming Hub',
    members: '842 Members • Discoverable',
    groups: [{ name: '🎮 MAIN', items: [['lobby', 'hash'], ['looking-for-group', 'hash'], ['game-clips', 'hash']] }],
  },
  clubs: {
    name: 'Student Clubs',
    members: '316 Members • Discoverable',
    groups: [{ name: '✨ CLUBS', items: [['club-lobby', 'hash'], ['events', 'hash'], ['design', 'hash']] }],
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
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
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
            sender: `${gm.senderName} • ${gm.iiserCampus}`,
            time: new Date(gm.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
            text: gm.content,
            reply: null,
          }))
        : (channelMessages[activeChat.id] ?? [
            {
              id: 'welcome',
              conversationId: activeChat.id,
              senderId: 'sys',
              senderName: 'IISER Bot',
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
        <button
          type="button"
          className={`slixer-rail-btn srv-1 ${navMode === 'iiser' ? 'active' : ''}`}
          onClick={() => setNavMode('iiser')}
          aria-label="IISER Community"
        >
          IC
        </button>
        <button
          type="button"
          className={`slixer-rail-btn srv-2 ${navMode === 'gaming' ? 'active' : ''}`}
          onClick={() => setNavMode('gaming')}
          aria-label="Gaming Hub"
        >
          GH
        </button>
        <button
          type="button"
          className={`slixer-rail-btn srv-3 ${navMode === 'clubs' ? 'active' : ''}`}
          onClick={() => setNavMode('clubs')}
          aria-label="Student Clubs"
        >
          SC
        </button>
        <button
          type="button"
          className="slixer-rail-btn add-srv"
          onClick={() => setNavMode('clubs')}
          aria-label="Add Server"
        >
          +
        </button>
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
                <button type="button" className="slixer-act-btn" aria-label="Requests">
                  <Mail size={16} />
                  <span>3</span>
                </button>
                <button type="button" className="slixer-act-btn">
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
              {sortedConversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  className="slixer-nav-row"
                  onClick={() => setActiveChat({ kind: 'dm', id: conv.id, title: conv.title })}
                >
                  <ProfileAvatar name={conv.title} size={42} />
                  <div className="slixer-row-copy">
                    <strong>{conv.title}</strong>
                    <span>{conv.lastMessage?.content ?? conv.subtitle ?? 'Tap to chat'}</span>
                  </div>
                  <span className="slixer-row-time">
                    {conv.lastMessage
                      ? new Date(conv.lastMessage.createdAt).toLocaleTimeString([], {
                          hour: 'numeric',
                          minute: '2-digit',
                        })
                      : ''}
                  </span>
                </button>
              ))}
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
            <span>{profile.iiserCampus} • Online</span>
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
