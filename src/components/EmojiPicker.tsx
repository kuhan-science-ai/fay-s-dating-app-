import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EMOJI_CATALOG,
  EMOJI_CATEGORIES,
  getTwemojiUrl,
  searchEmojis,
  type EmojiCategory,
  type EmojiEntry,
} from '../data/emojis';

interface EmojiPickerProps {
  open: boolean;
  onClose: () => void;
  onSelect: (entry: EmojiEntry) => void;
}

export function EmojiPicker({ open, onClose, onSelect }: EmojiPickerProps) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<EmojiCategory>('Smileys');
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const items = useMemo(() => {
    if (query.trim()) {
      return searchEmojis(query, 64);
    }
    return EMOJI_CATALOG.filter((e) => e.category === activeCategory);
  }, [query, activeCategory]);

  if (!open) return null;

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-label="Emoji picker"
      style={{
        position: 'absolute',
        right: 12,
        bottom: 'calc(100% + 8px)',
        width: 320,
        maxWidth: 'calc(100vw - 24px)',
        background: '#1e1f24',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        borderRadius: 14,
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.45)',
        zIndex: 40,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <div style={{ padding: '10px 10px 6px' }}>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search emoji..."
          aria-label="Search emoji"
          autoFocus
          style={{
            width: '100%',
            padding: '7px 10px',
            borderRadius: 8,
            border: '1px solid rgba(255, 255, 255, 0.12)',
            background: 'rgba(0, 0, 0, 0.28)',
            color: '#f3f4f6',
            fontSize: 13,
            outline: 'none',
            boxSizing: 'border-box',
          }}
        />
      </div>

      {!query.trim() && (
        <div
          style={{
            display: 'flex',
            gap: 4,
            padding: '4px 10px 6px',
            overflowX: 'auto',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          }}
        >
          {EMOJI_CATEGORIES.map((cat) => {
            const active = cat === activeCategory;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                style={{
                  padding: '4px 8px',
                  borderRadius: 6,
                  border: 'none',
                  background: active ? 'rgba(99, 102, 241, 0.28)' : 'transparent',
                  color: active ? '#c7d2fe' : '#9ca3af',
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {cat}
              </button>
            );
          })}
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(8, 1fr)',
          gap: 4,
          padding: 10,
          maxHeight: 220,
          overflowY: 'auto',
        }}
      >
        {items.length === 0 ? (
          <div style={{ gridColumn: '1 / -1', textAlign: 'center', color: '#9ca3af', fontSize: 13, padding: '16px 0' }}>
            No emojis found
          </div>
        ) : (
          items.map((entry) => (
            <button
              key={entry.code + entry.name}
              type="button"
              title={`:${entry.name}:`}
              aria-label={entry.name}
              onClick={() => onSelect(entry)}
              style={{
                width: 34,
                height: 34,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 8,
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                padding: 4,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
              }}
            >
              <img
                src={getTwemojiUrl(entry.code)}
                alt={entry.emoji}
                loading="lazy"
                style={{ width: 22, height: 22, display: 'block', pointerEvents: 'none' }}
              />
            </button>
          ))
        )}
      </div>
    </div>
  );
}
