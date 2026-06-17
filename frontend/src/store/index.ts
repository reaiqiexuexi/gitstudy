import { create } from 'zustand';
import { api, User, Conversation, Message, PromptTemplate, ModelInfo } from '../api/client';

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, nickname?: string) => Promise<void>;
  logout: () => void;
  init: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: localStorage.getItem('token'),
  isLoading: true,

  login: async (email, password) => {
    const { token, user } = await api.auth.login(email, password);
    localStorage.setItem('token', token);
    set({ token, user });
  },

  register: async (email, password, nickname) => {
    const { token, user } = await api.auth.register(email, password, nickname);
    localStorage.setItem('token', token);
    set({ token, user });
  },

  logout: () => {
    localStorage.removeItem('token');
    set({ token: null, user: null });
  },

  init: async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      set({ isLoading: false });
      return;
    }
    try {
      const user = await api.user.getProfile();
      set({ user, token, isLoading: false });
    } catch {
      localStorage.removeItem('token');
      set({ token: null, user: null, isLoading: false });
    }
  },
}));

interface ChatState {
  conversations: Conversation[];
  currentConversation: (Conversation & { messages: Message[] }) | null;
  isGenerating: boolean;
  currentMessageId: string | null;
  searchQuery: string;
  models: ModelInfo[];
  templates: PromptTemplate[];
  demoMode: boolean;
  theme: string;

  loadConversations: (search?: string) => Promise<void>;
  selectConversation: (id: string) => Promise<void>;
  createConversation: () => Promise<string>;
  deleteConversation: (id: string) => Promise<void>;
  updateConversation: (id: string, data: Partial<Conversation>) => Promise<void>;
  sendMessage: (content: string) => Promise<void>;
  regenerate: () => Promise<void>;
  stopGeneration: () => Promise<void>;
  clearContext: () => Promise<void>;
  setSearchQuery: (q: string) => void;
  loadMeta: () => Promise<void>;
  setTheme: (theme: string) => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
  conversations: [],
  currentConversation: null,
  isGenerating: false,
  currentMessageId: null,
  searchQuery: '',
  models: [],
  templates: [],
  demoMode: true,
  theme: localStorage.getItem('theme') || 'dark',

  setTheme: (theme) => {
    localStorage.setItem('theme', theme);
    document.documentElement.setAttribute('data-theme', theme);
    set({ theme });
    api.user.updateSettings({ theme }).catch(() => {});
  },

  loadMeta: async () => {
    const [modelsRes, templates, settings] = await Promise.all([
      api.user.getModels(),
      api.user.getTemplates(),
      api.user.getSettings(),
    ]);
    const theme = settings.theme || 'dark';
    document.documentElement.setAttribute('data-theme', theme);
    set({ models: modelsRes.models, demoMode: modelsRes.demoMode, templates, theme });
  },

  loadConversations: async (search) => {
    const conversations = await api.conversations.list(search);
    set({ conversations });
  },

  selectConversation: async (id) => {
    const conversation = await api.conversations.get(id);
    set({ currentConversation: conversation });
  },

  createConversation: async () => {
    const conv = await api.conversations.create();
    await get().loadConversations();
    const full = await api.conversations.get(conv.id);
    set({ currentConversation: full });
    return conv.id;
  },

  deleteConversation: async (id) => {
    await api.conversations.delete(id);
    const { currentConversation } = get();
    if (currentConversation?.id === id) {
      set({ currentConversation: null });
    }
    await get().loadConversations();
  },

  updateConversation: async (id, data) => {
    const updated = await api.conversations.update(id, {
      title: data.title,
      model: data.model,
      isPinned: data.is_pinned ? !!data.is_pinned : undefined,
      isArchived: data.is_archived ? !!data.is_archived : undefined,
    });
    set((state) => ({
      conversations: state.conversations.map((c) => (c.id === id ? { ...c, ...updated } : c)),
      currentConversation:
        state.currentConversation?.id === id
          ? { ...state.currentConversation, ...updated }
          : state.currentConversation,
    }));
  },

