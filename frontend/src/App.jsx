import { useCallback, useEffect, useRef, useState } from 'react';
import { boardsApi, cardsApi, listsApi } from './api/client';
import AuthModal from './components/AuthModal';
import BoardHeader from './components/BoardHeader';
import BoardSelector from './components/BoardSelector';
import CardModal from './components/CardModal';
import KanbanBoard from './components/KanbanBoard';
import MembersModal from './components/MembersModal';
import Navbar from './components/Navbar';
import SummaryModal from './components/SummaryModal';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';

function AppContent() {
  const { user, authLoading } = useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [boards, setBoards] = useState([]);
  const [selectedBoardId, setSelectedBoardId] = useState(null);
  const [activeBoard, setActiveBoard] = useState(null);
  const [boardLoading, setBoardLoading] = useState(false);
  const [selectedCard, setSelectedCard] = useState(null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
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

  const loadBoards = useCallback(async (preferredBoardId = null) => {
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
  }, []);

  useEffect(() => {
    let active = true;
    async function syncForUser() {
      if (!user) {
        await Promise.resolve();
        if (!active) return;
        setBoards([]);
        setSelectedBoardId(null);
        setActiveBoard(null);
        setSelectedCard(null);
        setSummaryOpen(false);
        setMembersOpen(false);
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
          setSelectedCard(null);
          setSummaryOpen(false);
          setMembersOpen(false);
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

  async function handleCreateList(title) {
    if (!activeBoard) return;
    try {
      const created = await listsApi.create(activeBoard.id, title);
      setActiveBoard((prev) => (prev ? { ...prev, lists: [...prev.lists, created] } : prev));
    } catch (err) {
      showError(err.message || 'Failed to create list');
      throw err;
    }
  }

  async function handleRenameList(listId, title) {
    try {
      await listsApi.rename(listId, title);
      setActiveBoard((prev) =>
        prev
          ? {
              ...prev,
              lists: prev.lists.map((lst) => (lst.id === listId ? { ...lst, title } : lst)),
            }
          : prev,
      );
    } catch (err) {
      showError(err.message || 'Failed to rename list');
      throw err;
    }
  }

  async function handleDeleteList(listId) {
    if (!activeBoard) return;
    try {
      await listsApi.remove(listId);
      await loadBoardDetail(activeBoard.id);
    } catch (err) {
      showError(err.message || 'Failed to delete list');
    }
  }

  async function handleMoveList(listId, sourceIndex, destIndex) {
    if (!activeBoard) return;
    setActiveBoard((prev) => {
      if (!prev) return prev;
      const nextLists = [...prev.lists];
      const [moved] = nextLists.splice(sourceIndex, 1);
      nextLists.splice(destIndex, 0, moved);
      return {
        ...prev,
        lists: nextLists.map((lst, idx) => ({ ...lst, position: idx })),
      };
    });

    try {
      await listsApi.move(listId, destIndex);
    } catch (err) {
      showError(err.message || 'Failed to move list');
      await loadBoardDetail(activeBoard.id);
    }
  }

  async function handleCreateCard(listId, title) {
    try {
      const created = await cardsApi.create(listId, { title, description: '' });
      setActiveBoard((prev) =>
        prev
          ? {
              ...prev,
              lists: prev.lists.map((lst) =>
                lst.id === listId ? { ...lst, cards: [...lst.cards, created] } : lst,
              ),
            }
          : prev,
      );
    } catch (err) {
      showError(err.message || 'Failed to add card');
      throw err;
    }
  }

  async function handleSaveCard(cardId, payload) {
    try {
      const updated = await cardsApi.update(cardId, payload);
      setActiveBoard((prev) =>
        prev
          ? {
              ...prev,
              lists: prev.lists.map((lst) => ({
                ...lst,
                cards: lst.cards.map((c) => (c.id === cardId ? updated : c)),
              })),
            }
          : prev,
      );
    } catch (err) {
      showError(err.message || 'Failed to update card');
      throw err;
    }
  }

  async function handleDeleteCard(cardId) {
    if (!activeBoard) return;
    try {
      await cardsApi.remove(cardId);
      await loadBoardDetail(activeBoard.id);
    } catch (err) {
      showError(err.message || 'Failed to delete card');
      throw err;
    }
  }

  async function handleMoveCard(cardId, sourceListId, targetListId, sourceIndex, destIndex) {
    if (!activeBoard) return;
    setActiveBoard((prev) => {
      if (!prev) return prev;
      const nextLists = prev.lists.map((lst) => ({ ...lst, cards: [...lst.cards] }));
      const sourceList = nextLists.find((l) => l.id === sourceListId);
      const targetList = nextLists.find((l) => l.id === targetListId);
      if (!sourceList || !targetList) return prev;

      const [movedCard] = sourceList.cards.splice(sourceIndex, 1);
      if (!movedCard) return prev;

      const updatedCard = { ...movedCard, list_id: targetListId };
      targetList.cards.splice(destIndex, 0, updatedCard);

      sourceList.cards = sourceList.cards.map((c, idx) => ({ ...c, position: idx }));
      if (sourceListId !== targetListId) {
        targetList.cards = targetList.cards.map((c, idx) => ({ ...c, position: idx }));
      }

      return { ...prev, lists: nextLists };
    });

    try {
      await cardsApi.move(cardId, targetListId, destIndex);
    } catch (err) {
      showError(err.message || 'Failed to move card');
      await loadBoardDetail(activeBoard.id);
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
  const canEdit = displayedBoard ? displayedBoard.role !== 'viewer' : false;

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
          onOpenSummary={() => setSummaryOpen(true)}
          onOpenMembers={() => setMembersOpen(true)}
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
          <KanbanBoard
            board={displayedBoard}
            onCreateList={handleCreateList}
            onRenameList={handleRenameList}
            onDeleteList={handleDeleteList}
            onMoveList={handleMoveList}
            onCreateCard={handleCreateCard}
            onMoveCard={handleMoveCard}
            onSelectCard={setSelectedCard}
          />
        )}
      </main>

      <AuthModal
        isOpen={!user || authModalOpen}
        allowClose={Boolean(user)}
        onClose={() => setAuthModalOpen(false)}
      />

      {selectedCard && (
        <CardModal
          key={selectedCard.id}
          card={selectedCard}
          canEdit={canEdit}
          onClose={() => setSelectedCard(null)}
          onSave={handleSaveCard}
          onDelete={handleDeleteCard}
        />
      )}

      {summaryOpen && displayedBoard && (
        <SummaryModal
          boardId={displayedBoard.id}
          boardTitle={displayedBoard.title}
          canGenerate={canEdit}
          onClose={() => setSummaryOpen(false)}
        />
      )}

      {membersOpen && displayedBoard && (
        <MembersModal
          boardId={displayedBoard.id}
          isOwner={displayedBoard.role === 'owner'}
          onClose={() => setMembersOpen(false)}
        />
      )}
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
