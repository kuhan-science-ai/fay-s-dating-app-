import { getTwemojiUrl, type EmojiEntry } from '../data/emojis';

interface EmojiAutocompleteProps {
  suggestions: EmojiEntry[];
  activeIndex: number;
  onSelect: (entry: EmojiEntry) => void;
  onHoverIndex: (index: number) => void;
}

export function EmojiAutocomplete({
  suggestions,
  activeIndex,
  onSelect,
  onHoverIndex,
}: EmojiAutocompleteProps) {
  if (suggestions.length === 0) return null;

  return (
    <div
      role="listbox"
      aria-label="Emoji suggestions"
      style={{
        position: 'absolute',
        left: 12,
        right: 12,
        bottom: 'calc(100% + 6px)',
        background: '#1e1f24',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        borderRadius: 12,
        boxShadow: '0 10px 28px rgba(0, 0, 0, 0.42)',
        zIndex: 35,
        maxHeight: 210,
        overflowY: 'auto',
        padding: 4,
      }}
    >
      {suggestions.map((entry, idx) => {
        const active = idx === activeIndex;
        return (
          <button
            key={entry.code + entry.name}
            type="button"
            role="option"
            aria-selected={active}
            onMouseDown={(e) => {
              e.preventDefault();
              onSelect(entry);
            }}
            onMouseEnter={() => onHoverIndex(idx)}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '7px 10px',
              borderRadius: 8,
              border: 'none',
              background: active ? 'rgba(99, 102, 241, 0.25)' : 'transparent',
              color: '#f3f4f6',
              cursor: 'pointer',
              textAlign: 'left',
              fontSize: 13,
            }}
          >
            <img
              src={getTwemojiUrl(entry.code)}
              alt={entry.emoji}
              style={{ width: 20, height: 20, flexShrink: 0 }}
            />
            <span style={{ fontWeight: 600 }}>:{entry.name}:</span>
            {entry.aliases && entry.aliases.length > 0 && (
              <span style={{ color: '#9ca3af', fontSize: 12 }}>
                :{entry.aliases[0]}:
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
