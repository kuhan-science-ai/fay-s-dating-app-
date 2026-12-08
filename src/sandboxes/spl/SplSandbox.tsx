import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Ban,
  Flame,
  Heart,
  Lock,
  MessageCircle,
  Send,
  ShieldAlert,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { splService } from './storage';
import { pushBackHandler } from '../../services/backHandler';
import {
  SplAnonymousIdentity,
  SplConversation,
  SplDiscoveryProfile,
  SplMessage,
  SplNotificationSettings,
  SplPrivacySettings,
} from './types';

type SplTab = 'discover' | 'chats' | 'identity';

export const SplSandbox: React.FC = () => {
  const [tab, setTab] = useState<SplTab>('discover');
  const [identity, setIdentity] = useState<SplAnonymousIdentity>(() => splService.getIdentity());
  const [conversations, setConversations] = useState<SplConversation[]>(() =>
    splService.getConversations()
  );
  const [discovery, setDiscovery] = useState<SplDiscoveryProfile[]>(() =>
    splService.getDiscoveryProfiles()
  );
  const [privacy, setPrivacy] = useState<SplPrivacySettings>(() =>
    splService.getPrivacySettings()
  );
  const [notifications, setNotifications] = useState<SplNotificationSettings>(() =>
    splService.getNotificationSettings()
  );
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SplMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [notice, setNotice] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  const activeConv = conversations.find((c) => c.id === activeConvId) ?? null;
  const visibleDiscovery = discovery.filter((d) => !d.blocked && !d.likedByMe);

  useEffect(() => {
    if (!activeConvId) return;
    return pushBackHandler(() => {
      setActiveConvId(null);
      return true;
    });
  }, [activeConvId]);

  useEffect(() => {
    if (activeConvId) {
      setMessages(splService.getMessages(activeConvId));
    } else {
      setMessages([]);
    }
  }, [activeConvId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeConvId]);

  const handleSendSplMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || !activeConvId) return;
    const sent = splService.sendMessage(activeConvId, trimmed);
    setMessages((prev) => [...prev, sent]);
    setConversations(splService.getConversations());
    setInputText('');
  };

  const handleLike = (profile: SplDiscoveryProfile) => {
    const updated = discovery.map((p) =>
      p.splId === profile.splId ? { ...p, likedByMe: true } : p
    );
    setDiscovery(updated);
    splService.saveDiscoveryProfiles(updated);
    setNotice(`Sent anonymous interest to ${profile.splHandle}`);
    setTimeout(() => setNotice(''), 2500);
  };

  const handleBlock = (profile: SplDiscoveryProfile) => {
    const updated = discovery.map((p) =>
      p.splId === profile.splId ? { ...p, blocked: true } : p
    );
    setDiscovery(updated);
    splService.saveDiscoveryProfiles(updated);
    setNotice(`Blocked & reported ${profile.splHandle}`);
    setTimeout(() => setNotice(''), 2500);
  };

  // Full-screen Anonymous Chat Thread
  if (tab === 'chats' && activeConv) {
    return (
      <div className="mobile-chat-screen spl-theme">
        <header className="mobile-chat-header">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setActiveConvId(null)}
            aria-label="Back to SPL chats"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="spl-anon-avatar" aria-hidden="true">
            <Lock size={16} />
          </div>
          <div className="mobile-chat-title">
            <strong>{activeConv.peerSplHandle}</strong>
            <small>
              {activeConv.peerIiserTag ? (
                <span className="verified-tag" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  <BadgeCheck size={12} /> Verified
                </span>
              ) : (
                'Anonymous'
              )}{' '}
              • {activeConv.isMutualMatch ? 'Mutual Match' : 'Anonymous'}
            </small>
          </div>
        </header>

        <div className="spl-isolation-banner">
          <Lock size={13} />
          <span>SPL Anonymous Sandbox — Real identity, avatar & General profile are hidden.</span>
        </div>

        <div className="mobile-messages-list">
          {messages.map((m) => {
            const isMine = m.senderSplId === identity.splId;
            return (
              <div key={m.id} className={`mobile-msg-row ${isMine ? 'is-mine' : ''}`}>
                <div className={`mobile-msg-bubble ${isMine ? 'is-mine' : ''}`}>
                  {!isMine && (
                    <div className="mobile-msg-sender">
                      <strong>{m.senderSplHandle}</strong>
                    </div>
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

        <form className="mobile-composer" onSubmit={handleSendSplMessage}>
          <input
            type="text"
            placeholder={`Message ${activeConv.peerSplHandle} anonymously...`}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
          />
          <button type="submit" disabled={!inputText.trim()} aria-label="Send anonymous message">
            <Send size={18} />
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="sandbox-shell spl-theme">
      <div className="sandbox-content">
        {tab === 'discover' && (
          <div className="mobile-list-view">
            <div className="section-header">
              <h3>SPL Anonymous Discovery</h3>
              <span className="pill spl-pill">18+ Verified</span>
            </div>

            {!identity.ageVerified18Plus ? (
              <div className="spl-gate-card">
                <ShieldAlert size={28} />
                <h4>18+ Adult Verification Required</h4>
                <p>
                  SPL dating & discovery is restricted to verified adults (18+). Enable verification
                  in SPL Identity to preview the discovery UI.
                </p>
              </div>
            ) : (
              <>
                {notice && <div className="spl-toast">{notice}</div>}
                {visibleDiscovery.length === 0 ? (
                  <div className="spl-gate-card">
                    <Sparkles size={26} />
                    <h4>You’re caught up!</h4>
                    <p>Check back later for more anonymous IISER profiles.</p>
                  </div>
                ) : (
                  <div className="spl-discovery-stack">
                    {visibleDiscovery.map((card) => (
                      <div key={card.splId} className="spl-card">
                        <div className="spl-card-top">
                          <div className="spl-handle-row">
                            <div className="spl-anon-avatar">
                              <Lock size={16} />
                            </div>
                            <div>
                              <strong>{card.splHandle}</strong>
                              {card.iiserVerifiedTag && (
                                <span className="verified-tag">
                                  <BadgeCheck size={13} /> Verified
                                </span>
                              )}
                            </div>
                          </div>
                          <span className="compat-badge">{card.compatibilityScore}% match</span>
                        </div>

                        <div className="spl-prompt-box">
                          <small>{card.promptQuestion}</small>
                          <p>{card.promptAnswer}</p>
                        </div>

                        <div className="spl-interests">
                          {card.interests.map((tag) => (
                            <span key={tag} className="interest-chip">{tag}</span>
                          ))}
                        </div>

                        <div className="spl-card-actions">
                          <button
                            type="button"
                            className="spl-action-btn block"
                            onClick={() => handleBlock(card)}
                            title="Block & Report"
                          >
                            <Ban size={18} />
                            <span>Block</span>
                          </button>
                          <button
                            type="button"
                            className="spl-action-btn pass"
                            onClick={() => handleLike(card)}
                            title="Pass"
                          >
                            <X size={18} />
                            <span>Pass</span>
                          </button>
                          <button
                            type="button"
                            className="spl-action-btn like"
                            onClick={() => handleLike(card)}
                          >
                            <Heart size={18} />
                            <span>Connect</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {tab === 'chats' && (
          <div className="mobile-list-view">
            <div className="section-header">
              <h3>SPL Anonymous Chats</h3>
              <span className="pill spl-pill">Isolated</span>
            </div>
            <div className="conv-list">
              {conversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  className="conv-card"
                  onClick={() => setActiveConvId(conv.id)}
                >
                  <div className="spl-anon-avatar lg">
                    <Lock size={18} />
                  </div>
                  <div className="conv-card-body">
                    <div className="conv-card-top">
                      <strong>{conv.peerSplHandle}</strong>
                      {conv.peerIiserTag && <BadgeCheck size={14} className="spl-verified-icon" />}
                    </div>
                    <p className="conv-preview">
                      {conv.lastMessage?.content ?? 'Start an anonymous conversation'}
                    </p>
                  </div>
                  {conv.unreadCount > 0 && <span className="unread-badge spl">{conv.unreadCount}</span>}
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'identity' && (
          <div className="mobile-list-view">
            <div className="profile-hero spl-hero">
              <div className="spl-anon-avatar xl">
                <Lock size={24} />
              </div>
              <div>
                <h3>{identity.splHandle}</h3>
                <p>Anonymous SPL Handle • No real name or photo</p>
                {identity.showIiserTag && identity.iiserVerifiedTag && (
                  <span className="pill spl-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <BadgeCheck size={13} /> Verified
                  </span>
                )}
              </div>
            </div>

            <div className="settings-card">
              <h4><Lock size={16} /> SPL Privacy & 18+ Gate</h4>
              <label className="toggle-row">
                <span>18+ Adult Verification (Mock)</span>
                <input
                  type="checkbox"
                  checked={identity.ageVerified18Plus}
                  onChange={(e) => {
                    const next = { ...identity, ageVerified18Plus: e.target.checked };
                    setIdentity(next);
                    splService.saveIdentity(next);
                  }}
                />
              </label>
              <label className="toggle-row">
                <span>Show Verified badge</span>
                <input
                  type="checkbox"
                  checked={identity.showIiserTag}
                  onChange={(e) => {
                    const next = { ...identity, showIiserTag: e.target.checked };
                    setIdentity(next);
                    splService.saveIdentity(next);
                  }}
                />
              </label>
              <label className="toggle-row">
                <span>Discoverable in SPL Dating</span>
                <input
                  type="checkbox"
                  checked={privacy.discoverableInDating}
                  onChange={(e) => {
                    const next = { ...privacy, discoverableInDating: e.target.checked };
                    setPrivacy(next);
                    splService.savePrivacySettings(next);
                  }}
                />
              </label>
              <label className="toggle-row">
                <span>Hide message preview on lockscreen</span>
                <input
                  type="checkbox"
                  checked={notifications.hideMessagePreviewOnLockscreen}
                  onChange={(e) => {
                    const next = { ...notifications, hideMessagePreviewOnLockscreen: e.target.checked };
                    setNotifications(next);
                    splService.saveNotificationSettings(next);
                  }}
                />
              </label>
            </div>
          </div>
        )}
      </div>

      <nav className="bottom-nav">
        <button type="button" className={tab === 'discover' ? 'active' : ''} onClick={() => setTab('discover')}>
          <Flame size={20} />
          <span>Discover</span>
        </button>
        <button type="button" className={tab === 'chats' ? 'active' : ''} onClick={() => setTab('chats')}>
          <MessageCircle size={20} />
          <span>SPL Chats</span>
        </button>
        <button type="button" className={tab === 'identity' ? 'active' : ''} onClick={() => setTab('identity')}>
          <UserCheck size={20} />
          <span>Identity</span>
        </button>
      </nav>
    </div>
  );
};
