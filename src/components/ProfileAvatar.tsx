import React from 'react';

export interface AvatarUser {
  display_name?: string | null;
  username?: string | null;
  avatar_url?: string | null;
  avatar_mime_type?: string | null;
}

export const ProfileAvatar: React.FC<{
  user?: AvatarUser | null;
  name?: string;
  className?: string;
  label?: string;
  size?: number;
}> = ({ user, name, className = 'nexus-avatar', label, size = 36 }) => {
  const display = name || label || user?.display_name || user?.username || '?';
  const initial = display.trim().charAt(0).toUpperCase() || '?';

  return (
    <div
      className={className}
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: 'linear-gradient(135deg, #5865f2, #7c3aed)',
        color: '#fff',
        display: 'grid',
        placeItems: 'center',
        fontWeight: 700,
        fontSize: Math.max(12, Math.round(size * 0.4)),
        flex: 'none',
        overflow: 'hidden',
      }}
      aria-label={display}
    >
      {user?.avatar_url ? (
        <img src={user.avatar_url} alt={display} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        initial
      )}
    </div>
  );
};
