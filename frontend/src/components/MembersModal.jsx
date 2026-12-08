import { useEffect, useState } from 'react';
import { Trash2, UserPlus, Users, X } from 'lucide-react';
import { boardsApi } from '../api/client';

export default function MembersModal({ boardId, isOwner, onClose }) {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function fetchMembers() {
      try {
        const list = await boardsApi.listMembers(boardId);
        if (active) setMembers(list);
      } catch (err) {
        if (active) setError(err.message || 'Failed to load members');
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchMembers();
    return () => {
      active = false;
    };
  }, [boardId]);

  async function handleInvite(e) {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    setSubmitting(true);
    setError('');
    try {
      const added = await boardsApi.addMember(boardId, { email: trimmed, role });
      setMembers((prev) => [...prev, added]);
      setEmail('');
    } catch (err) {
      setError(err.message || 'Failed to add member');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRoleChange(userId, nextRole) {
    setError('');
    try {
      const updated = await boardsApi.updateMemberRole(boardId, userId, nextRole);
      setMembers((prev) => prev.map((m) => (m.user_id === userId ? updated : m)));
    } catch (err) {
      setError(err.message || 'Failed to update role');
    }
  }

  async function handleRemove(userId) {
    setError('');
    try {
      await boardsApi.removeMember(boardId, userId);
      setMembers((prev) => prev.filter((m) => m.user_id !== userId));
    } catch (err) {
      setError(err.message || 'Failed to remove member');
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full p-6 relative max-h-[85vh] flex flex-col">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close members modal"
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-4">
          <div className="p-2 rounded-xl bg-slate-100 text-slate-700">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Board Members</h2>
            <p className="text-xs text-slate-500">
              {isOwner
                ? 'Invite registered users and manage role permissions'
                : 'Only board owners can add or modify member roles'}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-3 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        {isOwner && (
          <form onSubmit={handleInvite} className="mb-4 flex flex-wrap items-center gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Registered user email..."
              className="flex-1 min-w-44 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <select
              aria-label="Invite role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-medium bg-white"
            >
              <option value="member">Member</option>
              <option value="viewer">Viewer</option>
              <option value="owner">Owner</option>
            </select>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-3 py-2 text-xs font-semibold text-white transition cursor-pointer disabled:opacity-50"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Add
            </button>
          </form>
        )}

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
          {loading ? (
            <div className="p-6 text-center text-sm text-slate-500">Loading members...</div>
          ) : (
            members.map((m) => (
              <div key={m.user_id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 truncate">{m.name}</div>
                  <div className="text-xs text-slate-500 truncate">{m.email}</div>
                </div>

                {isOwner ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      aria-label={`Role for ${m.email}`}
                      value={m.role}
                      onChange={(e) => handleRoleChange(m.user_id, e.target.value)}
                      className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-medium bg-white"
                    >
                      <option value="owner">owner</option>
                      <option value="member">member</option>
                      <option value="viewer">viewer</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleRemove(m.user_id)}
                      aria-label={`Remove ${m.email}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <span className="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-xs font-semibold uppercase text-slate-700">
                    {m.role}
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
