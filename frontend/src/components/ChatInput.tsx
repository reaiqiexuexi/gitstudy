import { useState, useRef, useEffect } from 'react';
import { useChatStore } from '../store';

interface Props {
  onSend: (content: string) => void;
}

export default function ChatInput({ onSend }: Props) {
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { isGenerating, stopGeneration, templates } = useChatStore();
  const [showTemplates, setShowTemplates] = useState(false);

  useEffect(() => {
    const ta = textareaRef.current;
    if (ta) {
      ta.style.height = 'auto';
      ta.style.height = Math.min(ta.scrollHeight, 200) + 'px';
    }
  }, [input]);

  const handleSubmit = async () => {
    const content = input.trim();
    if (!content || isGenerating) return;
    setError('');
    setInput('');
    try {
      await onSend(content);
    } catch (err) {
      setError(err instanceof Error ? err.message : '发送失败');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const applyTemplate = (prompt: string) => {
    setInput(prompt);
    setShowTemplates(false);
    textareaRef.current?.focus();
  };

  return (
    <div className="border-t border-[var(--color-border)] bg-[var(--color-surface-light)] p-4">
      {error && (
        <p className="text-red-400 text-sm mb-2 px-1">{error}</p>
      )}

      {showTemplates && (
        <div className="mb-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
          {templates.map((t) => (
            <button
              key={t.id}
              onClick={() => applyTemplate(t.prompt)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] hover:border-[var(--color-primary)] text-sm text-left transition-colors"
            >
              <span>{t.icon}</span>
              <span className="text-[var(--color-text)]">{t.name}</span>
            </button>
          ))}
        </div>
      )}

      <div className="flex items-end gap-2 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl px-4 py-3 focus-within:border-[var(--color-primary)] transition-colors">
        <button
          onClick={() => setShowTemplates(!showTemplates)}
          className="text-[var(--color-text-muted)] hover:text-[var(--color-text)] shrink-0 pb-1"
          title="提示词模板"
        >
          ✨
        </button>

        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="输入消息，Enter 发送，Shift+Enter 换行..."
          rows={1}
          disabled={isGenerating}
          className="flex-1 bg-transparent resize-none outline-none text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] max-h-[200px]"
        />

        {isGenerating ? (
          <button
            onClick={stopGeneration}
            className="shrink-0 px-3 py-1.5 rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500/30 text-sm font-medium transition-colors"
          >
            停止
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={!input.trim()}
            className="shrink-0 w-8 h-8 rounded-lg bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] disabled:opacity-40 disabled:cursor-not-allowed text-white flex items-center justify-center transition-colors"
          >
            ↑
          </button>
        )}
      </div>

      <p className="text-xs text-[var(--color-text-muted)] text-center mt-2">
        AI 可能会犯错，请核实重要信息
      </p>
    </div>
  );
}
