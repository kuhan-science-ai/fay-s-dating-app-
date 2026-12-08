import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  ChevronLeft,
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
import { ProfileModal } from './ProfileModal';
import { generalService } from './storage';
import { chatApi } from '../../services/chatApi';
import { applyTheme, getSavedTheme, THEMES, type ThemeId } from '../../services/theme';
import { pushBackHandler } from '../../services/backHandler';
import type {
  GeneralCallSession,
  GeneralConversation,
  GeneralMessage,
  GeneralUserProfile,
} from './types';
import './GeneralSlixer.css';

type NavMode = 'dms' | string;
type ActiveChat =
  | { kind: 'dm'; id: string; title: string }
  | { kind: 'global'; id: 'global'; title: 'Global Chat' }
  | { kind: 'channel'; id: string; title: string };

type GeneralServer = { id: string; name: string; memberCount: number; channels: Array<{ id: string; name: string }> };

export const GeneralSandbox: React.FC = () => {
  const [navMode, setNavMode] = useState<NavMode>('dms');
  const [profile, setProfile] = useState<GeneralUserProfile>(() => generalService.getProfile());
  const [conversations, setConversations] = useState<GeneralConversation[]>([]);
  const [activeChat, setActiveChat] = useState<ActiveChat | null>(null);
  const [dmMessages, setDmMessages] = useState<GeneralMessage[]>([]);
  const [globalMessages] = useState<GeneralMessage[]>([]);
  const [channelMessages, setChannelMessages] = useState<Record<string, GeneralMessage[]>>({});
  const [inputText, setInputText] = useState('');
  const [replyTo, setReplyTo] = useState<{ sender: string; text: string } | null>(null);
  const [activeCall, setActiveCall] = useState<GeneralCallSession | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [currentTheme, setCurrentTheme] = useState<ThemeId>(() => getSavedTheme());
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
    chatApi.conversations().then(({ conversations: rows }) => setConversations(rows.map((row) => ({ ...row, type: 'dm' as const, unreadCount: 0 })))).catch((error) => setChatError(error.message));
    chatApi.servers().then(({ servers: rows }) => setServers(rows)).catch((error) => setChatError(error.message));
    let socket: WebSocket | null = null;
    let retryTimer: number | undefined;
    let disposed = false;
    const connect = async () => {
      try {
        const socketUrl = await chatApi.socketUrl();
        if (disposed) return;
        socket = new WebSocket(socketUrl);
        socket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.event === 'message.new' && data.message) {
              const msg = data.message as GeneralMessage;
              if (activeChat?.kind === 'dm' && msg.conversationId === activeChat.id) setDmMessages((old) => old.some((m) => m.id === msg.id) ? old : [...old, msg]);
              if (activeChat?.kind === 'channel' && msg.conversationId === activeChat.id) setChannelMessages((old) => ({ ...old, [activeChat.id]: [...(old[activeChat.id] || []).filter((m) => m.id !== msg.id), msg] }));
              chatApi.conversations().then(({ conversations: rows }) => setConversations(rows.map((row) => ({ ...row, type: 'dm' as const, unreadCount: 0 })))).catch(() => {});
            }
          } catch { /* ignore malformed events */ }
        };
        socket.onclose = () => { if (!disposed) retryTimer = window.setTimeout(connect, 2000); };
      } catch { if (!disposed) retryTimer = window.setTimeout(connect, 3000); }
    };
    void connect();
    return () => { disposed = true; if (retryTimer) window.clearTimeout(retryTimer); socket?.close(); };
  }, [activeChat?.id, activeChat?.kind]);

  useEffect(() => {
    if (!activeChat) return;
    if (activeChat.kind === 'dm') chatApi.messages(activeChat.id).then(({ messages }) => setDmMessages(messages)).catch((error) => setChatError(error.message));
    if (activeChat.kind === 'channel') chatApi.channelMessages(activeChat.id).then(({ messages }) => setChannelMessages((old) => ({ ...old, [activeChat.id]: messages }))).catch((error) => setChatError(error.message));
    if (activeChat.kind === 'global') setChatError('Global chat is temporarily unavailable while the authenticated chat service is enabled.');
  }, [activeChat?.id, activeChat?.kind]);

  useEffect(() => {
    if (!showAddFriendsModal) return;
    const query = friendSearchQuery.trim();
    setFriendSearchResults([]);
    if (query.length < 2) { setSearchingPeople(false); return; }
    const timer = window.setTimeout(() => {
      setSearchingPeople(true);
      chatApi.searchUsers(query)
        .then(({ users }) => setFriendSearchResults(users.map((u) => ({ ...profile, ...u, status: 'offline' as const, privacy: profile.privacy }))))
        .catch((error) => setChatError(error.message))
        .finally(() => setSearchingPeople(false));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [friendSearchQuery, showAddFriendsModal]);

  useEffect(() => {
    if (!showServerDirectory) return;
    const timer = window.setTimeout(() => chatApi.discoverServers(serverSearch.trim()).then(({ servers: rows }) => setDiscoveredServers(rows)).catch((error) => setChatError(error.message)), 200);
    return () => window.clearTimeout(timer);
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

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || !activeChat) return;

    setBusy(true); setChatError('');
    try {
      if (activeChat.kind === 'dm') {
        const { message } = await chatApi.sendMessage(activeChat.id, trimmed);
        setDmMessages((prev) => [...prev.filter((m) => m.id !== message.id), message]);
      } else if (activeChat.kind === 'channel') {
        const { message } = await chatApi.sendChannelMessage(activeChat.id, trimmed);
        setChannelMessages((prev) => ({ ...prev, [activeChat.id]: [...(prev[activeChat.id] ?? []).filter((m) => m.id !== message.id), message] }));
      } else {
        throw new Error('Global chat is temporarily unavailable.');
      }
      setInputText(''); setReplyTo(null);
    } catch (error) { setChatError(error instanceof Error ? error.message : 'Message could not be sent.'); }
    finally { setBusy(false); }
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
        : (channelMessages[activeChat.id] ?? []).map((m) => ({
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
                  const peer = conversations.find((c) => c.id === activeChat.id);
                  const peerId = peer?.memberIds.find((id) => id !== profile.generalId);
                  const result = friendSearchResults.find((u) => u.generalId === peerId);
                  if (result) setProfileModal({ mode: 'other', user: result });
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
              <button type="submit" aria-label="Send" disabled={busy}><Send size={20} /></button>
            </form>
          </div>
        </section>

        {chatError && <div role="alert" style={{ position: 'absolute', left: 12, right: 12, bottom: 78, zIndex: 20, padding: '10px 12px', borderRadius: 10, background: 'rgba(127, 29, 29, 0.96)', color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>{chatError}<button type="button" aria-label="Dismiss" onClick={() => setChatError('')}><X size={16} /></button></div>}

      {profileModal && (
          <ProfileModal
            mode={profileModal.mode}
            profile={profileModal.user}
            onClose={() => setProfileModal(null)}
            onSaveSelf={(updated) => {
              setProfile(updated);
              generalService.saveProfile(updated);
            }}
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

  const currentServer = servers.find((server) => server.id === navMode) ?? null;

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
        {servers.map((server) => <button key={server.id} type="button" className={`slixer-rail-btn ${navMode === server.id ? 'active' : ''}`} title={server.name} aria-label={server.name} onClick={() => { setNavMode(server.id); setActiveChat(null); }}>{server.name.slice(0, 2).toUpperCase()}</button>)}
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
                  <button type="button" className="invite" aria-label="Add channel" onClick={() => { setChannelName(''); setShowCreateChannel(true); }}>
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
                <article className="directory-result" key={server.id}><ProfileAvatar name={server.name} size={44} /><div className="directory-result-copy"><strong>{server.name}</strong><span>{server.memberCount} members · {server.channels.length} channels</span></div><button type="button" className="chat-secondary-btn" disabled={busy} onClick={async () => { setBusy(true); setChatError(''); try { const { server: joined } = await chatApi.joinServer(server.id); setServers((old) => [...old, joined]); setNavMode(joined.id); setActiveChat(null); setShowServerDirectory(false); } catch (error) { setChatError(error instanceof Error ? error.message : 'Could not join server.'); } finally { setBusy(false); } }}>Join</button></article>
              ))}
              {discoveredServers.filter((server) => !servers.some((mine) => mine.id === server.id)).length === 0 && <div className="directory-empty"><span className="server-action-icon"><Search size={20} /></span><strong>No servers found</strong><p>Try another search, or create a server and invite people to join.</p></div>}
            </div>
          </section>
        </div>
      )}
      {showCreateServer && (
        <div className="slixer-modal-backdrop" onClick={() => setShowCreateServer(false)}>
          <form className="slixer-modal create-server-modal" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setChatError(''); try { const { server } = await chatApi.createServer(serverName.trim()); setServers((old) => [...old, server]); setNavMode(server.id); setActiveChat(null); setShowCreateServer(false); } catch (error) { setChatError(error instanceof Error ? error.message : 'Could not create server.'); } finally { setBusy(false); } }} onClick={(e) => e.stopPropagation()}>
            <div className="slixer-modal-header"><div><h3>Create your server</h3><p>Your group gets a home of its own.</p></div><button type="button" onClick={() => setShowCreateServer(false)} aria-label="Close"><X size={18} /></button></div>
            <div className="server-create-preview"><span className="server-action-icon"><Hash size={21} /></span><div><strong>A place for your group</strong><span>We’ll add a #general channel so you can start chatting right away.</span></div></div>
            <label className="server-form-label" htmlFor="server-name">Server name</label><input id="server-name" className="chat-form-input" autoFocus value={serverName} onChange={(e) => setServerName(e.target.value)} minLength={2} maxLength={64} placeholder="e.g. Friday Game Night" />
            <div className="server-form-footer"><span>{serverName.trim().length}/64</span><button type="submit" className="chat-primary-btn" disabled={busy || serverName.trim().length < 2}>{busy ? 'Creating…' : <><Plus size={17} /> Create server</>}</button></div>
          </form>
        </div>
      )}
      {showCreateChannel && currentServer && (
        <div className="slixer-modal-backdrop" onClick={() => setShowCreateChannel(false)}>
          <form className="slixer-modal create-server-modal" onSubmit={async (e) => { e.preventDefault(); setBusy(true); try { const { channel } = await chatApi.createChannel(currentServer.id, channelName); setServers((old) => old.map((server) => server.id === currentServer.id ? { ...server, channels: [...server.channels, channel] } : server)); setShowCreateChannel(false); } catch (error) { setChatError(error instanceof Error ? error.message : 'Could not create channel.'); } finally { setBusy(false); } }} onClick={(e) => e.stopPropagation()}>
            <div className="slixer-modal-header"><div><h3>Add a channel</h3><p>Create a new room in {currentServer.name}.</p></div><button type="button" onClick={() => setShowCreateChannel(false)} aria-label="Close"><X size={18} /></button></div>
            <label className="server-form-label" htmlFor="channel-name">Channel name</label><input id="channel-name" className="chat-form-input" autoFocus value={channelName} onChange={(e) => setChannelName(e.target.value)} maxLength={64} placeholder="project-chat" />
            <div className="server-form-footer"><span>Letters, numbers, and hyphens</span><button type="submit" className="chat-primary-btn" disabled={busy || !channelName.trim()}>{busy ? 'Adding…' : 'Add channel'}</button></div>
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
                  <button type="button" className="chat-secondary-btn" disabled={busy} onClick={async () => { setBusy(true); setChatError(''); try { const { conversation } = await chatApi.openDm(user.generalId); setConversations((old) => [{ ...conversation, type: 'dm', unreadCount: 0 }, ...old.filter((item) => item.id !== conversation.id)]); setActiveChat({ kind: 'dm', id: conversation.id, title: conversation.title }); setShowAddFriendsModal(false); } catch (error) { setChatError(error instanceof Error ? error.message : 'Could not start chat.'); } finally { setBusy(false); } }}><MessageCircle size={16} /><span>Message</span></button>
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
};
