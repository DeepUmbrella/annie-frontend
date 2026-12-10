import api, { buildApiUrl } from './api';

export type ChatMessage = {
  id: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  createdAt: string;
};

export type ChatSession = {
  id: string;
  title?: string;
  messages: ChatMessage[];
};

export function getChatSessions() {
  return api.get<ChatSession[]>('/chat/sessions');
}

export function createChatSession(payload: { title: string }) {
  return api.post<ChatSession>('/chat/sessions', payload);
}

export function buildChatStreamUrl(sessionId: string): string {
  return buildApiUrl(`/chat/${sessionId}/stream`);
}
