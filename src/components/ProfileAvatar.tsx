import React, { useEffect, useState } from 'react';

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
  /** Animate profile GIFs only in the opened profile card. */
  animate?: boolean;
}> = ({ user, name, className = 'nexus-avatar', label, size = 36, animate = false }) => {
  const display = name || label || user?.display_name || user?.username || '?';
  const initial = display.trim().charAt(0).toUpperCase() || '?';
  const [staticAvatarUrl, setStaticAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setStaticAvatarUrl(null);
    if (!animate && user?.avatar_url && isGifUrl(user.avatar_url)) {
      void makeGifPoster(user.avatar_url).then((poster) => {
        if (!cancelled) setStaticAvatarUrl(poster);
      });
    }
    return () => { cancelled = true; };
  }, [animate, user?.avatar_url]);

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
        <img
          src={!animate && isGifUrl(user.avatar_url) ? staticAvatarUrl || undefined : user.avatar_url}
          alt={display}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          loading="lazy"
        />
      ) : (
        initial
      )}
    </div>
  );
};

function isGifUrl(url: string): boolean {
  return /^data:image\/gif(?:;|,)/i.test(url) || /\.gif(?:[?#]|$)/i.test(url);
}

async function makeGifPoster(url: string): Promise<string | null> {
  try {
    const image = new Image();
    image.src = url;
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Could not load GIF avatar'));
    });
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.drawImage(image, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}
