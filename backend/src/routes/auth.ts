import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuid } from 'uuid';
import { db } from '../db.js';
import { signToken } from '../middleware/auth.js';

const router = Router();

router.post('/register', (req, res) => {
  const { email, password, nickname } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: '邮箱和密码不能为空' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: '密码至少 6 位' });
  }

  const normalizedEmail = email.toLowerCase().trim();
  if (db.users.findByEmail(normalizedEmail)) {
    return res.status(409).json({ error: '该邮箱已注册' });
  }

  const id = uuid();
  const displayName = nickname?.trim() || normalizedEmail.split('@')[0];

  db.users.create({
    id,
    email: normalizedEmail,
    password_hash: bcrypt.hashSync(password, 10),
    nickname: displayName,
    avatar: null,
    created_at: new Date().toISOString(),
  });

  db.settings.create({ user_id: id, theme: 'dark', language: 'zh-CN', default_model: 'gpt-4o-mini' });

  const token = signToken({ userId: id, email: normalizedEmail });
  res.status(201).json({ token, user: { id, email: normalizedEmail, nickname: displayName } });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: '邮箱和密码不能为空' });
  }

  const user = db.users.findByEmail(email.toLowerCase().trim());
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: '邮箱或密码错误' });
  }

  const token = signToken({ userId: user.id, email: user.email });
  res.json({
    token,
    user: { id: user.id, email: user.email, nickname: user.nickname, avatar: user.avatar },
  });
});

export default router;
