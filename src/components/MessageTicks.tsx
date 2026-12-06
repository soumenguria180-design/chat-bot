import React from 'react';
import { Check, CheckCheck } from 'lucide-react';
import type { MessageStatus } from '../types/chat';

interface MessageTicksProps {
  status: MessageStatus;
}

export const MessageTicks: React.FC<MessageTicksProps> = ({ status }) => {
  if (status === 'seen') {
    return (
      <CheckCheck
        aria-label="Seen"
        className="h-4 w-4 text-[#2693e6] shrink-0"
        strokeWidth={2.2}
      />
    );
  }
  if (status === 'delivered') {
    return (
      <CheckCheck
        aria-label="Delivered"
        className="h-4 w-4 text-[#667781] shrink-0"
        strokeWidth={2.2}
      />
    );
  }
  return (
    <Check
      aria-label="Sent"
      className="h-4 w-4 text-[#667781] shrink-0"
      strokeWidth={2.2}
    />
  );
};
