import { Router } from 'express';
import { db } from '../db.js';
import { AuthRequest } from '../middleware/auth.js';
import { AVAILABLE_MODELS, isDemoMode } from '../services/llm.js';

const router = Router();

export const PROMPT_TEMPLATES = [
  { id: 'weekly-report', name: '周报生成', icon: '📝', prompt: '请根据以下工作内容，帮我生成一份结构清晰的周报：\n\n' },
  { id: 'email-polish', name: '邮件润色', icon: '✉️', prompt: '请帮我润色以下邮件，使其更专业、礼貌：\n\n' },
  { id: 'summarize', name: '内容摘要', icon: '📋', prompt: '请对以下内容进行摘要，提取关键要点：\n\n' },
  { id: 'translate-en', name: '中英翻译', icon: '🌐', prompt: '请将以下内容翻译成英文：\n\n' },
  { id: 'brainstorm', name: '头脑风暴', icon: '💡', prompt: '请围绕以下主题，提供 10 个创意想法：\n\n' },
  { id: 'code-review', name: '代码审查', icon: '💻', prompt: '请审查以下代码，指出问题并给出改进建议：\n\n' },
];

router.get('/profile', (req: AuthRequest, res) => {
  const user = db.users.findById(req.user!.userId);
  if (!user) return res.status(404).json({ error: '用户不存在' });
  const { password_hash: _, ...safe } = user;
  res.json(safe);
});

router.patch('/profile', (req: AuthRequest, res) => {
  const { nickname, avatar } = req.body;
  const patch: Record<string, string> = {};
  if (nickname !== undefined) patch.nickname = nickname;
  if (avatar !== undefined) patch.avatar = avatar;
  if (Object.keys(patch).length === 0) return res.status(400).json({ error: '没有可更新的字段' });

  db.users.update(req.user!.userId, patch);
  const user = db.users.findById(req.user!.userId)!;
  res.json({ id: user.id, email: user.email, nickname: user.nickname, avatar: user.avatar });
});

router.get('/settings', (req: AuthRequest, res) => {
  const settings = db.settings.find(req.user!.userId);
  res.json(settings || { theme: 'dark', language: 'zh-CN', default_model: 'deepseek-v4-chat' });
});

router.patch('/settings', (req: AuthRequest, res) => {
  const { theme, language, defaultModel } = req.body;
  const patch: Record<string, string> = {};
  if (theme !== undefined) patch.theme = theme;
  if (language !== undefined) patch.language = language;
  if (defaultModel !== undefined) patch.default_model = defaultModel;
  if (Object.keys(patch).length === 0) return res.status(400).json({ error: '没有可更新的字段' });

  db.settings.update(req.user!.userId, patch);
  res.json(db.settings.find(req.user!.userId));
});

router.get('/models', (_req, res) => {
  res.json({ models: AVAILABLE_MODELS, demoMode: isDemoMode() });
});

router.get('/templates', (_req, res) => {
  res.json(PROMPT_TEMPLATES);
});

router.post('/feedback', (req: AuthRequest, res) => {
  const { content, type } = req.body;
  if (!content?.trim()) return res.status(400).json({ error: '反馈内容不能为空' });
  console.log(`[Feedback] user=${req.user!.userId} type=${type || 'general'}: ${content}`);
  res.json({ success: true, message: '感谢您的反馈！' });
});

router.delete('/account', (req: AuthRequest, res) => {
  db.users.delete(req.user!.userId);
  res.json({ success: true });
});

export default router;
