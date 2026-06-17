# AI 聊天助手

基于 PRD 实现的 MVP 全栈 AI 聊天助手应用，支持多轮对话、流式输出、会话管理、提示词模板等功能。

## 功能特性

### MVP 已实现

- ✅ 用户注册 / 登录（邮箱 + 密码）
- ✅ 新建 / 删除 / 重命名 / 置顶对话
- ✅ 多轮文本对话（SSE 流式输出）
- ✅ 会话历史列表与搜索
- ✅ 模型切换
- ✅ 消息复制、重新生成、停止生成
- ✅ 提示词模板（周报、邮件润色、摘要、翻译等）
- ✅ 主题切换（深色 / 浅色）
- ✅ 清除对话上下文
- ✅ 用户协议 / 隐私政策 / 反馈入口
- ✅ API 限流防护
- ✅ 演示模式（无需 API Key 即可体验）

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | React 19 + Vite + TypeScript + Tailwind CSS 4 |
| 后端 | Node.js + Express + TypeScript |
| 数据库 | JSON 文件存储（零原生依赖，跨平台） |
| AI | OpenAI 兼容 API（支持 OpenAI / DeepSeek / 通义等） |

## 快速开始

### 环境要求

- Node.js 18+
- npm 9+

### 1. 安装依赖

```bash
cd ai-chat-assistant
npm run install:all
```

### 2. 配置后端环境变量

```bash
cd backend
copy .env.example .env
```

编辑 `backend/.env`：

```env
PORT=3001
JWT_SECRET=your-random-secret-key
DATABASE_PATH=./data/chat.json

# 接入真实大模型（可选）
LLM_API_KEY=sk-your-api-key
LLM_BASE_URL=https://api.openai.com/v1
LLM_MODEL=gpt-4o-mini
DEMO_MODE=false
```

> 不配置 `LLM_API_KEY` 时自动启用演示模式，返回模拟回复。

### 3. 启动开发服务器

```bash
# 在项目根目录
npm run dev
```

- 前端：http://localhost:5173
- 后端：http://localhost:3001

### 4. 使用

1. 打开 http://localhost:5173
2. 注册账号并登录
3. 点击「新建对话」或选择模板开始聊天

## 项目结构

```
ai-chat-assistant/
├── backend/
│   ├── src/
│   │   ├── index.ts          # 服务入口
│   │   ├── db.ts             # SQLite 数据库
│   │   ├── middleware/       # 认证中间件
│   │   ├── routes/           # API 路由
│   │   └── services/llm.ts  # LLM 流式调用
│   └── .env.example
├── frontend/
│   └── src/
│       ├── api/client.ts     # API 客户端
│       ├── store/            # Zustand 状态管理
│       └── components/       # React 组件
└── package.json
```

## API 概览

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/auth/register` | 注册 |
| POST | `/api/auth/login` | 登录 |
| GET | `/api/conversations` | 获取对话列表 |
| POST | `/api/conversations` | 新建对话 |
| GET | `/api/conversations/:id` | 获取对话详情 |
| POST | `/api/chat/:id/messages` | 发送消息（SSE 流式） |
| POST | `/api/chat/stop/:messageId` | 停止生成 |
| GET | `/api/user/models` | 可用模型列表 |
| GET | `/api/user/templates` | 提示词模板 |

## 接入其他大模型

本应用使用 OpenAI 兼容协议，可接入：

| 服务商 | LLM_BASE_URL |
|--------|-------------|
| OpenAI | `https://api.openai.com/v1` |
| DeepSeek | `https://api.deepseek.com/v1` |
| 通义千问 | `https://dashscope.aliyuncs.com/compatible-mode/v1` |
| 本地 Ollama | `http://localhost:11434/v1` |

## 生产部署建议

1. 将 `JWT_SECRET` 替换为强随机字符串
2. 设置 `DEMO_MODE=false` 并配置真实 API Key
3. 使用 PostgreSQL 替代 SQLite（高并发场景）
4. 配置 Nginx 反向代理与 HTTPS
5. 前端执行 `npm run build`，将 `dist` 部署到 CDN 或静态服务器

## License

MIT
