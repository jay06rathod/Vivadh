import { useAuth } from '../context/AuthContext';
import { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import HistorySidebar from '../components/ui/HistorySidebar';
import HamBurger from '../components/ui/HamBurger';
import DebateStage from '../components/arena/DebateStage';
import DialogueBox from '../components/arena/DialogueBox';
import TranscriptPanel from '../components/arena/TranscriptPanel';
import { MODEL_META } from '../config/models';
import { PERSONALITY_META } from '../config/personalities';
import { useDebateVoice } from '../hooks/useDebateVoice';
import { extractCompleteSentences } from '../utils/voiceManager';

const REACTION_SYMBOLS = ["!", "?", "✓", "⚡"];

const hasChronicallyOnlineTrigger = (text) =>
  Boolean(text && /\b67\b|6\s*-\s*7|\b115\b|manchester\s+united|man\s+united|man\s+utd/i.test(text));

const getSpeakerExpression = (personalityId, round = 1, text = "") => {
  if (!personalityId) return null;
  if (personalityId === "baited-guy") {
    return round >= 3 ? "frustrated" : round === 2 ? "angry" : "shock";
  }
  if (personalityId === "sane-guy") {
    return round >= 3 ? "facepalm" : round === 2 ? "frustrated" : "confused";
  }
  if (personalityId === "chronically-online") {
    if (hasChronicallyOnlineTrigger(text)) return "excited";
    if (text && text.includes("?")) return "confused";
    return "laughing";
  }
  return PERSONALITY_META[personalityId]?.speakExpression || null;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

export default function Debate() {
  const location = useLocation();
  const navigate = useNavigate();
  const { id } = useParams();
  const { topic, mode = "classic", roles = {}, personalities = {}, tone, rounds } = location.state || {};
  const { authFetch, logout } = useAuth();

  const {
    voiceState,
    enqueue,
    replay,
    pause,
    resume,
    skip,
    stopAll,
    toggleMute,
    setAutoPlay,
    setVolume,
    unlockAutoplay,
  } = useDebateVoice();

  const topicRef = useRef(topic);
  const modeRef = useRef(mode);
  const rolesRef = useRef(roles);
  const personalitiesRef = useRef(personalities);
  const roundsRef = useRef(rounds ?? 5);

  const [messages, setMessages] = useState([]);
  const [debateMode, setDebateMode] = useState(mode);
  const [debatePersonalities, setDebatePersonalities] = useState(personalities);
  const [streamingModel, setStreamingModel] = useState(null);
  const [streamingContent, setStreamingContent] = useState("");
  const [streamingKey, setStreamingKey] = useState(null);
  const [currentRound, setCurrentRound] = useState(1);
  const [totalRounds, setTotalRounds] = useState(rounds || 5);
  const [phase, setPhase] = useState("running");
  const [moderatorInput, setModeratorInput] = useState("");
  const [debateId, setDebateId] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [displayTopic, setDisplayTopic] = useState(topic || "");
  const [summary, setSummary] = useState("");
  const [isScrolled, setIsScrolled] = useState(false);
  const [streamError, setStreamError] = useState("");
  const [failedAction, setFailedAction] = useState(null);
  const [showTranscript, setShowTranscript] = useState(false);
  const [focusedMessageIndex, setFocusedMessageIndex] = useState(null);
  const [reactions, setReactions] = useState({});
  const [reactExpressions, setReactExpressions] = useState({});

  const feedRef = useRef(null);
  const inputRef = useRef(null);
  const hasStarted = useRef(false);
  const activeControllerRef = useRef(null);
  const sentenceBufferRef = useRef("");
  const messagesCountRef = useRef(0);
  const reactionTimerRef = useRef(null);

  const startDebateRef = useRef(null);
  const loadExistingDebateRef = useRef(null);

  useEffect(() => {
    messagesCountRef.current = messages.length;
  }, [messages.length]);

  useEffect(() => {
    if (location.state?.topic && (!id || id === 'new')) {
      if (hasStarted.current) return;
      hasStarted.current = true;
      startDebateRef.current?.();
    } else if (id && id !== 'new') {
      hasStarted.current = false;
      stopAll();
      setMessages([]);
      setPhase("running");
      setCurrentRound(1);
      setSummary("");
      setStreamError("");
      setFailedAction(null);
      setFocusedMessageIndex(null);
      setReactions({});
      setReactExpressions({});
      loadExistingDebateRef.current?.(id);
    } else {
      navigate("/setup");
    }

    return () => {
      activeControllerRef.current?.abort();
      clearTimeout(reactionTimerRef.current);
      stopAll();
    };
  }, [id, location.state?.topic, navigate, stopAll]);

  useEffect(() => {
    if (showTranscript && feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages, streamingContent, showTranscript]);

  const getActiveRoles = () => (Object.keys(roles).length > 0 ? roles : rolesRef.current);
  const getActivePersonalities = () =>
    Object.keys(personalities).length > 0
      ? personalities
      : Object.keys(debatePersonalities).length > 0
      ? debatePersonalities
      : personalitiesRef.current;
  const getActiveMode = () => debateMode || modeRef.current || "classic";
  const getActiveRounds = () => rounds || totalRounds || roundsRef.current;

  const triggerReaction = (speakerId) => {
    const activeRoles = getActiveRoles();
    const activePersonalities = getActivePersonalities();
    const activeMode = getActiveMode();
    const candidates = Object.keys(MODEL_META).filter(
      (m) => m !== speakerId && (!Object.keys(activeRoles).length || activeRoles[m])
    );
    if (candidates.length === 0) return;

    const reactor = candidates[Math.floor(Math.random() * candidates.length)];
    const symbol = REACTION_SYMBOLS[Math.floor(Math.random() * REACTION_SYMBOLS.length)];
    const persId = activeMode === "chaos" ? activePersonalities[reactor] : null;
    const reactExp = persId ? PERSONALITY_META[persId]?.reactExpression || null : null;

    clearTimeout(reactionTimerRef.current);
    setReactions({ [reactor]: symbol });
    setReactExpressions(reactExp ? { [reactor]: reactExp } : {});
    reactionTimerRef.current = setTimeout(() => {
      setReactions({});
      setReactExpressions({});
    }, 1200);
  };

  const loadExistingDebate = async (targetDebateId) => {
    setIsLoading(true);
    try {
      const res = await authFetch(`/api/debate/${targetDebateId}`);
      if (!res) return;
      if (!res.ok) {
        navigate("/history");
        return;
      }

      const debate = await res.json();
      setDebateId(debate._id);
      setDisplayTopic(debate.topic);
      setTotalRounds(debate.rounds);
      setDebateMode(debate.mode || "classic");
      setDebatePersonalities(debate.personalities || {});

      topicRef.current = debate.topic;
      modeRef.current = debate.mode || "classic";
      rolesRef.current = debate.roles || {};
      personalitiesRef.current = debate.personalities || {};
      roundsRef.current = debate.rounds;

      const mapped = debate.messages.map((m) => {
        if (m.modelId === 'user') {
          return { type: 'moderator', content: m.content, round: m.round };
        }
        return {
          modelId: m.modelId,
          role: m.role,
          personality: m.personality || "",
          round: m.round,
          content: m.content,
        };
      });
      setMessages(mapped);

      if (debate.status === 'completed') {
        setCurrentRound(debate.rounds);
        setPhase("ended");
        if (debate.summary) setSummary(debate.summary);
      } else {
        const nonModeratorMessages = mapped.filter((m) => m.type !== 'moderator');
        const lastRound = nonModeratorMessages.length > 0
          ? Math.max(...nonModeratorMessages.map((m) => m.round))
          : 1;
        setCurrentRound(lastRound);
        setPhase("moderating");
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      console.error(err);
      navigate("/history");
    } finally {
      setIsLoading(false);
    }
  };

  const startDebate = async () => {
    setIsLoading(true);
    setStreamError("");
    setFailedAction(null);
    try {
      const res = await authFetch("/api/debate/start", {
        method: "POST",
        body: JSON.stringify({ topic, mode, roles, personalities, tone, rounds }),
      });
      if (!res) return;
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setStreamError(err.message || "Failed to start debate.");
        setPhase("moderating");
        return;
      }
      const data = await res.json();
      setDebateId(data.debateId);
      setDisplayTopic(topic);
      setDebateMode(mode);
      setDebatePersonalities(personalities);

      window.history.replaceState(
        { topic, mode, roles, personalities, tone, rounds },
        '',
        `/debate/${data.debateId}`
      );

      await runRound(data.debateId, 1);
    } catch (err) {
      if (err.name === 'AbortError') return;
      console.error(err);
      setStreamError("Failed to start debate. Check your connection.");
      setPhase("moderating");
    } finally {
      setIsLoading(false);
    }
  };

  const handleFeedScroll = () => {
    if (feedRef.current) {
      setIsScrolled(feedRef.current.scrollTop > 25);
    }
  };

  const streamRoundRequest = async (dId, payload, fallbackPhase, retryDescriptor, onRoundEnd) => {
    const activeRoles = getActiveRoles();
    const activePersonalities = getActivePersonalities();
    const activeMode = getActiveMode();
    activeControllerRef.current?.abort();
    const controller = new AbortController();
    activeControllerRef.current = controller;

    setStreamError("");
    setFailedAction(null);
    setFocusedMessageIndex(null);
    setPhase("running");

    try {
      const res = await authFetch(`/api/debate/${dId}/round`, {
        method: "POST",
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!res) return;
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setStreamError(err.message || `Round failed (${res.status}).`);
        setFailedAction(retryDescriptor);
        setPhase(fallbackPhase);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let receivedRoundEnd = false;
      const state = { modelId: null, role: "", personality: "", text: "", key: null };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop();

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const raw = line.slice(6).trim();
          if (!raw || raw === "[DONE]") continue;
          try {
            const event = JSON.parse(raw);

            if (event.type === "model_start") {
              const nextKey = messagesCountRef.current;
              state.modelId = event.modelId;
              state.role = activeRoles[event.modelId] || "";
              state.personality =
                event.personality ||
                (activeMode === "chaos" ? activePersonalities[event.modelId] || "" : "");
              state.text = "";
              state.key = nextKey;
              sentenceBufferRef.current = "";
              setReactions({});
              setReactExpressions({});
              setStreamingModel(event.modelId);
              setStreamingKey(nextKey);
              setStreamingContent("");
            }

            if (event.type === "token") {
              state.text += event.content;
              setStreamingContent(state.text);

              sentenceBufferRef.current += event.content;
              const { sentences, remainder } = extractCompleteSentences(sentenceBufferRef.current);
              sentenceBufferRef.current = remainder;
              for (const sentence of sentences) {
                enqueue({
                  modelId: state.modelId,
                  text: sentence,
                  key: state.key,
                  personality: state.personality,
                  round: payload.round,
                });
              }
            }

            if (event.type === "model_end") {
              const savedId = state.modelId;
              const savedRole = state.role;
              const savedPersonality = state.personality;
              const savedText = state.text;
              const tail = sentenceBufferRef.current.trim();
              if (savedId && tail) {
                enqueue({
                  modelId: savedId,
                  text: tail,
                  key: state.key,
                  personality: savedPersonality,
                  round: payload.round,
                });
              }
              sentenceBufferRef.current = "";

              state.modelId = null;
              state.role = "";
              state.personality = "";
              state.text = "";
              state.key = null;
              setStreamingModel(null);
              setStreamingKey(null);
              setStreamingContent("");

              if (savedId && savedText) {
                setMessages((prev) => {
                  const alreadyExists =
                    !payload.moderatorMessage &&
                    prev.some((m) => m.modelId === savedId && m.round === payload.round);
                  if (alreadyExists) return prev;
                  return [
                    ...prev,
                    {
                      modelId: savedId,
                      role: savedRole,
                      personality: savedPersonality,
                      round: payload.round,
                      content: savedText,
                    },
                  ];
                });
                triggerReaction(savedId);
                if (!prefersReducedMotion()) {
                  await sleep(360);
                }
              }
            }

            if (event.type === "round_end") {
              receivedRoundEnd = true;
              setStreamingModel(null);
              setStreamingKey(null);
              setStreamingContent("");
              await onRoundEnd();
            }

            if (event.type === "error") {
              setStreamError(event.message || "Model streaming failed.");
              setFailedAction(retryDescriptor);
              setStreamingModel(null);
              setStreamingKey(null);
              setStreamingContent("");
              setPhase(fallbackPhase);
              return;
            }
          } catch (e) {
            console.error(e);
          }
        }
      }

      if (!receivedRoundEnd) {
        setStreamingModel(null);
        setStreamingKey(null);
        setStreamingContent("");
        setStreamError("Stream ended unexpectedly. You can retry this round.");
        setFailedAction(retryDescriptor);
        setPhase(fallbackPhase);
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      console.error(err);
      setStreamingModel(null);
      setStreamingKey(null);
      setStreamingContent("");
      setStreamError("Connection lost during debate round.");
      setFailedAction(retryDescriptor);
      setPhase(fallbackPhase);
    }
  };

  const runRound = async (targetId, round) => {
    const dId = targetId || debateId;
    const activeRounds = getActiveRounds();
    await streamRoundRequest(
      dId,
      { round },
      "moderating",
      { type: "round", round },
      async () => {
        if (round < activeRounds) {
          setPhase("moderating");
        } else {
          await endDebate(dId);
        }
      }
    );
  };

  const handleModeratorSubmit = async () => {
    if (!moderatorInput.trim() || phase !== "moderating") return;
    const msg = moderatorInput.trim();
    setStreamError("");

    try {
      const res = await authFetch(`/api/debate/${debateId}/moderator`, {
        method: "POST",
        body: JSON.stringify({ content: msg, roundNumber: currentRound }),
      });
      if (!res) return;
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setStreamError(err.message || "Failed to send moderator message.");
        return;
      }
      setModeratorInput("");
      setFocusedMessageIndex(null);
      setMessages((prev) => [...prev, { type: "moderator", content: msg, round: currentRound }]);
      await runModeratorRound(debateId, currentRound, msg);
    } catch (e) {
      console.error(e);
      setStreamError("Failed to send moderator message.");
    }
  };

  const runModeratorRound = async (targetId, round, moderatorMsg) => {
    const dId = targetId || debateId;
    await streamRoundRequest(
      dId,
      { round, moderatorMessage: moderatorMsg },
      "moderating",
      { type: "moderator", round, message: moderatorMsg },
      async () => {
        setPhase("waiting");
      }
    );
  };

  const handleRetryFailed = async () => {
    if (!failedAction || !debateId) return;
    if (failedAction.type === "moderator") {
      await runModeratorRound(debateId, failedAction.round, failedAction.message);
    } else {
      await runRound(debateId, failedAction.round);
    }
  };

  const handleNextRound = async () => {
    if (phase !== "waiting" && phase !== "moderating") return;
    const next = currentRound + 1;
    const activeRounds = getActiveRounds();

    if (next > activeRounds) {
      const confirmEnd = window.confirm("This will end the debate and generate a summary. Continue?");
      if (!confirmEnd) return;
      await endDebate(debateId);
      return;
    }

    setCurrentRound(next);
    await runRound(debateId, next);
  };

  const endDebate = async (targetId) => {
    const dId = targetId || debateId;
    setStreamError("");
    try {
      const res = await authFetch(`/api/debate/${dId}/end`, {
        method: "POST",
      });
      if (!res) return;
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setStreamError(err.message || "Failed to end debate.");
        setPhase("moderating");
        return;
      }
      const data = await res.json();
      if (data.summary) setSummary(data.summary);
      setPhase("ended");
    } catch (e) {
      console.error(e);
      setStreamError("Failed to generate debate summary.");
      setPhase("moderating");
    }
  };

  startDebateRef.current = startDebate;
  loadExistingDebateRef.current = loadExistingDebate;

  const handleSelectSpeaker = (modelId) => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].modelId === modelId) {
        setFocusedMessageIndex(i);
        return;
      }
    }
  };

  const handleReplayMessage = (index, msg) => {
    if (!msg?.modelId || !msg?.content) return;
    setFocusedMessageIndex(index);
    const activeMode = getActiveMode();
    const activePersonalities = getActivePersonalities();
    const personality =
      msg.personality || (activeMode === "chaos" ? activePersonalities[msg.modelId] : "");
    replay({
      modelId: msg.modelId,
      text: msg.content,
      key: index,
      personality,
      round: msg.round || 1,
    });
  };

  // Resolve what the Arena Stage & Dialogue Box should highlight right now
  const activeRoles = getActiveRoles();
  const activePersonalities = getActivePersonalities();
  const activeMode = getActiveMode();
  const activeRounds = getActiveRounds();

  const voiceMsg =
    voiceState.isSpeaking && voiceState.activeKey !== null
      ? messages[voiceState.activeKey]
      : null;

  let dialogueSpeakerId = null;
  let dialogueRole = null;
  let dialoguePersonality = "";
  let dialogueRound = currentRound;
  let dialogueText = "";
  let dialogueIsStreaming = false;
  let dialogueIsThinking = false;
  let dialogueMsgIndex = null;

  if (voiceState.isSpeaking && voiceState.activeModelId) {
    dialogueSpeakerId = voiceState.activeModelId;
    dialogueIsStreaming = voiceState.activeKey === streamingKey && Boolean(streamingModel);
    dialogueRole = voiceMsg?.role || activeRoles[voiceState.activeModelId] || "";
    dialoguePersonality =
      voiceMsg?.personality ||
      (activeMode === "chaos" ? activePersonalities[voiceState.activeModelId] || "" : "");
    dialogueRound = voiceMsg?.round || currentRound;
    dialogueText = voiceMsg?.content || (dialogueIsStreaming ? streamingContent : "");
    dialogueMsgIndex = voiceMsg ? voiceState.activeKey : null;
  } else if (streamingModel) {
    dialogueSpeakerId = streamingModel;
    dialogueRole = activeRoles[streamingModel] || "";
    dialoguePersonality = activeMode === "chaos" ? activePersonalities[streamingModel] || "" : "";
    dialogueRound = currentRound;
    dialogueText = streamingContent;
    dialogueIsStreaming = true;
    dialogueIsThinking = !streamingContent;
  } else if (focusedMessageIndex !== null && messages[focusedMessageIndex]) {
    const focused = messages[focusedMessageIndex];
    dialogueSpeakerId = focused.type === "moderator" ? "user" : focused.modelId;
    dialogueRole = focused.role || "";
    dialoguePersonality =
      focused.personality ||
      (activeMode === "chaos" && focused.modelId ? activePersonalities[focused.modelId] || "" : "");
    dialogueRound = focused.round || currentRound;
    dialogueText = focused.content;
    dialogueMsgIndex = focused.type === "moderator" ? null : focusedMessageIndex;
  } else if (messages.length > 0) {
    const latestIdx = messages.length - 1;
    const latest = messages[latestIdx];
    dialogueSpeakerId = latest.type === "moderator" ? "user" : latest.modelId;
    dialogueRole = latest.role || "";
    dialoguePersonality =
      latest.personality ||
      (activeMode === "chaos" && latest.modelId ? activePersonalities[latest.modelId] || "" : "");
    dialogueRound = latest.round || currentRound;
    dialogueText = latest.content;
    dialogueMsgIndex = latest.type === "moderator" ? null : latestIdx;
  }

  const stageActiveSpeakerId =
    dialogueSpeakerId && dialogueSpeakerId !== "user" ? dialogueSpeakerId : null;
  const stageIsSpeaking = Boolean(
    stageActiveSpeakerId &&
      ((voiceState.isSpeaking && voiceState.activeModelId === stageActiveSpeakerId) ||
        (streamingModel === stageActiveSpeakerId && Boolean(streamingContent)))
  );
  const stageIsThinking = Boolean(
    stageActiveSpeakerId && streamingModel === stageActiveSpeakerId && !streamingContent && !stageIsSpeaking
  );

  const stageExpressions = { ...reactExpressions };
  if (activeMode === "chaos") {
    if (stageActiveSpeakerId) {
      const spPers = activePersonalities[stageActiveSpeakerId];
      const spExp = getSpeakerExpression(spPers, dialogueRound, dialogueText);
      if (spExp) stageExpressions[stageActiveSpeakerId] = spExp;
    }
    // Occasionally display pixel phone when Chronically Online Guy is listening
    for (const mId of Object.keys(MODEL_META)) {
      if (
        mId !== stageActiveSpeakerId &&
        !stageExpressions[mId] &&
        activePersonalities[mId] === "chronically-online" &&
        stageIsSpeaking &&
        (messages.length + dialogueRound) % 2 === 0
      ) {
        stageExpressions[mId] = "distracted";
      }
    }
  }
  const dialogueExpression =
    stageActiveSpeakerId && stageExpressions[stageActiveSpeakerId]
      ? stageExpressions[stageActiveSpeakerId]
      : null;

  const handleLogout = () => {
    stopAll();
    logout();
    navigate('/login');
  };

  return (
    <div className="h-screen bg-[#0a0a0c] flex flex-col font-['DM_Sans'] overflow-hidden">
      <HistorySidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Top HUD Bar */}
      <header className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-[#19191f] bg-[#0b0b0e] flex-shrink-0 gap-3">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <HamBurger
            isOpen={sidebarOpen}
            onClick={() => setSidebarOpen(!sidebarOpen)}
          />

          <button
            type="button"
            onClick={() => navigate("/setup")}
            className="font-['Syne'] text-base font-bold text-[#f0ece4] hover:text-white transition-colors flex-shrink-0"
          >
            Vivadh
          </button>
          <div className="h-4 w-px bg-[#24242b] hidden sm:block" />
          <span className="text-xs text-[#888] max-w-[160px] sm:max-w-xs truncate hidden sm:inline">
            {displayTopic}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
          {activeMode === "chaos" && (
            <span className="hidden md:inline-block font-pixel text-[9px] text-[#fb923c] bg-[#1d110a] border border-[#4a2614] rounded-lg px-2 py-1">
              CHAOS · FICTIONAL
            </span>
          )}
          <span className="font-pixel text-[10px] text-[#bbb] bg-[#141418] border border-[#24242d] rounded-lg px-2 py-1">
            {phase === "ended" ? "ENDED" : `R${currentRound}/${activeRounds}`}
          </span>

          <button
            type="button"
            onClick={() => setShowTranscript((prev) => !prev)}
            className={`font-pixel text-[10px] rounded-lg px-2.5 py-1 border transition-colors ${
              showTranscript
                ? "bg-[#f0ece4] text-[#0a0a0a] border-[#f0ece4]"
                : "bg-[#141418] text-[#bbb] border-[#24242d] hover:border-[#3c3c48]"
            }`}
          >
            LOG ({messages.length})
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="text-[11px] text-[#777] hover:text-[#f0ece4] transition-colors ml-1"
          >
            Logout
          </button>
        </div>
      </header>

      {/* Main Arena + Scrollable Area */}
      <main
        ref={feedRef}
        onScroll={handleFeedScroll}
        className={`flex-1 overflow-y-auto px-3 sm:px-5 py-4 sm:py-6 ${
          phase === "ended" && !streamError ? "pb-10" : "pb-32"
        }`}
      >
        <div className="w-full max-w-4xl mx-auto flex flex-col gap-4">
        {/* Mobile Topic Banner */}
        {displayTopic && (
          <div className="sm:hidden w-full px-1">
            <p className="text-xs text-[#888] truncate">{displayTopic}</p>
          </div>
        )}

        {activeMode === "chaos" && (
          <div className="w-full rounded-xl border border-[#4a2614] bg-[#19100a] px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] text-[#fb923c]/90">
            <span>Internet Chaos Mode · Fictional entertainment simulation, not a factual source.</span>
          </div>
        )}

        {isLoading && messages.length === 0 ? (
          <div className="text-center text-xs text-[#777] mt-10">Entering debate arena...</div>
        ) : (
          <>
            <DebateStage
              mode={activeMode}
              roles={activeRoles}
              personalities={activePersonalities}
              activeSpeakerId={stageActiveSpeakerId}
              isThinking={stageIsThinking}
              isSpeaking={stageIsSpeaking}
              mouthOpen={voiceState.mouthOpen}
              reactions={reactions}
              expressions={stageExpressions}
              phase={phase}
              onSelectSpeaker={handleSelectSpeaker}
            />

            <DialogueBox
              mode={activeMode}
              speakerId={dialogueSpeakerId}
              speakerRole={dialogueRole}
              speakerPersonality={dialoguePersonality}
              speakerExpression={dialogueExpression}
              speakerRound={dialogueRound}
              subtitleText={dialogueText}
              isStreaming={dialogueIsStreaming}
              isThinking={dialogueIsThinking}
              phase={phase}
              voiceState={voiceState}
              onToggleAutoPlay={setAutoPlay}
              onToggleMute={toggleMute}
              onPauseResume={voiceState.isPaused ? resume : pause}
              onSkip={skip}
              onReplayCurrent={() =>
                dialogueMsgIndex !== null &&
                messages[dialogueMsgIndex] &&
                handleReplayMessage(dialogueMsgIndex, messages[dialogueMsgIndex])
              }
              onVolumeChange={setVolume}
              onUnlockAutoplay={unlockAutoplay}
              canReplay={dialogueMsgIndex !== null}
            />
          </>
        )}

        {/* Summary Card on Debate Completion */}
        {phase === "ended" && (
          <section className="w-full max-w-4xl mx-auto rounded-2xl border border-[#272730] bg-[#111116] p-5 pixel-frame flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <span className="font-pixel text-[11px] text-[#4ade80] uppercase">
                Debate Concluded · Summary
              </span>
              <button
                type="button"
                onClick={() => navigate("/history")}
                className="text-xs text-[#bbb] border border-[#2a2a32] rounded-lg px-3 py-1.5 hover:border-[#444] hover:text-white transition-colors"
              >
                View history
              </button>
            </div>
            <p className="text-sm text-[#d4d0c8] leading-relaxed">
              {summary || "Summary generated."}
            </p>
          </section>
        )}

        {/* Accessible Full Transcript */}
        {showTranscript && (
          <div className="mt-1 flex flex-col gap-3">
            <div className="w-full max-w-4xl mx-auto flex items-center justify-between px-1">
              <span className="font-pixel text-[10px] text-[#777] uppercase">
                Full Transcript
              </span>
              <button
                type="button"
                onClick={() => setShowTranscript(false)}
                className="text-xs text-[#777] hover:text-[#ccc]"
              >
                Hide
              </button>
            </div>
            <TranscriptPanel
              messages={messages}
              playingKey={voiceState.activeKey}
              isSpeaking={voiceState.isSpeaking}
              onReplayMessage={handleReplayMessage}
              onStopVoice={stopAll}
            />
          </div>
        )}

        {(phase === "ended" || showTranscript) && isScrolled && (
          <button
            type="button"
            onClick={() => feedRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
            className="fixed bottom-28 right-5 z-40 px-3 py-2 rounded-xl bg-[#141418] hover:bg-[#f0ece4] text-[#bbb] hover:text-[#0a0a0a] border border-[#2a2a32] font-pixel text-[10px] shadow-lg transition-colors"
          >
            ↑ TOP
          </button>
        )}
        </div>
      </main>

      {/* Fixed Bottom Moderator Command Bar */}
      {(phase !== "ended" || Boolean(streamError)) && (
      <footer className="fixed bottom-0 left-0 right-0 bg-[#0a0a0c]/95 backdrop-blur-sm border-t border-[#19191f] px-4 py-3 z-30">
        <div className="max-w-4xl mx-auto flex flex-col gap-2">
          {streamError && (
            <div className="flex items-center justify-between gap-3 text-xs text-red-300 bg-red-500/10 border border-red-500/25 rounded-xl px-3 py-2">
              <span className="truncate">{streamError}</span>
              <div className="flex items-center gap-2 flex-shrink-0">
                {failedAction && (
                  <button
                    type="button"
                    onClick={handleRetryFailed}
                    className="font-pixel text-[10px] px-2.5 py-1 rounded-lg bg-[#f0ece4] text-[#0a0a0a] hover:bg-white"
                  >
                    RETRY
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setStreamError("");
                    setFailedAction(null);
                  }}
                  className="text-red-300 hover:text-white transition-colors"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {(phase === "moderating" || phase === "waiting") && (
            <div className="flex gap-2.5 items-end">
              <div className="flex-1 bg-[#111116] border border-[#26262f] rounded-xl px-4 py-2.5 flex items-end gap-2 focus-within:border-[#444] transition-colors">
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={moderatorInput}
                  onChange={(e) => {
                    setModeratorInput(e.target.value);
                    e.target.style.height = "auto";
                    e.target.style.height = Math.min(e.target.scrollHeight, 100) + "px";
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleModeratorSubmit();
                    }
                  }}
                  placeholder={
                    phase === "waiting"
                      ? "Participants responded — click Next Round to continue..."
                      : "Interject as Moderator, participants will respond..."
                  }
                  disabled={phase !== "moderating"}
                  className="flex-1 bg-transparent text-sm text-[#f0ece4] placeholder-[#555] outline-none resize-none leading-relaxed disabled:cursor-not-allowed"
                  style={{ maxHeight: "100px", overflow: "hidden" }}
                />
              </div>
              {phase === "moderating" && (
                <button
                  type="button"
                  onClick={handleModeratorSubmit}
                  disabled={!moderatorInput.trim()}
                  className="px-4 py-2.5 bg-[#15151a] border border-[#2b2b34] text-[#bbb] rounded-xl text-sm font-medium transition-all disabled:opacity-30 disabled:cursor-not-allowed hover:border-[#444] hover:text-[#f0ece4] active:scale-95"
                >
                  Send
                </button>
              )}
              <button
                type="button"
                onClick={handleNextRound}
                className="px-4 py-2.5 bg-[#f0ece4] text-[#0a0a0a] rounded-xl text-sm font-medium transition-all hover:bg-white active:scale-95 flex-shrink-0"
              >
                Next Round →
              </button>
            </div>
          )}

          {phase === "running" && (
            <p className="text-center font-pixel text-[10px] text-[#666] py-1">
              {streamingModel && MODEL_META[streamingModel]
                ? `${MODEL_META[streamingModel].character.toUpperCase()} IS SPEAKING...`
                : "PARTICIPANTS ARE DEBATING..."}
            </p>
          )}
          {phase === "moderating" && (
            <p className="text-center text-[11px] text-[#666]">
              {currentRound === activeRounds
                ? "Final round complete — click Next Round to conclude"
                : `Round ${currentRound} complete — interject or advance to Round ${currentRound + 1}`}
            </p>
          )}
          {phase === "waiting" && (
            <p className="text-center text-[11px] text-[#666]">
              Participants responded to moderator — click Next Round when ready
            </p>
          )}
        </div>
      </footer>
      )}

      <style>{`
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
