import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { db, now } from '../db.js';
import { AuthRequest } from '../middleware/auth.js';

const router = Router();

function param(value: string | string[]): string {
  return Array.isArray(value) ? value[0] : value;
}

export function generateTitle(firstMessage: string): string {
  const cleaned = firstMessage.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '新对话';
  return cleaned.length > 30 ? cleaned.slice(0, 30) + '...' : cleaned;
}

router.get('/', (req: AuthRequest, res) => {
  const { search, archived } = req.query;
  const conversations = db.conversations.list(
    req.user!.userId,
    archived === 'true',
    typeof search === 'string' ? search : undefined
  );
  res.json(conversations);
});

router.post('/', (req: AuthRequest, res) => {
  const userId = req.user!.userId;
  const { title, model, systemPrompt } = req.body;
  const settings = db.settings.find(userId);
  const timestamp = now();

  const conversation = db.conversations.create({
    id: uuid(),
    user_id: userId,
    title: title?.trim() || '新对话',
    model: model || settings?.default_model || 'deepseek-v4-chat',
    system_prompt: systemPrompt || null,
    is_pinned: 0,
    is_archived: 0,
    created_at: timestamp,
    updated_at: timestamp,
  });

  res.status(201).json(conversation);
});

router.get('/:id', (req: AuthRequest, res) => {
  const id = param(req.params.id);
  const conversation = db.conversations.find(id, req.user!.userId);
  if (!conversation) return res.status(404).json({ error: '对话不存在' });

  res.json({ ...conversation, messages: db.messages.list(id) });
});

router.patch('/:id', (req: AuthRequest, res) => {
  const id = param(req.params.id);
  const { title, model, isPinned, isArchived, systemPrompt } = req.body;
  const patch: Record<string, unknown> = {};
  if (title !== undefined) patch.title = title;
  if (model !== undefined) patch.model = model;
  if (isPinned !== undefined) patch.is_pinned = isPinned ? 1 : 0;
  if (isArchived !== undefined) patch.is_archived = isArchived ? 1 : 0;
  if (systemPrompt !== undefined) patch.system_prompt = systemPrompt;

  const conversation = db.conversations.update(id, req.user!.userId, patch);
  if (!conversation) return res.status(404).json({ error: '对话不存在' });
  res.json(conversation);
});

router.delete('/:id', (req: AuthRequest, res) => {
  const deleted = db.conversations.delete(param(req.params.id), req.user!.userId);
  if (!deleted) return res.status(404).json({ error: '对话不存在' });
  res.json({ success: true });
});

router.post('/:id/clear', (req: AuthRequest, res) => {
  const id = param(req.params.id);
  const conversation = db.conversations.find(id, req.user!.userId);
  if (!conversation) return res.status(404).json({ error: '对话不存在' });

  db.messages.deleteByConversation(id);
  db.conversations.update(id, req.user!.userId, {});
  res.json({ success: true });
});

export default router;
