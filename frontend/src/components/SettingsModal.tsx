import { useState } from 'react';
import { useChatStore } from '../store';
import { api } from '../api/client';

interface Props {
  onClose: () => void;
  onLogout: () => void;
}

export default function SettingsModal({ onClose, onLogout }: Props) {
  const { theme, setTheme, clearContext, currentConversation, demoMode } = useChatStore();
  const [feedback, setFeedback] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [activeTab, setActiveTab] = useState<'general' | 'privacy' | 'feedback'>('general');

  const handleFeedback = async () => {
    if (!feedback.trim()) return;
    await api.user.feedback(feedback);
    setFeedbackSent(true);
    setFeedback('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg bg-[var(--color-surface-light)] rounded-2xl border border-[var(--color-border)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--color-border)]">
          <h2 className="text-lg font-semibold text-[var(--color-text)]">设置</h2>
          <button onClick={onClose} className="text-[var(--color-text-muted)] hover:text-[var(--color-text)] text-xl">×</button>
        </div>

        <div className="flex border-b border-[var(--color-border)]">
          {(['general', 'privacy', 'feedback'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-3 text-sm font-medium transition-colors ${
                activeTab === tab
                  ? 'text-[var(--color-primary)] border-b-2 border-[var(--color-primary)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              {tab === 'general' ? '通用' : tab === 'privacy' ? '隐私' : '反馈'}
            </button>
          ))}
        </div>

        <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
          {activeTab === 'general' && (
            <>
              <div>
                <label className="block text-sm text-[var(--color-text-muted)] mb-2">主题</label>
                <div className="flex gap-2">
                  {(['dark', 'light'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setTheme(t)}
                      className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
                        theme === t
                          ? 'bg-[var(--color-primary)] text-white'
                          : 'bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)]'
                      }`}
                    >
                      {t === 'dark' ? '🌙 深色' : '☀️ 浅色'}
                    </button>
                  ))}
                </div>
              </div>

              {demoMode && (
                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-sm text-amber-400">
                  当前为演示模式。在 backend/.env 配置 LLM_API_KEY 可接入真实大模型。
                </div>
              )}

              {currentConversation && (
                <button
                  onClick={() => {
                    if (confirm('确定清除当前对话的所有消息吗？')) {
                      clearContext();
                    }
                  }}
                  className="w-full py-2 rounded-lg border border-[var(--color-border)] text-[var(--color-text)] text-sm hover:bg-[var(--color-surface-lighter)] transition-colors"
                >
                  清除当前对话上下文
                </button>
              )}

              <button
                onClick={onLogout}
                className="w-full py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm hover:bg-red-500/20 transition-colors"
              >
                退出登录
              </button>
            </>
          )}

          {activeTab === 'privacy' && (
            <div className="space-y-4 text-sm text-[var(--color-text-muted)]">
              <section>
                <h3 className="font-medium text-[var(--color-text)] mb-2">用户协议</h3>
                <p>使用本服务即表示您同意遵守相关使用条款。请勿利用本服务生成违法、有害或侵权内容。</p>
              </section>
              <section>
                <h3 className="font-medium text-[var(--color-text)] mb-2">隐私政策</h3>
                <p>您的对话数据存储在本地服务器数据库中，我们不会将数据出售给第三方。您可以随时删除对话记录或注销账号。</p>
              </section>
              <section>
                <h3 className="font-medium text-[var(--color-text)] mb-2">数据管理</h3>
                <p>所有对话消息均关联到您的账号，删除对话或注销账号将永久清除相关数据。</p>
              </section>
            </div>
          )}

          {activeTab === 'feedback' && (
            <div className="space-y-3">
              <p className="text-sm text-[var(--color-text-muted)]">遇到问题或有建议？告诉我们：</p>
              <textarea
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                rows={4}
                placeholder="描述你的问题或建议..."
                className="w-full px-3 py-2 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)] text-sm resize-none focus:outline-none focus:border-[var(--color-primary)]"
              />
              {feedbackSent && (
                <p className="text-green-400 text-sm">感谢你的反馈！</p>
              )}
              <button
                onClick={handleFeedback}
                disabled={!feedback.trim()}
                className="w-full py-2 rounded-lg bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white text-sm font-medium disabled:opacity-50 transition-colors"
              >
                提交反馈
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
