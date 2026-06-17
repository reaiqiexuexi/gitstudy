import { useEffect, useRef } from 'react';
import { useChatStore } from '../store';
import MessageBubble from './MessageBubble';
import ChatInput from './ChatInput';

export default function ChatArea() {
  const {
    currentConversation,
    isGenerating,
    sendMessage,
    regenerate,
    templates,
    demoMode,
    models,
    updateConversation,
  } = useChatStore();

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentConversation?.messages, isGenerating]);

  const messages = currentConversation?.messages || [];
  const hasMessages = messages.length > 0;

  const currentModel = models.find((m) => m.id === currentConversation?.model);

  return (
    <div className="flex-1 flex flex-col h-full min-w-0">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-border)] bg-[var(--color-surface-light)]">
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="font-medium text-[var(--color-text)] truncate">
            {currentConversation?.title || '新对话'}
          </h2>
          {demoMode && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 shrink-0">
              演示模式
            </span>
          )}
        </div>

        {currentConversation && (
          <select
            value={currentConversation.model}
            onChange={(e) => updateConversation(currentConversation.id, { model: e.target.value })}
            className="text-sm bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg px-2 py-1 text-[var(--color-text)] focus:outline-none focus:border-[var(--color-primary)]"
          >
            {models.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-6">
        {!hasMessages ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto">
            <div className="text-6xl mb-6">🤖</div>
            <h2 className="text-2xl font-semibold text-[var(--color-text)] mb-2">
              你好，有什么可以帮你？
            </h2>
            <p className="text-[var(--color-text-muted)] mb-8">
              我是你的 AI 助手，可以帮你写作、学习、编程和头脑风暴
            </p>

            <div className="grid grid-cols-2 gap-3 w-full">
              {templates.slice(0, 4).map((t) => (
                <button
                  key={t.id}
                  onClick={() => sendMessage(t.prompt + '请在此输入你的内容...')}
                  className="flex items-start gap-3 p-4 rounded-xl bg-[var(--color-surface-light)] border border-[var(--color-border)] hover:border-[var(--color-primary)] text-left transition-colors"
                >
                  <span className="text-xl">{t.icon}</span>
                  <div>
                    <p className="font-medium text-[var(--color-text)] text-sm">{t.name}</p>
                    <p className="text-xs text-[var(--color-text-muted)] mt-0.5">点击快速开始</p>
                  </div>
                </button>
              ))}
            </div>

            {currentModel && (
              <p className="text-xs text-[var(--color-text-muted)] mt-6">
                当前模型：{currentModel.name} — {currentModel.description}
              </p>
            )}
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-6">
            {messages.map((msg, idx) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                isStreaming={
                  isGenerating &&
                  msg.role === 'assistant' &&
                  idx === messages.length - 1
                }
                onRegenerate={
                  msg.role === 'assistant' && idx === messages.length - 1 && !isGenerating
                    ? regenerate
                    : undefined
                }
              />
            ))}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input */}
      <ChatInput onSend={sendMessage} />
    </div>
  );
}
