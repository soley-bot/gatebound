export type ChatMessage = {
  id: string;
  role: 'user' | 'system';
  text: string;
  ts: number;
  nextAction?: string;
  source?: 'ai' | 'local';
  error?: boolean;
};

