export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface StreamCallbacks {
  onToken: (token: string) => void;
  onDone: () => void;
  onError: (error: Error) => void;
}

const DEMO_MODE = process.env.DEMO_MODE === 'true' || !process.env.LLM_API_KEY;
const API_KEY = process.env.LLM_API_KEY || '';
const BASE_URL = (process.env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
const DEFAULT_MODEL = process.env.LLM_MODEL || 'deepseek-v4-chat';

async function* demoStream(content: string): AsyncGenerator<string> {
  const reply = `你好！我是 AI 聊天助手（演示模式）。

你刚才说：「${content.slice(0, 100)}${content.length > 100 ? '...' : ''}」

> 提示：在 \`backend/.env\` 中配置 \`LLM_API_KEY\` 并设置 \`DEMO_MODE=false\` 即可接入真实大模型。

我可以帮你：
- 📝 写作与润色
- 💡 头脑风暴
- 📚 学习辅导
- 💻 编程辅助

请继续提问吧！`;

  for (const char of reply) {
    await new Promise((r) => setTimeout(r, 12));
    yield char;
  }
}

export async function streamChat(
  messages: ChatMessage[],
  model: string,
  callbacks: StreamCallbacks,
  signal?: AbortSignal
): Promise<void> {
  if (DEMO_MODE) {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    try {
      for await (const token of demoStream(lastUser?.content || '')) {
        if (signal?.aborted) return;
        callbacks.onToken(token);
      }
      callbacks.onDone();
    } catch (err) {
      callbacks.onError(err instanceof Error ? err : new Error(String(err)));
    }
    return;
  }

  try {
    const response = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${API_KEY}`,
      },
      body: JSON.stringify({
        model: model || DEFAULT_MODEL,
        messages,
        stream: true,
        temperature: 0.7,
      }),
      signal,
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`模型 API 错误 (${response.status}): ${text}`);
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error('无法读取流式响应');

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data: ')) continue;
        const data = trimmed.slice(6);
        if (data === '[DONE]') continue;

        try {
          const parsed = JSON.parse(data);
          const token = parsed.choices?.[0]?.delta?.content;
          if (token) callbacks.onToken(token);
        } catch {
          // skip malformed chunks
        }
      }
    }

    callbacks.onDone();
  } catch (err) {
    if (signal?.aborted) return;
    callbacks.onError(err instanceof Error ? err : new Error(String(err)));
  }
}

export const AVAILABLE_MODELS = [
  { id: 'deepseek-v4-chat', name: 'DeepSeek V4', description: '高质量通用对话' },
  { id: 'deepseek-v4-pro', name: 'DeepSeek V4 Pro', description: '更强推理能力' },
  { id: 'deepseek-v4-flash', name: 'DeepSeek V4 Flash', description: '快速响应' },
];

export function isDemoMode(): boolean {
  return DEMO_MODE;
}
