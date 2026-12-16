import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { MODEL_META, ROLE_LABELS } from "../config/models";
import { PERSONALITY_META } from "../config/personalities";
import { apiUrl } from "../utils/api";
import PixelAvatar from "../components/arena/PixelAvatar";

function Avatar({ modelId }) {
  const meta = MODEL_META[modelId];
  if (!meta) return null;
  return (
    <div
      className="w-9 h-9 rounded-lg border flex items-center justify-center flex-shrink-0"
      style={{ background: meta.bg, borderColor: meta.border }}
    >
      <PixelAvatar modelId={modelId} state="idle" size={28} />
    </div>
  );
}

export default function SharedDebate() {
  const { shareId } = useParams();
  const [debate, setDebate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchDebate = async () => {
      try {
        const res = await fetch(apiUrl(`/api/debate/shared/${shareId}`));
        if (!res.ok) throw new Error("Debate not found");
        const data = await res.json();
        setDebate(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchDebate();
  }, [shareId]);

  if (loading) return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
      <p className="text-xs text-[#333]">Loading...</p>
    </div>
  );

  if (error) return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
      <p className="text-sm text-[#444]">This debate doesn't exist or was removed.</p>
    </div>
  );

  const messages = debate.messages || [];
  let lastRound = 0;
  const rendered = [];

  messages.forEach((msg, i) => {
    if (msg.modelId === 'user') {
      rendered.push(
        <div key={`mod-${i}`} className="flex gap-3">
          <div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 bg-[#1a1a1a] border border-[#2a2a2a] text-[#666]">M</div>
          <div className="flex-1 bg-[#0f0f0f] border border-[#222] rounded-xl px-4 py-3">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-sm font-medium text-[#666]">Moderator</span>
            </div>
            <p className="text-sm text-[#555] leading-relaxed">{msg.content}</p>
          </div>
        </div>
      );
      return;
    }

    if (msg.round !== lastRound) {
      rendered.push(
        <div key={`rd-${msg.round}-${i}`} className="flex items-center gap-3 py-2">
          <div className="flex-1 h-px bg-[#1a1a1a]" />
          <span className="text-[11px] text-[#333] tracking-widest uppercase">Round {msg.round}</span>
          <div className="flex-1 h-px bg-[#1a1a1a]" />
        </div>
      );
      lastRound = msg.round;
    }

    const meta = MODEL_META[msg.modelId];
    if (!meta) return;
    const personalityInfo = msg.personality ? PERSONALITY_META[msg.personality] : null;

    rendered.push(
      <div key={i} className="flex gap-3">
        <Avatar modelId={msg.modelId} />
        <div className="flex-1 bg-[#111] border border-[#2a2a2a] rounded-xl px-4 py-3 min-w-0">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className="font-pixel text-xs font-bold" style={{ color: meta.color }}>{meta.character}</span>
            <span className="text-xs text-[#666]">{meta.name}</span>
            {msg.role && msg.role !== 'none' && (
              <span className="text-[10px] text-[#555] border border-[#2a2a2a] rounded px-1.5 py-0.5">
                {ROLE_LABELS[msg.role] || msg.role}
              </span>
            )}
            {personalityInfo && (
              <span className="text-[10px] text-[#fb923c] border border-[#4a2614] bg-[#1d110a] rounded px-1.5 py-0.5">
                {personalityInfo.label}
              </span>
            )}
            <span className="text-[10px] text-[#333] ml-auto">Round {msg.round}</span>
          </div>
          <p className="text-sm text-[#bbb] leading-relaxed">{msg.content}</p>
        </div>
      </div>
    );
  });

  return (
    <div className="min-h-screen bg-[#0a0a0a] font-['DM_Sans']">
      <div className="flex items-center justify-between px-5 py-3 border-b border-[#1a1a1a]">
        <span className="font-['Syne'] text-base font-bold text-[#f0ece4]">Vivadh</span>
        <span className="text-[10px] text-[#333] border border-[#1a1a1a] rounded-lg px-2 py-1">Read only</span>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-8 flex flex-col gap-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <p className="text-[11px] text-[#444] tracking-widest uppercase mb-2">Debate</p>
            <h1 className="font-['Syne'] text-xl font-bold text-[#f0ece4]">{debate.title || debate.topic}</h1>
          </div>
          {debate.mode === 'chaos' && (
            <span className="font-pixel text-[9px] text-[#fb923c] border border-[#4a2614] bg-[#1d110a] rounded-lg px-2.5 py-1">
              INTERNET CHAOS · FICTIONAL ENTERTAINMENT
            </span>
          )}
        </div>

        <div className="flex flex-col gap-4">{rendered}</div>

        {debate.summary && (
          <div className="bg-[#111] border border-[#2a2a2a] rounded-xl px-5 py-4">
            <p className="text-[11px] text-[#444] tracking-widest uppercase mb-2">Summary</p>
            <p className="text-sm text-[#888] leading-relaxed">{debate.summary}</p>
          </div>
        )}
      </div>
    </div>
  );
}