  sendMessage: async (content) => {
    let { currentConversation } = get();
    if (!currentConversation) {
      const id = await get().createConversation();
      currentConversation = (await api.conversations.get(id)) as Conversation & { messages: Message[] };
      set({ currentConversation });
    }

    const convId = currentConversation.id;
    const tempUserMsg: Message = {
      id: 'temp-user',
      conversation_id: convId,
      role: 'user',
      content,
      created_at: new Date().toISOString(),
    };
    const tempAssistantMsg: Message = {
      id: 'temp-assistant',
      conversation_id: convId,
      role: 'assistant',
      content: '',
      created_at: new Date().toISOString(),
    };

    set({
      isGenerating: true,
      currentConversation: {
        ...currentConversation,
        messages: [...currentConversation.messages, tempUserMsg, tempAssistantMsg],
      },
    });

    try {
      let assistantContent = '';

      for await (const event of api.streamMessage(convId, content)) {
        if (event.type === 'start') {
          set({ currentMessageId: event.messageId || '' });
        } else if (event.type === 'token' && event.content) {
          assistantContent += event.content;
          set((state) => {
            if (!state.currentConversation) return state;
            const messages = [...state.currentConversation.messages];
            const last = messages[messages.length - 1];
            if (last.role === 'assistant') {
              messages[messages.length - 1] = { ...last, content: assistantContent };
            }
            return { currentConversation: { ...state.currentConversation, messages } };
          });
        } else if (event.type === 'error') {
          throw new Error(event.error || '生成失败');
        }
      }

      const refreshed = await api.conversations.get(convId);
      set({ currentConversation: refreshed, isGenerating: false, currentMessageId: null });
      await get().loadConversations();
    } catch (err) {
      set((state) => {
        if (!state.currentConversation) return { isGenerating: false, currentMessageId: null };
        const messages = state.currentConversation.messages.filter(
          (m) => m.id !== 'temp-user' && m.id !== 'temp-assistant'
        );
        return {
          currentConversation: { ...state.currentConversation, messages },
          isGenerating: false,
          currentMessageId: null,
        };
      });
      throw err;
    }
  },

  regenerate: async () => {
    const { currentConversation, isGenerating } = get();
    if (!currentConversation || isGenerating) return;

    const messages = [...currentConversation.messages];
    const lastAssistantIdx = messages.map((m) => m.role).lastIndexOf('assistant');
    if (lastAssistantIdx === -1) return;

    messages.splice(lastAssistantIdx, 1);
    messages.push({
      id: 'temp-assistant',
      conversation_id: currentConversation.id,
      role: 'assistant',
      content: '',
      created_at: new Date().toISOString(),
    });

    set({ isGenerating: true, currentConversation: { ...currentConversation, messages } });

    try {
      let assistantContent = '';
      for await (const event of api.streamMessage(currentConversation.id, '', true)) {
        if (event.type === 'start') {
          set({ currentMessageId: event.messageId || '' });
        } else if (event.type === 'token' && event.content) {
          assistantContent += event.content;
          set((state) => {
            if (!state.currentConversation) return state;
            const msgs = [...state.currentConversation.messages];
            const last = msgs[msgs.length - 1];
            if (last.role === 'assistant') {
              msgs[msgs.length - 1] = { ...last, content: assistantContent };
            }
            return { currentConversation: { ...state.currentConversation, messages: msgs } };
          });
        } else if (event.type === 'error') {
          throw new Error(event.error || '重新生成失败');
        }
      }

      const refreshed = await api.conversations.get(currentConversation.id);
      set({ currentConversation: refreshed, isGenerating: false, currentMessageId: null });
    } catch (err) {
      set({ isGenerating: false, currentMessageId: null });
      throw err;
    }
  },

  stopGeneration: async () => {
    const { currentMessageId } = get();
    if (currentMessageId) {
      await api.stopGeneration(currentMessageId).catch(() => {});
    }
    set({ isGenerating: false, currentMessageId: null });
  },

  clearContext: async () => {
    const { currentConversation } = get();
    if (!currentConversation) return;
    await api.conversations.clear(currentConversation.id);
    const refreshed = await api.conversations.get(currentConversation.id);
    set({ currentConversation: refreshed });
  },

  setSearchQuery: (q) => set({ searchQuery: q }),
}));
