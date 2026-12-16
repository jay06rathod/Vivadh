import PixelAvatar from "./PixelAvatar";
import { MODEL_META, ROLE_LABELS } from "../../config/models";
import { PERSONALITY_META } from "../../config/personalities";

export default function DialogueBox({
  mode = "classic",
  speakerId,
  speakerRole,
  speakerPersonality,
  speakerExpression,
  speakerRound,
  subtitleText,
  isStreaming,
  isThinking,
  phase,
  voiceState,
  onToggleAutoPlay,
  onToggleMute,
  onPauseResume,
  onSkip,
  onReplayCurrent,
  onVolumeChange,
  onUnlockAutoplay,
  canReplay,
}) {
  const isModerator = speakerId === "user";
  const personalityInfo = mode === "chaos" && speakerPersonality ? PERSONALITY_META[speakerPersonality] : null;
  const meta = isModerator
    ? { character: "Moderator", name: "You", color: "#f0ece4", bg: "#1c1c20", border: "#333" }
    : MODEL_META[speakerId] || null;

  return (
    <section
      aria-label="Live Dialogue Box"
      className="w-full max-w-4xl mx-auto rounded-2xl border border-[#27272e] bg-[#101014] p-4 sm:p-5 pixel-frame flex flex-col gap-3"
    >
      {/* Header row: Speaker + Voice Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1c1c22] pb-3">
        <div className="flex items-center gap-3 min-w-0">
          {speakerId && (
            <div className="w-9 h-9 rounded-lg border border-[#27272e] bg-[#0a0a0d] flex items-center justify-center flex-shrink-0">
              <PixelAvatar
                modelId={speakerId}
                state={voiceState.isSpeaking || isStreaming ? "speaking" : "idle"}
                expression={speakerExpression || null}
                mouthOpen={voiceState.mouthOpen}
                size={30}
              />
            </div>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="font-pixel text-xs sm:text-sm font-bold truncate"
                style={{ color: meta ? meta.color : "#888" }}
              >
                {meta ? meta.character : "Debate Arena"}
              </span>
              {speakerRole && speakerRole !== "none" && !isModerator && (
                <span className="text-[10px] text-[#aaa] border border-[#2a2a32] bg-[#16161b] rounded px-1.5 py-0.5">
                  {ROLE_LABELS[speakerRole] || speakerRole}
                </span>
              )}
              {personalityInfo && !isModerator && (
                <span className="text-[10px] text-[#fb923c] border border-[#4a2614] bg-[#1d110a] rounded px-1.5 py-0.5">
                  {personalityInfo.label}
                </span>
              )}
              {speakerRound ? (
                <span className="font-pixel text-[9px] text-[#777]">
                  ROUND {speakerRound}
                </span>
              ) : null}
            </div>
            {meta && !isModerator && (
              <p className="text-[11px] text-[#666] truncate">
                {meta.personality} · {meta.name}
              </p>
            )}
          </div>
        </div>

        {/* Voice Controls */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {voiceState.supported ? (
            <>
              <button
                type="button"
                onClick={() => onToggleAutoPlay(!voiceState.autoPlay)}
                className={`font-pixel text-[9px] px-2 py-1.5 rounded-lg border transition-colors ${
                  voiceState.autoPlay
                    ? "bg-[#162419] border-[#295232] text-[#86efac]"
                    : "bg-[#141418] border-[#26262e] text-[#777] hover:text-[#ccc]"
                }`}
                title="Toggle automatic voice playback for AI responses"
              >
                AUTO {voiceState.autoPlay ? "ON" : "OFF"}
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                className={`font-pixel text-[9px] px-2 py-1.5 rounded-lg border transition-colors ${
                  voiceState.muted
                    ? "bg-[#2a1515] border-[#522424] text-red-300"
                    : "bg-[#141418] border-[#26262e] text-[#bbb] hover:border-[#3e3e4a]"
                }`}
                title={voiceState.muted ? "Unmute voice" : "Mute voice"}
              >
                {voiceState.muted ? "MUTED" : "VOICE"}
              </button>

              {voiceState.isSpeaking && (
                <>
                  <button
                    type="button"
                    onClick={onPauseResume}
                    className="font-pixel text-[9px] px-2 py-1.5 rounded-lg border bg-[#141418] border-[#26262e] text-[#f0ece4] hover:border-[#444]"
                  >
                    {voiceState.isPaused ? "RESUME" : "PAUSE"}
                  </button>
                  <button
                    type="button"
                    onClick={onSkip}
                    className="font-pixel text-[9px] px-2 py-1.5 rounded-lg border bg-[#141418] border-[#26262e] text-[#bbb] hover:border-[#444]"
                  >
                    SKIP
                  </button>
                </>
              )}

              {canReplay && !voiceState.isSpeaking && (
                <button
                  type="button"
                  onClick={onReplayCurrent}
                  className="font-pixel text-[9px] px-2 py-1.5 rounded-lg border bg-[#141418] border-[#26262e] text-[#bbb] hover:border-[#444] hover:text-[#f0ece4]"
                >
                  REPLAY
                </button>
              )}

              <label className="hidden sm:flex items-center gap-1.5 pl-1 text-[10px] text-[#666]">
                <span className="sr-only">Voice volume</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={voiceState.volume}
                  onChange={(e) => onVolumeChange(e.target.value)}
                  className="w-16 accent-[#f0ece4] cursor-pointer"
                  aria-label="Voice volume"
                />
              </label>
            </>
          ) : (
            <span className="text-[10px] text-[#666]">
              Voice playback unsupported in this browser
            </span>
          )}
        </div>
      </div>

      {/* Autoplay Blocked Prompt */}
      {voiceState.autoplayBlocked && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          <span>Browser paused automatic audio before interaction.</span>
          <button
            type="button"
            onClick={onUnlockAutoplay}
            className="font-pixel text-[10px] px-2.5 py-1 rounded-lg bg-amber-400 text-[#0a0a0a] font-bold hover:bg-amber-300"
          >
            ENABLE VOICE
          </button>
        </div>
      )}

      {voiceState.lastError && (
        <p className="text-[11px] text-amber-300/80">{voiceState.lastError}</p>
      )}

      {/* Subtitle Dialogue Body */}
      <div className="min-h-[68px] flex items-center" aria-live="polite">
        {isThinking && !subtitleText ? (
          <p className="text-sm text-[#777] italic">
            {meta?.character || "Participant"} is gathering a rebuttal...
          </p>
        ) : subtitleText ? (
          <p className="text-sm sm:text-base text-[#f0ece4] leading-relaxed">
            {subtitleText}
            {isStreaming && (
              <span className="inline-block w-2 h-4 bg-[#f0ece4] ml-1 animate-pulse align-middle" />
            )}
          </p>
        ) : (
          <p className="text-sm text-[#666]">
            {phase === "ended"
              ? "Debate concluded. Review the summary or open the full transcript."
              : "Setting up the debate arena..."}
          </p>
        )}
      </div>
    </section>
  );
}
