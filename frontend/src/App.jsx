import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';

function AppContent() {
  const { user, authLoading } = useAuth();
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500">
        Loading FlowBoard...
      </div>
    );
  }
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 text-slate-800">
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 max-w-md w-full text-center">
        <h1 className="text-xl font-bold text-slate-900">FlowBoard</h1>
        <p className="text-sm text-slate-500 mt-1">
          {user ? `Signed in as ${user.email}` : 'Frontend scaffold ready.'}
        </p>
      </div>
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
