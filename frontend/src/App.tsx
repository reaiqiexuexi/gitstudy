import { useEffect } from 'react';
import { useAuthStore, useChatStore } from './store';
import AuthPage from './components/AuthPage';
import Sidebar from './components/Sidebar';
import ChatArea from './components/ChatArea';

export default function App() {
  const { token, isLoading, init } = useAuthStore();
  const { loadConversations, loadMeta } = useChatStore();

  useEffect(() => {
    init();
  }, [init]);

  useEffect(() => {
    if (token) {
      loadMeta();
      loadConversations();
    }
  }, [token, loadMeta, loadConversations]);

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center bg-[var(--color-surface)]">
        <div className="text-center">
          <div className="text-4xl mb-4 animate-pulse">🤖</div>
          <p className="text-[var(--color-text-muted)]">加载中...</p>
        </div>
      </div>
    );
  }

  if (!token) {
    return <AuthPage />;
  }

  return (
    <div className="h-full flex bg-[var(--color-surface)]">
      <Sidebar />
      <ChatArea />
    </div>
  );
}
