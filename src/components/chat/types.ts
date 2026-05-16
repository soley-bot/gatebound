import type { ChatAction } from '../../chatActions';

export type ChatMessage = {
  id: string;
  role: 'user' | 'system';
  text: string;
  ts: number;
  nextAction?: string;
  action?: ChatAction;
  source?: 'ai' | 'local';
  error?: boolean;
};
