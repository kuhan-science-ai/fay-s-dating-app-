import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  BadgeCheck,
  Calendar,
  ChevronRight,
  Edit3,
  ExternalLink,
  MessageSquare,
  MoreHorizontal,
  Phone,
  Plus,
  Settings,
  ShoppingBag,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ProfileAvatar } from '../../components/ProfileAvatar';
import { pushBackHandler } from '../../services/backHandler';
import type { GeneralUserProfile } from './types';

interface ProfileModalProps {
  mode: 'self' | 'other';
  profile: GeneralUserProfile;
  onClose: () => void;
  onSaveSelf?: (updated: GeneralUserProfile) => void | Promise<void>;
  onMessagePeer?: (profile: GeneralUserProfile) => void;
  onCallPeer?: (profile: GeneralUserProfile) => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  mode,
  profile,
  onClose,
  onSaveSelf,
  onMessagePeer,
  onCallPeer,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [isOpening, setIsOpening] = useState(true);
  const closingRef = useRef(false);
  const closeTimer = useRef<number | null>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setIsOpening(false));
    return () => {
      cancelAnimationFrame(frame);
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    };
  }, []);

  const handleClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setIsClosing(true);
    closeTimer.current = window.setTimeout(() => {
      onClose();
    }, 260);
  }, [onClose]);

  useEffect(() => {
    if (isEditing) {
      return pushBackHandler(() => {
        setIsEditing(false);
        return true;
      });
    }
    return pushBackHandler(() => {
      handleClose();
      return true;
    });
  }, [handleClose, isEditing]);
  const [activeTab, setActiveTab] = useState<'main' | 'board' | 'activity' | 'wishlist'>('main');
  const [editTab, setEditTab] = useState<'main' | 'server'>('main');
  const profileTouch = useRef<{ x: number; y: number } | null>(null);
  const profileTabs = (mode === 'self' ? ['main', 'board', 'activity', 'wishlist'] : ['main', 'activity', 'wishlist']) as Array<'main' | 'board' | 'activity' | 'wishlist'>;
  const handleProfileTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    profileTouch.current = { x: touch.clientX, y: touch.clientY };
  };
  const handleProfileTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    const origin = profileTouch.current;
    profileTouch.current = null;
    if (!origin) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - origin.x;
    const dy = touch.clientY - origin.y;
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.35) return;
    const current = profileTabs.indexOf(activeTab);
    const next = Math.max(0, Math.min(profileTabs.length - 1, current + (dx < 0 ? 1 : -1)));
    if (next !== current) setActiveTab(profileTabs[next]);
  };

  // Edit form state
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [pronouns, setPronouns] = useState(profile.pronouns ?? 'He/Him');
  const [bio, setBio] = useState(profile.bio);
  const [department, setDepartment] = useState(profile.department);
  const [avatarUrl, setAvatarUrl] = useState<string | null | undefined>(profile.avatarUrl);
  const [bannerUrl, setBannerUrl] = useState<string | null | undefined>(profile.bannerUrl);
  const [uploadError, setUploadError] = useState('');
  const [actionNotice, setActionNotice] = useState('');
  const [displayStyleOn, setDisplayStyleOn] = useState(true);
  const [note, setNote] = useState('');

  const handleImagePick = (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'pfp' | 'banner'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const maxBytes = kind === 'pfp' ? 9 * 1024 * 1024 : 10 * 1024 * 1024;
    if (file.size >= maxBytes) {
      setUploadError(
        kind === 'pfp' ? 'Profile picture must be less than 9 MB.' : 'Banner must be less than 10 MB.'
      );
      return;
    }
    setUploadError('');
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : null;
      if (kind === 'pfp') setAvatarUrl(result);
      else setBannerUrl(result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setSaveError('');
    try {
      if (onSaveSelf) {
        await onSaveSelf({
        ...profile,
        displayName: displayName.trim() || profile.displayName,
        pronouns: pronouns.trim() || 'He/Him',
        bio: bio.trim(),
        department: department.trim() || profile.department,
        avatarUrl: avatarUrl ?? null,
        bannerUrl: bannerUrl ?? null,
        });
      }
      setIsEditing(false);
      handleClose();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not save your profile. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const showNotice = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(''), 2200);
  };

  if (mode === 'self' && isEditing) {
    return createPortal((
      <div className={`profile-sheet-backdrop${isOpening ? ' opening' : ''}${isClosing ? ' closing' : ''}`}>
        <div className={`profile-sheet${isOpening ? ' opening' : ''}${isClosing ? ' closing' : ''}`} role="dialog" aria-modal="true" aria-label="Edit profile">
          <header className="profile-edit-header">
            <button type="button" className="slixer-back-btn" onClick={() => setIsEditing(false)} aria-label="Cancel">
              <X size={22} />
            </button>
            <h3>Profile</h3>
            <button type="button" className="profile-save-btn" onClick={() => void handleSave()} disabled={isSaving}>
              {isSaving ? 'Saving…' : 'Save'}
            </button>
          </header>

          <div className="profile-tabs">
            <button type="button" className={editTab === 'main' ? 'active' : ''} onClick={() => setEditTab('main')}>
              Main Profile
            </button>
            <button type="button" className={editTab === 'server' ? 'active' : ''} onClick={() => setEditTab('server')}>
              Per-server Profiles
            </button>
          </div>

          <div className="profile-scroll-body">
            <label
              className="profile-banner"
              style={{
                margin: '0 -16px',
                cursor: 'pointer',
                backgroundImage: bannerUrl ? `url(${bannerUrl})` : undefined,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
              title="Change Banner (Photo or GIF < 10 MB)"
            >
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => handleImagePick(e, 'banner')}
              />
              <span className="profile-close-float" style={{ pointerEvents: 'none' }}>
                <Edit3 size={15} />
              </span>
            </label>
            <div className="profile-avatar-row">
              <label className="profile-avatar-ring" style={{ cursor: 'pointer' }} title="Change PFP (Photo or GIF < 9 MB)">
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => handleImagePick(e, 'pfp')}
                />
                <ProfileAvatar name={displayName} user={{ avatar_url: avatarUrl }} size={64} />
              </label>
              <span className="profile-status-pill">
                <Plus size={14} /> Add Status
              </span>
            </div>
            {uploadError && (
              <p style={{ color: '#ed4245', fontSize: 12, margin: 0 }}>{uploadError}</p>
            )}
            {saveError && <p className="profile-save-error" role="alert">{saveError}</p>}

            <div className="profile-form-card">
              <label>
                <span>Display Name</span>
                <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Display Name" />
              </label>

              <div className="profile-option-row">
                <span>Display Name Styles</span>
                <input
                  type="checkbox"
                  checked={displayStyleOn}
                  onChange={(e) => setDisplayStyleOn(e.target.checked)}
                />
              </div>

              <label>
                <span>Pronouns</span>
                <input value={pronouns} onChange={(e) => setPronouns(e.target.value)} placeholder="He/Him" />
              </label>

              <label>
                <span>Department / Batch</span>
                <input value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="Physics • BS-MS 2023" />
              </label>

              <label>
                <span>Bio ({190 - bio.length} left)</span>
                <textarea rows={3} maxLength={190} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Tell the Slixer community about yourself..." />
              </label>
            </div>

            <div className="profile-cards-stack">
              {['Avatar Decoration', 'Profile Effect', 'Profile Frame', 'Nameplate'].map((item) => (
                <div key={item} className="profile-option-row">
                  <span>{item}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--text-muted)' }}>
                    None <ChevronRight size={16} />
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="profile-nitro-bar">
            <span>See what your profile could look like with Nitro!</span>
            <button type="button" className="profile-nitro-btn" onClick={() => showNotice('Nitro preview enabled!')}>Preview Nitro</button>
          </div>
        </div>
      </div>
    ), document.body);
  }

  return createPortal((
    <div className={`profile-sheet-backdrop${isOpening ? ' opening' : ''}${isClosing ? ' closing' : ''}`} onClick={handleClose}>
      <div className={`profile-sheet${isOpening ? ' opening' : ''}${isClosing ? ' closing' : ''}`} role="dialog" aria-modal="true" aria-label={`${profile.displayName} profile`} onClick={(e) => e.stopPropagation()}>
        <div className="profile-scroll-body">
          <div
            className="profile-banner"
            style={{
              margin: '0 -16px',
              backgroundImage: profile.bannerUrl ? `url(${profile.bannerUrl})` : undefined,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          >
            <button type="button" className="profile-close-float" onClick={handleClose} aria-label="Close">
              <X size={20} />
            </button>
            {mode === 'other' && (
              <div style={{ position: 'absolute', top: 10, right: 50, display: 'flex', gap: 6 }}>
                <button type="button" className="profile-close-float" style={{ position: 'static' }} aria-label="Add Friend">
                  <UserPlus size={16} />
                </button>
                <button type="button" className="profile-close-float" style={{ position: 'static' }} aria-label="More">
                  <MoreHorizontal size={16} />
                </button>
              </div>
            )}
          </div>
          <div className="profile-avatar-row">
            <div className="profile-avatar-ring">
              <ProfileAvatar name={profile.displayName} user={{ avatar_url: profile.avatarUrl }} size={64} animate />
              <span className={`profile-status-dot ${profile.status}`} />
            </div>
            {mode === 'self' && (
              <span className="profile-status-pill">
                <Plus size={14} /> Add Status
              </span>
            )}
          </div>

          <div className="profile-identity-block">
            <h2>{profile.displayName}</h2>
            <p className="profile-subline">
              @{profile.username} • {profile.pronouns ?? pronouns}
            </p>
            <div className="profile-badge-strip">
              <span>🏅</span><span>⚔️</span><span>🎮</span><span>💎</span><span>+1</span>
            </div>
            {mode === 'other' && (
              <p className="profile-mutuals">
                <Users size={13} /> 3 Mutual Friends • 2 Mutual Servers
              </p>
            )}
          </div>

          {mode === 'self' ? (
            <button type="button" className="profile-primary-action" onClick={() => setIsEditing(true)}>
              <Edit3 size={16} />
              <span>Edit Profile</span>
            </button>
          ) : (
            <div className="profile-dual-actions">
              <button type="button" className="profile-secondary-action" onClick={() => onMessagePeer?.(profile)}>
                <MessageSquare size={16} />
                <span>Message</span>
              </button>
              <button type="button" className="profile-secondary-action" onClick={() => onCallPeer?.(profile)}>
                <Phone size={16} />
                <span>Call</span>
              </button>
            </div>
          )}

          <div className="profile-tabs is-profile-tabs" role="tablist" aria-label="Profile sections" style={{ '--profile-tab-width': `${100 / profileTabs.length}%`, '--profile-tab-offset': `${(100 / profileTabs.length) * profileTabs.indexOf(activeTab)}%` } as React.CSSProperties}>
            <button type="button" role="tab" aria-selected={activeTab === 'main'} className={activeTab === 'main' ? 'active' : ''} onClick={() => setActiveTab('main')}>Main</button>
            {mode === 'self' && (
              <button type="button" role="tab" aria-selected={activeTab === 'board'} className={activeTab === 'board' ? 'active' : ''} onClick={() => setActiveTab('board')}>Board</button>
            )}
            <button type="button" role="tab" aria-selected={activeTab === 'activity'} className={activeTab === 'activity' ? 'active' : ''} onClick={() => setActiveTab('activity')}>Activity</button>
            <button type="button" role="tab" aria-selected={activeTab === 'wishlist'} className={activeTab === 'wishlist' ? 'active' : ''} onClick={() => setActiveTab('wishlist')}>Wishlist</button>
          </div>

          <div className="profile-tab-panel" role="tabpanel" onTouchStart={handleProfileTouchStart} onTouchEnd={handleProfileTouchEnd} onTouchCancel={() => { profileTouch.current = null; }}>
          {activeTab === 'main' ? (
            <div className="profile-cards-stack">
              {mode === 'self' && (
                <div className="profile-orbs-row">
                  <span>Orbs Balance</span>
                  <span>◈ 18130</span>
                </div>
              )}

              <div className="profile-info-card">
                <h4>Bio</h4>
                <p>{profile.bio || 'No bio set yet.'}</p>
              </div>

              <div className="profile-info-card">
                <h4>Member Since</h4>
                <p className="profile-date-row">
                  <Calendar size={14} /> Oct 14, 2025 ({profile.batchYear})
                </p>
              </div>

              {mode === 'other' && (
                <div className="profile-info-card">
                  <h4>Friends Since</h4>
                  <p>Jan 15, 2026</p>
                </div>
              )}

              <div className="profile-info-card">
                <h4>Connections</h4>
                <div className="profile-conn-row">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    Spotify <BadgeCheck size={14} color="#3ba55c" />
                  </span>
                  <ExternalLink size={14} />
                </div>
                <div className="profile-conn-row">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    YouTube <BadgeCheck size={14} color="#3ba55c" />
                  </span>
                  <ExternalLink size={14} />
                </div>
              </div>

              {mode === 'self' && (
                <div className="profile-friends-row">
                  <span>Friends</span>
                  <ChevronRight size={16} />
                </div>
              )}

              <div className="profile-info-card">
                <h4>Note (only visible to you)</h4>
                <input
                  className="profile-note-input"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Click to add a private note..."
                />
              </div>
            </div>
          ) : (
            <div className="profile-info-card">
              <h4>{activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}</h4>
              <p>No recent {activeTab} to display.</p>
            </div>
          )}
          </div>
        </div>

        {actionNotice && (
          <div style={{ padding: '8px 14px', background: 'var(--accent-primary)', color: '#fff', fontSize: 12, textAlign: 'center', fontWeight: 600 }}>
            {actionNotice}
          </div>
        )}

        {mode === 'self' && (
          <footer className="profile-bottom-dock">
            <button type="button" className="profile-dock-btn" onClick={() => showNotice('Quests: Coming soon')}><Award size={18} /><span>Quests</span></button>
            <button type="button" className="profile-dock-btn" onClick={() => showNotice('Shop: Coming soon')}><ShoppingBag size={18} /><span>Shop</span></button>
            <button type="button" className="profile-dock-btn" onClick={() => showNotice('Nitro: Coming soon')}><Sparkles size={18} /><span>Nitro</span></button>
            <button type="button" className="profile-dock-btn" onClick={() => showNotice('Settings: Tap the Palette icon on the main bar')}><Settings size={18} /><span>Settings</span></button>
          </footer>
        )}
      </div>
    </div>
  ), document.body);
};
