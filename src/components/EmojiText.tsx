import { useState } from 'react';
import { getEmojiCode, getTwemojiUrl } from '../data/emojis';

const EMOJI_SEGMENT_RE = /\p{Extended_Pictographic}(?:\u200d\p{Extended_Pictographic}|\ufe0f|\u20e3)*/gu;

function TwemojiImg({ emoji, big }: { emoji: string; big: boolean }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span style={big ? { fontSize: 36, lineHeight: 1.1 } : undefined}>
        {emoji}
      </span>
    );
  }
  const size = big ? 40 : '1.25em';
  return (
    <img
      src={getTwemojiUrl(getEmojiCode(emoji))}
      alt={emoji}
      draggable={false}
      onError={() => setFailed(true)}
      style={{
        width: size,
        height: size,
        display: 'inline-block',
        verticalAlign: big ? 'middle' : '-0.22em',
        margin: big ? '2px 3px' : '0 1px',
      }}
    />
  );
}

export function EmojiText({ text }: { text: string }) {
  if (!text) return null;

  const parts: Array<{ type: 'text' | 'emoji'; value: string }> = [];
  let lastIndex = 0;
  let hasNonWhitespaceText = false;
  let emojiCount = 0;

  for (const match of text.matchAll(EMOJI_SEGMENT_RE)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      const chunk = text.slice(lastIndex, idx);
      if (chunk.trim().length > 0) hasNonWhitespaceText = true;
      parts.push({ type: 'text', value: chunk });
    }
    parts.push({ type: 'emoji', value: match[0] });
    emojiCount += 1;
    lastIndex = idx + match[0].length;
  }

  if (lastIndex < text.length) {
    const tail = text.slice(lastIndex);
    if (tail.trim().length > 0) hasNonWhitespaceText = true;
    parts.push({ type: 'text', value: tail });
  }

  if (emojiCount === 0) {
    return <>{text}</>;
  }

  const big = !hasNonWhitespaceText;

  return (
    <>
      {parts.map((part, i) =>
        part.type === 'emoji' ? (
          <TwemojiImg key={i} emoji={part.value} big={big} />
        ) : big ? null : (
          <span key={i}>{part.value}</span>
        )
      )}
    </>
  );
}
