import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { MODEL_META } from "../config/models";
import PixelAvatar from "../components/arena/PixelAvatar";

const TONE_LABELS = {
  formal: "Formal", aggressive: "Aggressive",
  socratic: "Socratic", satirical: "Satirical",
};

function ModelPill({ modelId }) {
  const meta = MODEL_META[modelId];
  if (!meta) return null;
  return (
    <div
      className="w-6 h-6 rounded-md border flex items-center justify-center flex-shrink-0"
      style={{ background: meta.bg, borderColor: meta.border }}
      title={`${meta.character} (${meta.name})`}
    >
      <PixelAvatar modelId={modelId} state="idle" size={18} />
    </div>
  );
}

function DebateCard({ debate, onClick, menuOpen, setMenuOpen, onRename, onPin, onShare, renamingId, setRenamingId, renameValue, setRenameValue, copied, setConfirmDelete }) {
  const date = new Date(debate.createdAt);
  const formatted = date.toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
  });
  const assignedModels = Object.entries(debate.roles || {})
    .filter(([, role]) => role && role !== '')
    .map(([modelId]) => modelId);

  const displayTitle = debate.title || debate.topic;
  const isMenuOpen = menuOpen === debate._id;
  const isRenaming = renamingId === debate._id;

  return (
    <div className="relative group w-full">
      <div
        onClick={onClick}
        className="w-full text-left bg-[#111] border border-[#2a2a2a] rounded-xl px-5 py-4 flex flex-col gap-3 hover:border-[#444] transition-all"
      >
        <div className="flex items-start justify-between gap-4">
          {isRenaming ? (
            <input
              autoFocus
              value={renameValue}
              onChange={e => setRenameValue(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') onRename(debate._id);
                if (e.key === 'Escape') { setRenamingId(null); setRenameValue(""); }
              }}
              onBlur={() => onRename(debate._id)}
              onClick={e => e.stopPropagation()}
              className="flex-1 bg-transparent border-b border-[#444] text-sm text-[#f0ece4] outline-none pb-0.5"
            />
          ) : (
            <p className="text-sm font-medium text-[#f0ece4] leading-snug line-clamp-2 flex-1">
              {debate.pinned && <span className="text-[#555] mr-1.5">📌</span>}
              {displayTitle}
            </p>
          )}
          <div className="flex items-center gap-2 flex-shrink-0">
            {debate.mode === 'chaos' && (
              <span className="font-pixel text-[9px] text-[#fb923c] border border-[#4a2614] bg-[#1d110a] rounded px-1.5 py-1">
                CHAOS
              </span>
            )}
            <button
              onClick={e => { e.stopPropagation(); setMenuOpen(isMenuOpen ? null : debate._id); }}
              aria-label="Debate actions"
              className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 p-1 rounded-lg text-[#444] hover:text-[#888] hover:bg-[#1a1a1a] transition-all"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/>
              </svg>
            </button>
            <span className="text-[10px] text-[#444] border border-[#2a2a2a] rounded-lg px-2 py-1">
              {debate.status === 'completed' ? 'View' : 'Resume →'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1">
            {assignedModels.map((m) => (
              <ModelPill key={m} modelId={m} />
            ))}
          </div>
          <div className="w-px h-3 bg-[#2a2a2a]" />
          <span className="text-[11px] text-[#444]">{debate.rounds || 3} rounds</span>
          {debate.tone && (
            <>
              <div className="w-px h-3 bg-[#2a2a2a]" />
              <span className="text-[11px] text-[#444]">{TONE_LABELS[debate.tone] || debate.tone}</span>
            </>
          )}
          <span className="text-[11px] text-[#333] ml-auto">{formatted}</span>
        </div>

        {debate.summary && (
          <p className="text-xs text-[#444] leading-relaxed border-t border-[#1a1a1a] pt-3">
            {debate.summary}
          </p>
        )}
      </div>

      {/* Dropdown menu */}
      {isMenuOpen && (
        <div className="absolute top-10 right-0 z-50 bg-[#111] border border-[#2a2a2a] rounded-xl overflow-hidden shadow-xl min-w-[140px]">
          <button
            onClick={e => { e.stopPropagation(); setRenamingId(debate._id); setRenameValue(debate.title || debate.topic); setMenuOpen(null); }}
            className="w-full text-left px-4 py-2.5 text-xs text-[#bbb] hover:bg-[#1a1a1a] transition-colors"
          >
            Rename
          </button>
          <button
            onClick={e => { e.stopPropagation(); onPin(debate._id); }}
            className="w-full text-left px-4 py-2.5 text-xs text-[#bbb] hover:bg-[#1a1a1a] transition-colors"
          >
            {debate.pinned ? 'Unpin' : 'Pin'}
          </button>
          <button
            onClick={e => { e.stopPropagation(); onShare(debate._id); }}
            className="w-full text-left px-4 py-2.5 text-xs text-[#bbb] hover:bg-[#1a1a1a] transition-colors"
          >
            {copied === debate._id ? 'Copied!' : 'Share'}
          </button>
          <button
            onClick={e => { e.stopPropagation(); setMenuOpen(null); setConfirmDelete(debate._id); }}
            className="w-full text-left px-4 py-2.5 text-xs text-red-400 hover:bg-[#1a1a1a] transition-colors"
          >
            Delete
          </button>
        </div>
      )}
    </div>
  );
}

export default function History() {
  const navigate = useNavigate();
  const { authFetch, logout  } = useAuth();
  const [debates, setDebates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [menuOpen, setMenuOpen] = useState(null); 
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null); 
  const [copied, setCopied] = useState(null);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch("/api/debate/history");
      if (!res) return;
      if (!res.ok) throw new Error("Failed to load history");
      const data = await res.json();
      setDebates(Array.isArray(data) ? data : []);
    } catch {
      setError("Couldn't load your debates.");
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClose = () => setMenuOpen(null);
    const handleKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(null);
    };
    window.addEventListener('click', handleClose);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('click', handleClose);
      window.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

    const handleLogout = () => {
      logout();
      navigate('/login');
    };

    const handleRename = async (id) => {
      const trimmed = renameValue.trim();
      if (!trimmed) {
        setRenamingId(null);
        setRenameValue("");
        return;
      }
      try {
        const res = await authFetch(`/api/debate/${id}/rename`, {
          method: 'PATCH',
          body: JSON.stringify({ title: trimmed }),
        });
        if (!res || !res.ok) return;
        setDebates(prev => prev.map(d => d._id === id ? { ...d, title: trimmed } : d));
        setRenamingId(null);
        setRenameValue("");
      } catch (err) {
        console.error(err);
      }
    };

    const handleDelete = async (id) => {
      try {
        const res = await authFetch(`/api/debate/${id}`, { method: 'DELETE' });
        if (!res || !res.ok) return;
        setDebates(prev => prev.filter(d => d._id !== id));
        setConfirmDelete(null);
      } catch (err) {
        console.error(err);
      }
    };

    const handlePin = async (id) => {
      try {
        const res = await authFetch(`/api/debate/${id}/pin`, { method: 'PATCH' });
        if (!res || !res.ok) return;
        const data = await res.json();
        setDebates(prev => {
          const updated = prev.map(d => d._id === id ? { ...d, pinned: data.pinned } : d);
          return [...updated.filter(d => d.pinned), ...updated.filter(d => !d.pinned)];
        });
        setMenuOpen(null);
      } catch (err) {
        console.error(err);
      }
    };

    const handleShare = async (id) => {
      try {
        const res = await authFetch(`/api/debate/${id}/share`, { method: 'POST' });
        if (!res || !res.ok) return;
        const data = await res.json();
        const url = `${window.location.origin}/share/${data.shareId}`;
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(url);
        } else {
          window.prompt("Copy this share link:", url);
        }
        setCopied(id);
        setTimeout(() => setCopied(null), 2000);
        setMenuOpen(null);
      } catch (err) {
        console.error(err);
      }
    };

  return (
    <div className="min-h-screen bg-[#0a0a0a] font-['DM_Sans']">
      <div className="flex items-center justify-between px-5 py-3 border-b border-[#1a1a1a]">
        <button
          onClick={() => navigate("/")}
          className="font-['Syne'] text-base font-bold text-[#f0ece4] hover:text-white transition-colors"
        >
          Vivadh
        </button>

        <div className="flex items-center gap-3">
          <button
            onClick={handleLogout}
            className="text-[11px] text-[#444] hover:text-[#888] transition-colors"
          >
            Logout
          </button>
          <button
            onClick={() => navigate("/setup")}
            className="px-4 py-2 bg-[#f0ece4] text-[#0a0a0a] rounded-xl text-xs font-medium hover:bg-white transition-all active:scale-95"
          >
            New debate
          </button>
        </div>
        </div>

      <div className="max-w-2xl mx-auto px-4 py-10">
        <div className="mb-8">
          <h1 className="font-['Syne'] text-2xl font-bold text-[#f0ece4] mb-1">History</h1>
          <p className="text-xs text-[#444]">All your past debates.</p>
        </div>

        {loading && (
          <div className="flex flex-col gap-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="w-full h-24 bg-[#111] border border-[#1a1a1a] rounded-xl animate-pulse" />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="text-center py-16">
            <p className="text-sm text-[#444] mb-4">{error}</p>
            <button onClick={fetchHistory}
              className="text-xs text-[#555] border border-[#2a2a2a] rounded-xl px-4 py-2 hover:border-[#444] hover:text-[#888] transition-all">
              Try again
            </button>
          </div>
        )}

        {!loading && !error && debates.length === 0 && (
          <div className="text-center py-20">
            <p className="text-sm text-[#333] mb-2">No debates yet.</p>
            <p className="text-xs text-[#222] mb-6">Start one.</p>
            <button onClick={() => navigate("/setup")}
              className="px-5 py-2.5 bg-[#f0ece4] text-[#0a0a0a] rounded-xl text-xs font-medium hover:bg-white transition-all active:scale-95">
              Start a debate
            </button>
          </div>
        )}

        {!loading && !error && debates.length > 0 && (
          <div className="flex flex-col gap-3">
            {debates.map((debate) => (
            <DebateCard
              key={debate._id}
              debate={debate}
              onClick={() => navigate(`/debate/${debate._id}`)}
              menuOpen={menuOpen}
              setMenuOpen={setMenuOpen}
              onRename={handleRename}
              onPin={handlePin}
              onShare={handleShare}
              renamingId={renamingId}
              setRenamingId={setRenamingId}
              renameValue={renameValue}
              setRenameValue={setRenameValue}
              copied={copied}
              setConfirmDelete={setConfirmDelete}
            />
          ))}
          </div>
        )}
      </div>
      {confirmDelete && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-[#111] border border-[#2a2a2a] rounded-xl p-6 max-w-sm w-full flex flex-col gap-4">
            <p className="text-sm text-[#f0ece4]">Delete this debate?</p>
            <p className="text-xs text-[#555]">This is permanent and cannot be undone.</p>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmDelete(null)}
                className="flex-1 py-2.5 border border-[#2a2a2a] text-[#666] rounded-xl text-sm hover:border-[#444] transition-all"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(confirmDelete)}
                className="flex-1 py-2.5 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-sm hover:bg-red-500/20 transition-all"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}