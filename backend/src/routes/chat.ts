import { Router, Response } from 'express';
import { v4 as uuid } from 'uuid';
import { db } from '../db.js';
import { AuthRequest } from '../middleware/auth.js';
import { streamChat, ChatMessage } from '../services/llm.js';
import { generateTitle } from './conversations.js';

const router = Router();
const activeStreams = new Map<string, AbortController>();

function param(value: string | string[]): string {
  return Array.isArray(value) ? value[0] : value;
}

router.post('/:conversationId/messages', async (req: AuthRequest, res: Response) => {
  const userId = req.user!.userId;
  const conversationId = param(req.params.conversationId);
  const { content, regenerate } = req.body;

  if (!content?.trim() && !regenerate) {
    return res.status(400).json({ error: '消息内容不能为空' });
  }

  const conversation = db.conversations.find(conversationId, userId);
  if (!conversation) return res.status(404).json({ error: '对话不存在' });

  if (regenerate) {
    const lastAssistant = db.messages.lastAssistant(conversationId);
    if (lastAssistant) db.messages.delete(lastAssistant.id);
  } else {
    db.messages.create({
      id: uuid(),
      conversation_id: conversationId,
      role: 'user',
      content: content.trim(),
      created_at: new Date().toISOString(),
    });

    if (db.messages.count(conversationId) === 1 && conversation.title === '新对话') {
      db.conversations.update(conversationId, userId, {
        title: generateTitle(content.trim()),
      });
    }
  }

  const history = db.messages.list(conversationId) as ChatMessage[];
  const messages: ChatMessage[] = [];
  if (conversation.system_prompt) {
    messages.push({ role: 'system', content: conversation.system_prompt });
  }
  messages.push(...history);

  const assistantMessageId = uuid();
  db.messages.create({
    id: assistantMessageId,
    conversation_id: conversationId,
    role: 'assistant',
    content: '',
    created_at: new Date().toISOString(),
  });
  db.conversations.update(conversationId, userId, {});

  const abortController = new AbortController();
  activeStreams.set(assistantMessageId, abortController);

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  let fullContent = '';
  res.write(`data: ${JSON.stringify({ type: 'start', messageId: assistantMessageId })}\n\n`);

  await streamChat(
    messages,
    conversation.model,
    {
      onToken: (token) => {
        fullContent += token;
        res.write(`data: ${JSON.stringify({ type: 'token', content: token })}\n\n`);
      },
      onDone: () => {
        db.messages.update(assistantMessageId, fullContent);
        res.write(`data: ${JSON.stringify({ type: 'done', messageId: assistantMessageId })}\n\n`);
        res.end();
        activeStreams.delete(assistantMessageId);
      },
      onError: (error) => {
        db.messages.delete(assistantMessageId);
        res.write(`data: ${JSON.stringify({ type: 'error', error: error.message })}\n\n`);
        res.end();
        activeStreams.delete(assistantMessageId);
      },
    },
    abortController.signal
  );
});

router.post('/stop/:messageId', (req: AuthRequest, res) => {
  const messageId = param(req.params.messageId);
  const controller = activeStreams.get(messageId);
  if (controller) {
    controller.abort();
    activeStreams.delete(messageId);
    return res.json({ success: true });
  }
  res.status(404).json({ error: '没有进行中的生成任务' });
});

router.patch('/messages/:messageId', (req: AuthRequest, res) => {
  const { content } = req.body;
  const messageId = param(req.params.messageId);
  const message = db.messages.findWithUser(messageId);

  if (!message || message.user_id !== req.user!.userId || message.role !== 'user') {
    return res.status(404).json({ error: '消息不存在' });
  }

  db.messages.update(messageId, content.trim());
  db.messages.deleteAfter(message.conversation_id, message.created_at);
  res.json({ success: true, conversationId: message.conversation_id });
});

export default router;
