import PixelAvatar from "./PixelAvatar";
import { MODEL_META, ROLE_LABELS } from "../../config/models";
import { PERSONALITY_META } from "../../config/personalities";

const PARTICIPANT_IDS = ["llama", "gemma", "mixtral", "deepseek"];

export default function DebateStage({
  mode = "classic",
  roles = {},
  personalities = {},
  activeSpeakerId,
  isThinking,
  isSpeaking,
  mouthOpen,
  reactions = {},
  expressions = {},
  phase,
  onSelectSpeaker,
}) {
  const assignedIds = PARTICIPANT_IDS.filter((id) => roles[id] && roles[id] !== "");
  const activeSet = new Set(assignedIds.length > 0 ? assignedIds : PARTICIPANT_IDS);

  return (
    <section
      aria-label="Debate Arena Stage"
      className="w-full max-w-4xl mx-auto flex-shrink-0 rounded-2xl border border-[#1f1f24] bg-[#0d0d10] p-3 sm:p-4 pixel-frame relative overflow-hidden"
    >
      {/* Subtle pixel stage floor line */}
      <div
        className="absolute inset-x-0 bottom-0 h-10 pointer-events-none border-t border-[#18181d] bg-[#0a0a0c]"
        aria-hidden="true"
      />

      <div className="relative grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {PARTICIPANT_IDS.map((id) => {
          const meta = MODEL_META[id];
          const isParticipant = activeSet.has(id);
          const role = roles[id];
          const personalityId = mode === "chaos" ? personalities[id] : "";
          const personalityInfo = personalityId ? PERSONALITY_META[personalityId] : null;
          const isCurrentSpeaker = activeSpeakerId === id;

          let avatarState = "idle";
          if (!isParticipant) {
            avatarState = "waiting";
          } else if (isCurrentSpeaker && isThinking) {
            avatarState = "thinking";
          } else if (isCurrentSpeaker && isSpeaking) {
            avatarState = "speaking";
          } else if (reactions[id]) {
            avatarState = "reacting";
          } else if (activeSpeakerId && activeSpeakerId !== id) {
            avatarState = "listening";
          }

          const statusText = !isParticipant
            ? "STANDBY"
            : avatarState === "speaking"
            ? "SPEAKING"
            : avatarState === "thinking"
            ? "THINKING"
            : avatarState === "listening"
            ? "LISTENING"
            : phase === "ended"
            ? "DONE"
            : "READY";

          return (
            <button
              key={id}
              type="button"
              onClick={() => isParticipant && onSelectSpeaker?.(id)}
              disabled={!isParticipant}
              className={`group relative flex flex-col items-center rounded-xl px-2.5 py-3 transition-all duration-200 border text-center ${
                !isParticipant
                  ? "opacity-30 bg-[#0a0a0c] border-[#17171b] cursor-default"
                  : isCurrentSpeaker
                  ? "bg-[#141418] -translate-y-0.5 cursor-pointer"
                  : "bg-[#101014] border-[#1f1f26] hover:border-[#2f2f39] cursor-pointer"
              }`}
              style={
                isCurrentSpeaker && isParticipant
                  ? { borderColor: meta.color }
                  : undefined
              }
            >
              {/* Status Tag */}
              <div className="w-full flex items-center justify-between gap-1 mb-2">
                <span
                  className="font-pixel text-[9px] px-1.5 py-0.5 rounded border leading-none"
                  style={
                    isCurrentSpeaker
                      ? { background: meta.bg, color: meta.color, borderColor: meta.border }
                      : { background: "#0b0b0e", color: "#666", borderColor: "#222228" }
                  }
                >
                  {statusText}
                </span>
                {role && role !== "none" && (
                  <span className="text-[10px] text-[#888] truncate max-w-[90px]">
                    {ROLE_LABELS[role] || role}
                  </span>
                )}
              </div>

              {/* Pixel Sprite */}
              <div className="my-1">
                <PixelAvatar
                  modelId={id}
                  state={avatarState}
                  expression={expressions[id] || null}
                  mouthOpen={isCurrentSpeaker ? mouthOpen : false}
                  reaction={reactions[id] || null}
                  size={60}
                />
              </div>

              {/* Character Name + Model + Personality */}
              <div className="mt-1.5 w-full">
                <p
                  className="font-pixel text-xs font-bold truncate"
                  style={{ color: isCurrentSpeaker ? meta.color : "#f0ece4" }}
                >
                  {meta.character}
                </p>
                {personalityInfo ? (
                  <p className="text-[10px] text-[#fb923c] truncate" title={personalityInfo.description}>
                    {personalityInfo.label}
                  </p>
                ) : (
                  <p className="text-[10px] text-[#666] truncate">
                    {meta.name}
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
