import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Globe,
  MessageSquare,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Send,
  Shield,
  User,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { ProfileAvatar } from '../../components/ProfileAvatar';
import { MessageReplyPreview } from '../../components/MessageReplyPreview';
import { generalService, MOCK_GENERAL_PEERS } from './storage';
import {
  GeneralCallSession,
  GeneralConversation,
  GeneralMessage,
  GeneralNotificationSettings,
  GeneralUserProfile,
  GlobalChatMessage,
} from './types';

type GeneralTab = 'chats' | 'global' | 'calls' | 'profile';

export const GeneralSandbox: React.FC = () => {
  const [tab, setTab] = useState<GeneralTab>('chats');
  const [profile, setProfile] = useState<GeneralUserProfile>(() => generalService.getProfile());
  const [conversations, setConversations] = useState<GeneralConversation[]>(() =>
    generalService.getConversations()
  );
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<GeneralMessage[]>([]);
  const [globalMessages, setGlobalMessages] = useState<GlobalChatMessage[]>(() =>
    generalService.getGlobalMessages()
  );
  const [notifSettings, setNotifSettings] = useState<GeneralNotificationSettings>(() =>
    generalService.getNotificationSettings()
  );
  const [inputText, setInputText] = useState('');
  const [globalInput, setGlobalInput] = useState('');
  const [replyTo, setReplyTo] = useState<GeneralMessage | null>(null);
  const [activeCall, setActiveCall] = useState<GeneralCallSession | null>(null);
  const [viewingPeer, setViewingPeer] = useState<GeneralUserProfile | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const activeConv = conversations.find((c) => c.id === activeConvId) ?? null;

  useEffect(() => {
    if (activeConvId) {
      setMessages(generalService.getMessages(activeConvId));
    } else {
      setMessages([]);
    }
  }, [activeConvId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, globalMessages.length, tab, activeConvId]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || !activeConvId) return;
    const sent = generalService.sendMessage(
      activeConvId,
      trimmed,
      replyTo ? { id: replyTo.id, preview: replyTo.content } : null
    );
    setMessages((prev) => [...prev, sent]);
    setConversations(generalService.getConversations());
    setInputText('');
    setReplyTo(null);
  };

  const handleSendGlobal = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = globalInput.trim();
    if (!trimmed) return;
    const sent = generalService.sendGlobalMessage(trimmed);
    setGlobalMessages((prev) => [...prev, sent]);
    setGlobalInput('');
  };

  const startCall = (
    conv: GeneralConversation,
    mode: GeneralCallSession['mode']
  ) => {
    setActiveCall({
      id: `call_${Date.now()}`,
      conversationId: conv.id,
      title: conv.title,
      mode,
      participants: [profile.displayName, ...(conv.type === 'group' ? ['Ananya Sharma', 'Rohan Verma'] : [conv.title])],
      startedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isMuted: false,
      isCameraOn: mode === 'video' || mode === 'group_video',
    });
  };

  // Active Call Overlay
  if (activeCall) {
    return (
      <div className="mobile-call-overlay">
        <div className="mobile-call-header">
          <span className="sandbox-badge general">GENERAL SANDBOX • {activeCall.mode.replace('_', ' ').toUpperCase()}</span>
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

  // Full-screen Chat Thread on Mobile
  if (tab === 'chats' && activeConv) {
    return (
      <div className="mobile-chat-screen">
        <header className="mobile-chat-header">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setActiveConvId(null)}
            aria-label="Back to conversations"
          >
            <ArrowLeft size={20} />
          </button>
          <ProfileAvatar name={activeConv.title} size={34} />
          <div className="mobile-chat-title">
            <strong>{activeConv.title}</strong>
            <small>{activeConv.subtitle}</small>
          </div>
          <div className="mobile-chat-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={() =>
                startCall(activeConv, activeConv.type === 'group' ? 'group_voice' : 'voice')
              }
              aria-label="Voice call"
            >
              <Phone size={18} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() =>
                startCall(activeConv, activeConv.type === 'group' ? 'group_video' : 'video')
              }
              aria-label="Video call"
            >
              <Video size={18} />
            </button>
          </div>
        </header>

        <div className="mobile-messages-list">
          {messages.map((m) => {
            const isMine = m.senderId === profile.generalId;
            return (
              <div
                key={m.id}
                className={`mobile-msg-row ${isMine ? 'is-mine' : ''}`}
                onDoubleClick={() => setReplyTo(m)}
              >
                {!isMine && <ProfileAvatar name={m.senderName} size={30} />}
                <div className={`mobile-msg-bubble ${isMine ? 'is-mine' : ''}`}>
                  {!isMine && (
                    <div className="mobile-msg-sender">
                      <strong>{m.senderName}</strong>
                      <span>@{m.senderUsername}</span>
                    </div>
                  )}
                  {m.replyPreview && (
                    <MessageReplyPreview sender={m.senderName} content={m.replyPreview} />
                  )}
                  <p>{m.content}</p>
                  <time>
                    {new Date(m.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </time>
                </div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        {replyTo && (
          <div className="mobile-reply-bar">
            <span>Replying to {replyTo.senderName}: {replyTo.content}</span>
            <button type="button" onClick={() => setReplyTo(null)} aria-label="Cancel reply">
              <X size={16} />
            </button>
          </div>
        )}

        <form className="mobile-composer" onSubmit={handleSendMessage}>
          <input
            type="text"
            placeholder={`Message ${activeConv.title}...`}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
          />
          <button type="submit" disabled={!inputText.trim()} aria-label="Send message">
            <Send size={18} />
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="sandbox-shell general-theme">
      <div className="sandbox-content">
        {tab === 'chats' && (
          <div className="mobile-list-view">
            <div className="section-header">
              <h3>General Messages</h3>
              <span className="pill">{conversations.length} active</span>
            </div>
            <div className="conv-list">
              {conversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  className="conv-card"
                  onClick={() => setActiveConvId(conv.id)}
                >
                  <ProfileAvatar name={conv.title} size={44} />
                  <div className="conv-card-body">
                    <div className="conv-card-top">
                      <strong>{conv.title}</strong>
                      {conv.type === 'group' && <Users size={14} className="muted-icon" />}
                    </div>
                    <p className="conv-preview">
                      {conv.lastMessage?.content ?? conv.subtitle ?? 'No messages yet'}
                    </p>
                  </div>
                  {conv.unreadCount > 0 && <span className="unread-badge">{conv.unreadCount}</span>}
                </button>
              ))}
            </div>

            <div className="section-header" style={{ marginTop: 18 }}>
              <h3>IISER Directory</h3>
            </div>
            <div className="peer-strip">
              {MOCK_GENERAL_PEERS.map((peer) => (
                <button
                  key={peer.generalId}
                  type="button"
                  className="peer-chip"
                  onClick={() => setViewingPeer(peer)}
                >
                  <ProfileAvatar name={peer.displayName} size={36} />
                  <span>{peer.displayName}</span>
                  <small>{peer.iiserCampus}</small>
                </button>
              ))}
            </div>

            {viewingPeer && (
              <div className="modal-backdrop" onClick={() => setViewingPeer(null)}>
                <div className="modal-card" onClick={(e) => e.stopPropagation()}>
                  <div className="modal-header">
                    <ProfileAvatar name={viewingPeer.displayName} size={52} />
                    <div>
                      <h4>{viewingPeer.displayName}</h4>
                      <p>@{viewingPeer.username}</p>
                    </div>
                  </div>
                  <p className="modal-meta">
                    {viewingPeer.iiserCampus} • {viewingPeer.department} ({viewingPeer.batchYear})
                  </p>
                  <p className="modal-bio">{viewingPeer.bio}</p>
                  <button type="button" className="primary-btn" onClick={() => setViewingPeer(null)}>
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'global' && (
          <div className="mobile-chat-screen">
            <div className="global-banner">
              <Globe size={16} />
              <span>IISER Global Community Chat (General Sandbox Only)</span>
            </div>
            <div className="mobile-messages-list">
              {globalMessages.map((gm) => {
                const isMine = gm.senderId === profile.generalId;
                return (
                  <div key={gm.id} className={`mobile-msg-row ${isMine ? 'is-mine' : ''}`}>
                    {!isMine && <ProfileAvatar name={gm.senderName} size={30} />}
                    <div className={`mobile-msg-bubble ${isMine ? 'is-mine' : ''}`}>
                      <div className="mobile-msg-sender">
                        <strong>{gm.senderName}</strong>
                        <span>@{gm.senderUsername} • {gm.iiserCampus}</span>
                      </div>
                      <p>{gm.content}</p>
                      <time>
                        {new Date(gm.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </time>
                    </div>
                  </div>
                );
              })}
              <div ref={endRef} />
            </div>
            <form className="mobile-composer" onSubmit={handleSendGlobal}>
              <input
                type="text"
                placeholder="Message the IISER community..."
                value={globalInput}
                onChange={(e) => setGlobalInput(e.target.value)}
              />
              <button type="submit" disabled={!globalInput.trim()} aria-label="Send global message">
                <Send size={18} />
              </button>
            </form>
          </div>
        )}

        {tab === 'calls' && (
          <div className="mobile-list-view">
            <div className="section-header">
              <h3>Voice, Video & Group Calls</h3>
            </div>
            <p className="helper-text">
              Start an encrypted voice or video call with any General Sandbox contact or group.
            </p>
            <div className="conv-list">
              {conversations.map((conv) => (
                <div key={conv.id} className="conv-card">
                  <ProfileAvatar name={conv.title} size={42} />
                  <div className="conv-card-body">
                    <strong>{conv.title}</strong>
                    <p className="conv-preview">{conv.type === 'group' ? 'Group Call Ready' : 'Direct Call'}</p>
                  </div>
                  <div className="mobile-chat-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => startCall(conv, conv.type === 'group' ? 'group_voice' : 'voice')}
                      aria-label="Start voice call"
                    >
                      <Phone size={18} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => startCall(conv, conv.type === 'group' ? 'group_video' : 'video')}
                      aria-label="Start video call"
                    >
                      <Video size={18} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'profile' && (
          <div className="mobile-list-view">
            <div className="profile-hero">
              <ProfileAvatar name={profile.displayName} size={64} />
              <div>
                <h3>{profile.displayName}</h3>
                <p>@{profile.username} • {profile.iiserCampus}</p>
                <span className="pill">{profile.department} • {profile.batchYear}</span>
              </div>
            </div>

            <div className="settings-card">
              <h4><Shield size={16} /> General Privacy & Notifications</h4>
              <label className="toggle-row">
                <span>Show IISER Campus on profile</span>
                <input
                  type="checkbox"
                  checked={profile.privacy.showCampus}
                  onChange={(e) => {
                    const next = { ...profile, privacy: { ...profile.privacy, showCampus: e.target.checked } };
                    setProfile(next);
                    generalService.saveProfile(next);
                  }}
                />
              </label>
              <label className="toggle-row">
                <span>Allow incoming voice/video calls</span>
                <input
                  type="checkbox"
                  checked={profile.privacy.allowCalls}
                  onChange={(e) => {
                    const next = { ...profile, privacy: { ...profile.privacy, allowCalls: e.target.checked } };
                    setProfile(next);
                    generalService.saveProfile(next);
                  }}
                />
              </label>
              <label className="toggle-row">
                <span>DM & Group message alerts</span>
                <input
                  type="checkbox"
                  checked={notifSettings.dmAlerts}
                  onChange={(e) => {
                    const next = { ...notifSettings, dmAlerts: e.target.checked };
                    setNotifSettings(next);
                    generalService.saveNotificationSettings(next);
                  }}
                />
              </label>
            </div>
          </div>
        )}
      </div>

      <nav className="bottom-nav">
        <button type="button" className={tab === 'chats' ? 'active' : ''} onClick={() => setTab('chats')}>
          <MessageSquare size={20} />
          <span>Chats</span>
        </button>
        <button type="button" className={tab === 'global' ? 'active' : ''} onClick={() => setTab('global')}>
          <Globe size={20} />
          <span>Global</span>
        </button>
        <button type="button" className={tab === 'calls' ? 'active' : ''} onClick={() => setTab('calls')}>
          <Phone size={20} />
          <span>Calls</span>
        </button>
        <button type="button" className={tab === 'profile' ? 'active' : ''} onClick={() => setTab('profile')}>
          <User size={20} />
          <span>Profile</span>
        </button>
      </nav>
    </div>
  );
};
