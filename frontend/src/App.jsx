import { useState } from 'react';
import AuthModal from './components/AuthModal';
import Navbar from './components/Navbar';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';

function AppContent() {
  const { user, authLoading } = useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500">
        Loading FlowBoard...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-100">
      <Navbar onOpenAuth={() => setAuthModalOpen(true)} />
      <main className="flex-1 flex items-center justify-center p-6">
        {user ? (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 text-center max-w-md w-full">
            <h2 className="text-lg font-bold text-slate-900">Welcome, {user.name}</h2>
            <p className="text-sm text-slate-500 mt-1">
              Signed in as <span className="font-medium text-slate-700">{user.email}</span>
            </p>
          </div>
        ) : (
          <div className="text-center text-slate-500 text-sm">
            Please sign in or pick a demo role to view boards.
          </div>
        )}
      </main>
      <AuthModal
        isOpen={!user || authModalOpen}
        allowClose={Boolean(user)}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
