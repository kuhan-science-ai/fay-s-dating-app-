import React from 'react';
import { ProfileAvatar } from './ProfileAvatar';
import './MessageReplyPreview.css';

interface MessageReplyPreviewProps {
  sender: string;
  content: string;
  avatarUrl?: string | null;
  onClick?: () => void;
}

export const MessageReplyPreview: React.FC<MessageReplyPreviewProps> = ({
  sender,
  content,
  avatarUrl,
  onClick,
}) => (
  <button
    type="button"
    className="nexus-message-reply-preview"
    onClick={onClick}
    aria-label={`Jump to original message from ${sender}`}
    title={content}
  >
    <span className="nexus-reply-connector" aria-hidden="true" />
    <span className="nexus-reply-preview-content">
      <ProfileAvatar className="nexus-reply-avatar" user={{ display_name: sender, avatar_url: avatarUrl }} label={sender} size={16} />
      <span className="nexus-reply-preview-copy">
        <span className="nexus-reply-author" title={sender}>{sender}</span>
        <span className="nexus-reply-quoted-message">{content}</span>
      </span>
    </span>
  </button>
);
