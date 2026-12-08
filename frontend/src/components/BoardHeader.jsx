import { useState } from 'react';
import { Check, Pencil, Sparkles, Trash2, Users, X } from 'lucide-react';

const ROLE_STYLES = {
  owner: 'bg-amber-100 text-amber-800 border-amber-300',
  member: 'bg-indigo-100 text-indigo-800 border-indigo-300',
  viewer: 'bg-slate-200 text-slate-700 border-slate-300',
};

export default function BoardHeader({
  board,
  onRenameBoard,
  onDeleteBoard,
  onOpenSummary,
  onOpenMembers,
}) {
  const [editing, setEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState(board.title);
  const [busy, setBusy] = useState(false);

  const isOwner = board.role === 'owner';
  const isViewer = board.role === 'viewer';

  async function handleSaveRename(e) {
    e.preventDefault();
    const trimmed = titleDraft.trim();
    if (!trimmed || trimmed === board.title) {
      setEditing(false);
      setTitleDraft(board.title);
      return;
    }
    setBusy(true);
    try {
      await onRenameBoard(trimmed);
      setEditing(false);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete board "${board.title}" and all its lists and cards?`)) {
      return;
    }
    setBusy(true);
    try {
      await onDeleteBoard();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-white border-b border-slate-200 px-4 py-3">
      <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {editing && isOwner ? (
            <form onSubmit={handleSaveRename} className="flex items-center gap-1.5">
              <input
                type="text"
                autoFocus
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                maxLength={120}
                className="rounded-lg border border-indigo-400 px-2.5 py-1 text-base font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="submit"
                disabled={busy}
                aria-label="Save board title"
                className="p-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setTitleDraft(board.title);
                }}
                aria-label="Cancel rename"
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900">{board.title}</h1>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => {
                    setTitleDraft(board.title);
                    setEditing(true);
                  }}
                  title="Rename board"
                  aria-label="Rename board"
                  className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide ${
              ROLE_STYLES[board.role] || ROLE_STYLES.viewer
            }`}
          >
            {board.role}
          </span>

          {isViewer && (
            <span className="text-xs text-slate-500 hidden sm:inline">
              Read-only access (editing & drag-and-drop disabled)
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSummary}
            className="flex items-center gap-1.5 rounded-lg bg-violet-50 hover:bg-violet-100 border border-violet-200 px-3 py-1.5 text-xs font-semibold text-violet-700 transition cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI Summary
          </button>

          <button
            type="button"
            onClick={onOpenMembers}
            className="flex items-center gap-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 transition cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            Members
          </button>

          {isOwner && (
            <button
              type="button"
              disabled={busy}
              onClick={handleDelete}
              title="Delete board"
              className="flex items-center gap-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Delete</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
