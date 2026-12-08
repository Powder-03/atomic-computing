import { useEffect, useState } from 'react';
import { RefreshCw, Sparkles, X } from 'lucide-react';
import { boardsApi } from '../api/client';

const SOURCE_BADGES = {
  llm: { label: 'AI Generated', classes: 'bg-violet-100 text-violet-800 border-violet-200' },
  fallback: { label: 'Smart Summary', classes: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  cached: { label: 'Cached', classes: 'bg-slate-100 text-slate-700 border-slate-200' },
};

function renderInlineBold(text) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function FormattedSummary({ markdown }) {
  const lines = markdown.split('\n');
  return (
    <div className="space-y-2 text-sm text-slate-700 leading-relaxed">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={idx} className="h-1" />;
        if (line.startsWith('### ')) {
          return (
            <h3 key={idx} className="text-sm font-bold text-slate-900 pt-2">
              {line.slice(4)}
            </h3>
          );
        }
        if (line.startsWith('- ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-2">
              <span className="text-indigo-500 mt-1">•</span>
              <div>{renderInlineBold(line.slice(2))}</div>
            </div>
          );
        }
        return <p key={idx}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
}

export default function SummaryModal({ boardId, boardTitle, canGenerate, onClose }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function loadCached() {
      setLoading(true);
      setError('');
      try {
        const res = await boardsApi.getSummary(boardId);
        if (active) setData(res);
      } catch (err) {
        if (active) setError(err.message || 'Failed to load summary');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadCached();
    return () => {
      active = false;
    };
  }, [boardId]);

  async function handleGenerate() {
    setGenerating(true);
    setError('');
    try {
      const res = await boardsApi.generateSummary(boardId);
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to generate summary');
    } finally {
      setGenerating(false);
    }
  }

  const badge = data ? SOURCE_BADGES[data.source] || SOURCE_BADGES.cached : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-xl w-full p-6 relative max-h-[85vh] flex flex-col">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close AI summary modal"
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-1">
          <div className="p-2 rounded-xl bg-violet-100 text-violet-700">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">AI Board Summary</h2>
            <p className="text-xs text-slate-500">Scoped strictly to &ldquo;{boardTitle}&rdquo;</p>
          </div>
        </div>

        {data?.updated_at && (
          <div className="flex items-center gap-2 mt-3 mb-2">
            {badge && (
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.classes}`}
              >
                {badge.label}
              </span>
            )}
            <span className="text-xs text-slate-400">
              Updated {new Date(data.updated_at).toLocaleString()}
            </span>
          </div>
        )}

        {error && (
          <div className="my-2 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="flex-1 overflow-y-auto my-3 rounded-xl bg-slate-50 border border-slate-200 p-4">
          {loading ? (
            <div className="text-sm text-slate-500 py-8 text-center">Loading summary...</div>
          ) : data?.summary ? (
            <FormattedSummary markdown={data.summary} />
          ) : (
            <div className="text-sm text-slate-500 py-8 text-center">
              No summary has been generated for this board yet.
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 pt-2">
          {canGenerate ? (
            <button
              type="button"
              disabled={generating || loading}
              onClick={handleGenerate}
              className="flex items-center gap-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 px-4 py-2 text-xs font-semibold text-white transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${generating ? 'animate-spin' : ''}`} />
              {generating ? 'Generating...' : 'Generate / Refresh Summary'}
            </button>
          ) : (
            <p className="text-xs text-slate-500">
              Viewers can read cached summaries. Ask a member or owner to refresh.
            </p>
          )}

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
