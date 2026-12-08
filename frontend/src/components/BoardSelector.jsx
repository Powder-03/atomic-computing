import { useState } from 'react';
import { FolderKanban, Plus, X } from 'lucide-react';

export default function BoardSelector({ boards, selectedBoardId, onSelectBoard, onCreateBoard }) {
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleCreate(e) {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    setSubmitting(true);
    try {
      await onCreateBoard(trimmed);
      setNewTitle('');
      setCreating(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1">
        <FolderKanban className="w-3.5 h-3.5 text-slate-400" />
        <select
          aria-label="Select board"
          value={selectedBoardId ?? ''}
          onChange={(e) => onSelectBoard(Number(e.target.value))}
          disabled={boards.length === 0}
          className="bg-transparent text-xs font-medium text-white focus:outline-none cursor-pointer pr-2"
        >
          {boards.length === 0 ? (
            <option value="" className="text-slate-900">
              No boards yet
            </option>
          ) : (
            boards.map((b) => (
              <option key={b.id} value={b.id} className="text-slate-900">
                {b.title} ({b.role})
              </option>
            ))
          )}
        </select>
      </div>

      {creating ? (
        <form onSubmit={handleCreate} className="flex items-center gap-1.5">
          <input
            type="text"
            autoFocus
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Board name..."
            maxLength={120}
            className="rounded-lg bg-slate-800 border border-slate-600 px-2.5 py-1 text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-400 w-36"
          />
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-2.5 py-1 text-xs font-semibold text-white transition cursor-pointer disabled:opacity-50"
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => {
              setCreating(false);
              setNewTitle('');
            }}
            aria-label="Cancel new board"
            className="p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="flex items-center gap-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-2.5 py-1.5 text-xs font-semibold text-white transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          New Board
        </button>
      )}
    </div>
  );
}
