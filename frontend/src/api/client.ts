const API_BASE = '/api';

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

function getToken(): string | null {
  return localStorage.getItem('token');
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (!res.ok) {
    const data = await res.json().catch(() => ({ error: '请求失败' }));
    throw new ApiError(res.status, data.error || '请求失败');
  }

  return res.json();
}

export interface User {
  id: string;
  email: string;
  nickname: string;
  avatar?: string | null;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  created_at: string;
}

export interface Conversation {
  id: string;
  user_id: string;
  title: string;
  model: string;
  system_prompt: string | null;
  is_pinned: number;
  is_archived: number;
  created_at: string;
  updated_at: string;
  last_message?: string;
  messages?: Message[];
}

export interface PromptTemplate {
  id: string;
  name: string;
  icon: string;
  prompt: string;
}

export interface ModelInfo {
  id: string;
  name: string;
  description: string;
}

export const api = {
  auth: {
    register: (email: string, password: string, nickname?: string) =>
      request<{ token: string; user: User }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, nickname }),
      }),
    login: (email: string, password: string) =>
      request<{ token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
  },

  conversations: {
    list: (search?: string, archived?: boolean) => {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (archived) params.set('archived', 'true');
      const qs = params.toString();
      return request<Conversation[]>(`/conversations${qs ? `?${qs}` : ''}`);
    },
    get: (id: string) => request<Conversation & { messages: Message[] }>(`/conversations/${id}`),
    create: (data?: { title?: string; model?: string; systemPrompt?: string }) =>
      request<Conversation>('/conversations', { method: 'POST', body: JSON.stringify(data || {}) }),
    update: (id: string, data: Partial<{ title: string; model: string; isPinned: boolean; isArchived: boolean }>) =>
      request<Conversation>(`/conversations/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: string) => request<{ success: boolean }>(`/conversations/${id}`, { method: 'DELETE' }),
    clear: (id: string) => request<{ success: boolean }>(`/conversations/${id}/clear`, { method: 'POST' }),
  },

  user: {
    getProfile: () => request<User>('/user/profile'),
    updateProfile: (data: { nickname?: string; avatar?: string }) =>
      request<User>('/user/profile', { method: 'PATCH', body: JSON.stringify(data) }),
    getSettings: () => request<{ theme: string; language: string; default_model: string }>('/user/settings'),
    updateSettings: (data: { theme?: string; language?: string; defaultModel?: string }) =>
      request('/user/settings', { method: 'PATCH', body: JSON.stringify(data) }),
    getModels: () => request<{ models: ModelInfo[]; demoMode: boolean }>('/user/models'),
    getTemplates: () => request<PromptTemplate[]>('/user/templates'),
    feedback: (content: string, type?: string) =>
      request('/user/feedback', { method: 'POST', body: JSON.stringify({ content, type }) }),
    deleteAccount: () => request('/user/account', { method: 'DELETE' }),
  },

  async *streamMessage(conversationId: string, content: string, regenerate = false): AsyncGenerator<{
    type: string;
    content?: string;
    messageId?: string;
    error?: string;
  }> {
    const token = getToken();
    const res = await fetch(`${API_BASE}/chat/${conversationId}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ content, regenerate }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: '发送失败' }));
      throw new ApiError(res.status, data.error || '发送失败');
    }

    const reader = res.body?.getReader();
    if (!reader) throw new Error('无法读取响应');

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        try {
          yield JSON.parse(line.slice(6));
        } catch {
          // skip
        }
      }
    }
  },

  stopGeneration: (messageId: string) =>
    request('/chat/stop/' + messageId, { method: 'POST' }),

  editMessage: (messageId: string, content: string) =>
    request<{ success: boolean; conversationId: string }>(`/chat/messages/${messageId}`, {
      method: 'PATCH',
      body: JSON.stringify({ content }),
    }),
};

export { ApiError };
