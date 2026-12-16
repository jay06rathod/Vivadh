import PixelAvatar from "./PixelAvatar";
import { MODEL_META, ROLE_LABELS } from "../../config/models";
import { PERSONALITY_META } from "../../config/personalities";

export default function TranscriptPanel({
  messages,
  playingKey,
  isSpeaking,
  onReplayMessage,
  onStopVoice,
}) {
  const rows = [];
  let lastRound = 0;

  messages.forEach((msg, i) => {
    if (msg.type === "moderator") {
      rows.push(
        <div key={`mod-${i}`} className="flex gap-3">
          <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 bg-[#16161a] border border-[#2a2a32]">
            <PixelAvatar modelId="user" state="idle" size={28} />
          </div>
          <div className="flex-1 bg-[#101014] border border-[#24242c] rounded-xl px-4 py-3 min-w-0">
            <div className="flex items-center gap-2 mb-1.5">
              <span className="font-pixel text-xs text-[#bbb]">Moderator</span>
              <span className="text-[10px] text-[#666]">@you</span>
            </div>
            <p className="text-sm text-[#a1a1aa] leading-relaxed">{msg.content}</p>
          </div>
        </div>
      );
      return;
    }

    if (msg.round !== lastRound) {
      rows.push(
        <div key={`rd-${msg.round}-${i}`} className="flex items-center gap-3 py-1">
          <div className="flex-1 h-px bg-[#1f1f26]" />
          <span className="font-pixel text-[10px] text-[#666] uppercase">
            Round {msg.round}
          </span>
          <div className="flex-1 h-px bg-[#1f1f26]" />
        </div>
      );
      lastRound = msg.round;
    }

    const meta = MODEL_META[msg.modelId];
    if (!meta) return;
    const personalityInfo = msg.personality ? PERSONALITY_META[msg.personality] : null;
    const active = isSpeaking && playingKey === i;

    rows.push(
      <div key={i} className="flex gap-3">
        <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 bg-[#101014] border border-[#25252d]">
          <PixelAvatar
            modelId={msg.modelId}
            state={active ? "speaking" : "idle"}
            size={30}
          />
        </div>
        <div className="flex-1 bg-[#111116] border border-[#26262f] rounded-xl px-4 py-3 min-w-0">
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="font-pixel text-xs font-bold" style={{ color: meta.color }}>
              {meta.character}
            </span>
            <span className="text-[11px] text-[#666]">{meta.name}</span>
            {msg.role && msg.role !== "none" && (
              <span className="text-[10px] text-[#999] border border-[#2a2a32] rounded px-1.5 py-0.5">
                {ROLE_LABELS[msg.role] || msg.role}
              </span>
            )}
            {personalityInfo && (
              <span className="text-[10px] text-[#fb923c] border border-[#4a2614] bg-[#1d110a] rounded px-1.5 py-0.5">
                {personalityInfo.label}
              </span>
            )}
            <span className="text-[10px] text-[#666] ml-auto">Round {msg.round}</span>
            <button
              type="button"
              onClick={() => (active ? onStopVoice() : onReplayMessage(i, msg))}
              className={`ml-1 p-1 rounded-md transition-colors ${
                active ? "text-[#4ade80]" : "text-[#666] hover:text-[#f0ece4]"
              }`}
              title={active ? "Stop audio" : "Play this message"}
              aria-label={active ? "Stop audio" : `Play ${meta.character}'s argument`}
            >
              {active ? (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="6" y="6" width="12" height="12" rx="2" />
                </svg>
              ) : (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              )}
            </button>
          </div>
          <p className="text-sm text-[#d4d0c8] leading-relaxed">{msg.content}</p>
        </div>
      </div>
    );
  });

  if (rows.length === 0) {
    return (
      <div className="w-full max-w-4xl mx-auto rounded-2xl border border-[#1f1f26] bg-[#0d0d10] p-6 text-center text-xs text-[#666]">
        Transcript will appear here as participants speak.
      </div>
    );
  }

  return (
    <section
      aria-label="Full Debate Transcript"
      className="w-full max-w-4xl mx-auto flex flex-col gap-3"
    >
      {rows}
    </section>
  );
}
