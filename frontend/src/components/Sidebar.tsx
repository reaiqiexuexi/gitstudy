import { useState, useEffect } from 'react';
import { useChatStore, useAuthStore } from '../store';
import SettingsModal from './SettingsModal';

export default function Sidebar() {
  const {
    conversations,
    currentConversation,
    searchQuery,
    setSearchQuery,
    loadConversations,
    selectConversation,
    createConversation,
    deleteConversation,
    updateConversation,
  } = useChatStore();
  const { user, logout } = useAuthStore();
  const [showSettings, setShowSettings] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [menuId, setMenuId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadConversations(searchQuery || undefined);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, loadConversations]);

  const handleRename = async (id: string) => {
    if (editTitle.trim()) {
      await updateConversation(id, { title: editTitle.trim() });
    }
    setEditingId(null);
  };

  const handleDelete = async (id: string) => {
    if (confirm('确定删除这个对话吗？')) {
      await deleteConversation(id);
    }
    setMenuId(null);
  };

  return (
    <>
      <aside className="w-72 shrink-0 flex flex-col h-full bg-[var(--color-surface-light)] border-r border-[var(--color-border)]">
        {/* Logo & New Chat */}
        <div className="p-4 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-2xl">🤖</span>
            <span className="font-semibold text-[var(--color-text)]">AI 助手</span>
          </div>
          <button
            onClick={createConversation}
            className="w-full py-2.5 rounded-lg border border-[var(--color-border)] hover:border-[var(--color-primary)] hover:bg-[var(--color-primary)]/10 text-[var(--color-text)] text-sm font-medium transition-colors flex items-center justify-center gap-2"
          >
            <span>+</span> 新建对话
          </button>
        </div>

        {/* Search */}
        <div className="px-4 py-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索对话..."
            className="w-full px-3 py-2 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-primary)]"
          />
        </div>

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto px-2 py-2">
          {conversations.length === 0 ? (
            <p className="text-center text-[var(--color-text-muted)] text-sm py-8">
              暂无对话记录
            </p>
          ) : (
            conversations.map((conv) => (
              <div key={conv.id} className="relative group mb-0.5">
                {editingId === conv.id ? (
                  <input
                    autoFocus
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    onBlur={() => handleRename(conv.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleRename(conv.id);
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-[var(--color-surface)] border border-[var(--color-primary)] text-sm text-[var(--color-text)] outline-none"
                  />
                ) : (
                  <button
                    onClick={() => selectConversation(conv.id)}
                    className={`w-full text-left px-3 py-2.5 rounded-lg text-sm transition-colors flex items-center gap-2 ${
                      currentConversation?.id === conv.id
                        ? 'bg-[var(--color-primary)]/20 text-[var(--color-text)]'
                        : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-lighter)] hover:text-[var(--color-text)]'
                    }`}
                  >
                    {conv.is_pinned ? <span className="shrink-0">📌</span> : <span className="shrink-0">💬</span>}
                    <span className="truncate flex-1">{conv.title}</span>
                  </button>
                )}

                <button
                  onClick={() => setMenuId(menuId === conv.id ? null : conv.id)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 w-6 h-6 rounded text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-lighter)] text-xs transition-opacity"
                >
                  ···
                </button>

                {menuId === conv.id && (
                  <div className="absolute right-0 top-full z-10 mt-1 w-36 bg-[var(--color-surface-light)] border border-[var(--color-border)] rounded-lg shadow-xl py-1">
                    <button
                      onClick={() => {
                        setEditTitle(conv.title);
                        setEditingId(conv.id);
                        setMenuId(null);
                      }}
                      className="w-full text-left px-3 py-2 text-sm text-[var(--color-text)] hover:bg-[var(--color-surface-lighter)]"
                    >
                      重命名
                    </button>
                    <button
                      onClick={() => {
                        updateConversation(conv.id, { is_pinned: conv.is_pinned ? 0 : 1 });
                        setMenuId(null);
                      }}
                      className="w-full text-left px-3 py-2 text-sm text-[var(--color-text)] hover:bg-[var(--color-surface-lighter)]"
                    >
                      {conv.is_pinned ? '取消置顶' : '置顶'}
                    </button>
                    <button
                      onClick={() => handleDelete(conv.id)}
                      className="w-full text-left px-3 py-2 text-sm text-red-400 hover:bg-[var(--color-surface-lighter)]"
                    >
                      删除
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* User Footer */}
        <div className="p-4 border-t border-[var(--color-border)]">
          <button
            onClick={() => setShowSettings(true)}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-[var(--color-surface-lighter)] transition-colors"
          >
            <div className="w-8 h-8 rounded-full bg-[var(--color-primary)] flex items-center justify-center text-sm text-white">
              {user?.nickname?.[0]?.toUpperCase() || 'U'}
            </div>
            <div className="flex-1 text-left min-w-0">
              <p className="text-sm font-medium text-[var(--color-text)] truncate">{user?.nickname}</p>
              <p className="text-xs text-[var(--color-text-muted)] truncate">{user?.email}</p>
            </div>
            <span className="text-[var(--color-text-muted)]">⚙️</span>
          </button>
        </div>
      </aside>

      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} onLogout={logout} />}
    </>
  );
}
