import { useCallback, useEffect, useRef, useState } from 'react';
import { boardsApi } from './api/client';
import AuthModal from './components/AuthModal';
import BoardHeader from './components/BoardHeader';
import BoardSelector from './components/BoardSelector';
import Navbar from './components/Navbar';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';

function AppContent() {
  const { user, authLoading } = useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [boards, setBoards] = useState([]);
  const [selectedBoardId, setSelectedBoardId] = useState(null);
  const [activeBoard, setActiveBoard] = useState(null);
  const [boardLoading, setBoardLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const selectedBoardIdRef = useRef(null);

  useEffect(() => {
    selectedBoardIdRef.current = selectedBoardId;
  }, [selectedBoardId]);

  const showError = useCallback((message) => {
    setToast({ type: 'error', message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadBoardDetail = useCallback(
    async (boardId) => {
      if (!boardId) {
        setActiveBoard(null);
        return;
      }
      setBoardLoading(true);
      try {
        const detail = await boardsApi.get(boardId);
        setActiveBoard(detail);
      } catch (err) {
        showError(err.message || 'Failed to load board');
        setActiveBoard(null);
      } finally {
        setBoardLoading(false);
      }
    },
    [showError],
  );

  const loadBoards = useCallback(
    async (preferredBoardId = null) => {
      const list = await boardsApi.list();
      setBoards(list);
      if (list.length === 0) {
        setSelectedBoardId(null);
        setActiveBoard(null);
        return;
      }
      const targetId =
        preferredBoardId && list.some((b) => b.id === preferredBoardId)
          ? preferredBoardId
          : list[0].id;
      setSelectedBoardId(targetId);
      const detail = await boardsApi.get(targetId);
      setActiveBoard(detail);
    },
    [],
  );

  useEffect(() => {
    let active = true;
    async function syncForUser() {
      if (!user) {
        await Promise.resolve();
        if (!active) return;
        setBoards([]);
        setSelectedBoardId(null);
        setActiveBoard(null);
        return;
      }
      try {
        setBoardLoading(true);
        const list = await boardsApi.list();
        if (!active) return;
        setBoards(list);
        if (list.length === 0) {
          setSelectedBoardId(null);
          setActiveBoard(null);
          return;
        }
        const preferred = selectedBoardIdRef.current;
        const targetId =
          preferred && list.some((b) => b.id === preferred) ? preferred : list[0].id;
        setSelectedBoardId(targetId);
        const detail = await boardsApi.get(targetId);
        if (active) {
          setActiveBoard(detail);
        }
      } catch (err) {
        if (active) {
          showError(err.message || 'Failed to load boards');
        }
      } finally {
        if (active) {
          setBoardLoading(false);
        }
      }
    }
    syncForUser();
    return () => {
      active = false;
    };
  }, [user, showError]);

  async function handleSelectBoard(boardId) {
    setSelectedBoardId(boardId);
    await loadBoardDetail(boardId);
  }

  async function handleCreateBoard(title) {
    try {
      const created = await boardsApi.create(title);
      await loadBoards(created.id);
    } catch (err) {
      showError(err.message || 'Failed to create board');
      throw err;
    }
  }

  async function handleRenameBoard(title) {
    if (!activeBoard) return;
    try {
      await boardsApi.rename(activeBoard.id, title);
      await loadBoards(activeBoard.id);
    } catch (err) {
      showError(err.message || 'Failed to rename board');
      throw err;
    }
  }

  async function handleDeleteBoard() {
    if (!activeBoard) return;
    try {
      await boardsApi.remove(activeBoard.id);
      await loadBoards(null);
    } catch (err) {
      showError(err.message || 'Failed to delete board');
    }
  }

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500">
        Loading FlowBoard...
      </div>
    );
  }

  const displayedBoard = user ? activeBoard : null;

  return (
    <div className="min-h-screen flex flex-col bg-slate-100">
      <Navbar onOpenAuth={() => setAuthModalOpen(true)}>
        {user && (
          <BoardSelector
            boards={boards}
            selectedBoardId={selectedBoardId}
            onSelectBoard={handleSelectBoard}
            onCreateBoard={handleCreateBoard}
          />
        )}
      </Navbar>

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 rounded-xl bg-rose-600 text-white px-4 py-2.5 text-sm font-medium shadow-lg">
          {toast.message}
        </div>
      )}

      {displayedBoard && (
        <BoardHeader
          board={displayedBoard}
          onRenameBoard={handleRenameBoard}
          onDeleteBoard={handleDeleteBoard}
          onOpenSummary={() => {}}
          onOpenMembers={() => {}}
        />
      )}

      <main className="flex-1 p-4 overflow-x-auto board-scroll">
        {!user ? (
          <div className="h-full flex items-center justify-center text-slate-500 text-sm">
            Please sign in or pick a demo role to view boards.
          </div>
        ) : boardLoading && !displayedBoard ? (
          <div className="h-full flex items-center justify-center text-slate-500 text-sm">
            Loading board...
          </div>
        ) : !displayedBoard ? (
          <div className="max-w-md mx-auto mt-16 bg-white rounded-xl border border-slate-200 p-6 text-center shadow-xs">
            <h2 className="text-base font-semibold text-slate-900">No Board Selected</h2>
            <p className="text-sm text-slate-500 mt-1">
              Click <strong>New Board</strong> in the top bar to create your first project board.
            </p>
          </div>
        ) : (
          <div className="max-w-[1600px] mx-auto text-sm text-slate-500">
            Board &ldquo;{displayedBoard.title}&rdquo; loaded ({displayedBoard.lists.length} lists).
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
