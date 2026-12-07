import React from 'react';
import './MessageReplyPreview.css';

interface MessageReplyPreviewProps {
  sender: string;
  content: string;
}

export const MessageReplyPreview: React.FC<MessageReplyPreviewProps> = ({ sender, content }) => (
  <div className="nexus-message-reply-preview">
    <span className="nexus-message-reply-sender">{sender}</span>
    <span className="nexus-message-reply-text">{content}</span>
  </div>
);
