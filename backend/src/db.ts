import fs from 'fs';
import path from 'path';

export interface User {
  id: string;
  email: string;
  password_hash: string;
  nickname: string;
  avatar: string | null;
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
}

export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  created_at: string;
}

export interface UserSettings {
  user_id: string;
  theme: string;
  language: string;
  default_model: string;
}

interface Database {
  users: User[];
  conversations: Conversation[];
  messages: Message[];
  user_settings: UserSettings[];
}

const dbPath = process.env.DATABASE_PATH || './data/chat.json';
const resolvedPath = path.resolve(dbPath);
const dir = path.dirname(resolvedPath);

if (!fs.existsSync(dir)) {
  fs.mkdirSync(dir, { recursive: true });
}

function load(): Database {
  if (!fs.existsSync(resolvedPath)) {
    return { users: [], conversations: [], messages: [], user_settings: [] };
  }
  try {
    return JSON.parse(fs.readFileSync(resolvedPath, 'utf-8'));
  } catch {
    return { users: [], conversations: [], messages: [], user_settings: [] };
  }
}

let data = load();

function save() {
  fs.writeFileSync(resolvedPath, JSON.stringify(data, null, 2), 'utf-8');
}

function now() {
  return new Date().toISOString();
}

export const db = {
  users: {
    findByEmail: (email: string) => data.users.find((u) => u.email === email),
    findById: (id: string) => data.users.find((u) => u.id === id),
    create: (user: User) => { data.users.push(user); save(); },
    update: (id: string, patch: Partial<User>) => {
      const idx = data.users.findIndex((u) => u.id === id);
      if (idx >= 0) { data.users[idx] = { ...data.users[idx], ...patch }; save(); }
    },
    delete: (id: string) => {
      data.users = data.users.filter((u) => u.id !== id);
      data.conversations = data.conversations.filter((c) => c.user_id !== id);
      const convIds = data.conversations.map((c) => c.id);
      data.messages = data.messages.filter((m) => convIds.includes(m.conversation_id));
      data.user_settings = data.user_settings.filter((s) => s.user_id !== id);
      save();
    },
  },

  settings: {
    find: (userId: string) => data.user_settings.find((s) => s.user_id === userId),
    create: (settings: UserSettings) => { data.user_settings.push(settings); save(); },
    update: (userId: string, patch: Partial<UserSettings>) => {
      const idx = data.user_settings.findIndex((s) => s.user_id === userId);
      if (idx >= 0) { data.user_settings[idx] = { ...data.user_settings[idx], ...patch }; save(); }
    },
  },

  conversations: {
    list: (userId: string, archived: boolean, search?: string) => {
      let list = data.conversations.filter(
        (c) => c.user_id === userId && !!c.is_archived === archived
      );
      if (search?.trim()) {
        const term = search.trim().toLowerCase();
        list = list.filter((c) => {
          if (c.title.toLowerCase().includes(term)) return true;
          return data.messages.some(
            (m) => m.conversation_id === c.id && m.content.toLowerCase().includes(term)
          );
        });
      }
      return list
        .sort((a, b) => {
          if (b.is_pinned !== a.is_pinned) return b.is_pinned - a.is_pinned;
          return b.updated_at.localeCompare(a.updated_at);
        })
        .map((c) => ({
          ...c,
          last_message: data.messages
            .filter((m) => m.conversation_id === c.id)
            .sort((a, b) => b.created_at.localeCompare(a.created_at))[0]?.content,
        }));
    },
    find: (id: string, userId?: string) => {
      const c = data.conversations.find((c) => c.id === id);
      if (!c || (userId && c.user_id !== userId)) return null;
      return c;
    },
    create: (conv: Conversation) => { data.conversations.push(conv); save(); return conv; },
    update: (id: string, userId: string, patch: Partial<Conversation>) => {
      const idx = data.conversations.findIndex((c) => c.id === id && c.user_id === userId);
      if (idx < 0) return null;
      data.conversations[idx] = { ...data.conversations[idx], ...patch, updated_at: now() };
      save();
      return data.conversations[idx];
    },
    delete: (id: string, userId: string) => {
      const before = data.conversations.length;
      data.conversations = data.conversations.filter((c) => !(c.id === id && c.user_id === userId));
      data.messages = data.messages.filter((m) => m.conversation_id !== id);
      save();
      return before !== data.conversations.length;
    },
  },

  messages: {
    list: (conversationId: string) =>
      data.messages
        .filter((m) => m.conversation_id === conversationId)
        .sort((a, b) => a.created_at.localeCompare(b.created_at)),
    create: (msg: Message) => { data.messages.push(msg); save(); return msg; },
    update: (id: string, content: string) => {
      const idx = data.messages.findIndex((m) => m.id === id);
      if (idx >= 0) { data.messages[idx].content = content; save(); }
    },
    delete: (id: string) => {
      data.messages = data.messages.filter((m) => m.id !== id);
      save();
    },
    deleteByConversation: (conversationId: string) => {
      data.messages = data.messages.filter((m) => m.conversation_id !== conversationId);
      save();
    },
    deleteAfter: (conversationId: string, after: string) => {
      data.messages = data.messages.filter(
        (m) => !(m.conversation_id === conversationId && m.created_at > after)
      );
      save();
    },
    count: (conversationId: string) =>
      data.messages.filter((m) => m.conversation_id === conversationId).length,
    findWithUser: (id: string) => {
      const msg = data.messages.find((m) => m.id === id);
      if (!msg) return null;
      const conv = data.conversations.find((c) => c.id === msg.conversation_id);
      return conv ? { ...msg, user_id: conv.user_id } : null;
    },
    lastAssistant: (conversationId: string) =>
      data.messages
        .filter((m) => m.conversation_id === conversationId && m.role === 'assistant')
        .sort((a, b) => b.created_at.localeCompare(a.created_at))[0],
  },
};

export { now };
