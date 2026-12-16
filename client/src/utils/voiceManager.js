const CHARACTER_VOICE_PROFILES = {
  llama:    { rate: 0.99, pitch: 0.95 },
  gemma:    { rate: 1.07, pitch: 1.08 },
  mixtral:  { rate: 0.97, pitch: 1.03 },
  deepseek: { rate: 0.94, pitch: 0.88 },
};

const PERSONALITY_VOICE_MODS = {
  "twitter-ragebaiter":      { rate: -0.03, pitch: -0.05 },
  "baited-guy":              { rate: 0.04,  pitch: 0.06,  roundRateStep: 0.035 },
  "instagram-scholar":       { rate: 0.07,  pitch: 0.09 },
  "propaganda-victim":       { rate: 0.02,  pitch: -0.02 },
  "reddit-intellectual":     { rate: -0.07, pitch: -0.03 },
  "confidently-wrong":       { rate: 0.03,  pitch: 0.02 },
  "conspiracy-theorist":     { rate: 0.05,  pitch: 0.03 },
  "professional-contrarian": { rate: 0.01,  pitch: 0.04 },
  "whataboutism-expert":     { rate: 0.05,  pitch: 0.03 },
  "meme-lord":               { rate: 0.06,  pitch: 0.06 },
  "moving-goalpost":         { rate: 0.04,  pitch: 0.01 },
  "sane-guy":                { rate: -0.02, pitch: -0.02, roundRateStep: -0.025, roundPitchStep: -0.02 },
  "chronically-online":      { rate: 1.07 - 1.0, pitch: 1.11 - 1.0, playfulVariance: true },
};

const clampVoiceParam = (v) => Math.max(0.78, Math.min(1.28, v));

const CHARACTER_ORDER = ["llama", "gemma", "mixtral", "deepseek"];

const NATURAL_KEYWORDS = [
  "natural",
  "neural",
  "online",
  "google",
  "aria",
  "jenny",
  "guy",
  "ryan",
  "samantha",
  "daniel",
  "serena",
  "karen",
  "moira",
  "ava",
  "allison",
];

const scoreVoice = (voice) => {
  const name = (voice.name || "").toLowerCase();
  const lang = (voice.lang || "").toLowerCase();
  let score = 0;

  if (lang.startsWith("en-us") || lang.startsWith("en-gb")) score += 30;
  else if (lang.startsWith("en")) score += 20;
  else return -1;

  for (const kw of NATURAL_KEYWORDS) {
    if (name.includes(kw)) score += 25;
  }
  if (!voice.localService) score += 10;
  if (name.includes("espeak")) score -= 25;
  return score;
};

export const extractCompleteSentences = (buffer) => {
  const sentences = [];
  let remaining = buffer;

  // Match sentence endings (. ! ?) followed by whitespace, avoiding tiny fragments
  const regex = /([\s\S]*?[.!?])(?=\s+|$)/g;
  let lastConsumed = 0;
  let match;

  while ((match = regex.exec(remaining)) !== null) {
    const candidate = match[1].trim();
    const afterIndex = match.index + match[1].length;
    const hasFollowingSpace = /\s/.test(remaining[afterIndex] || "");

    // Only emit mid-stream once whitespace follows, and avoid splitting short abbreviations like "U.S."
    if (hasFollowingSpace && candidate.length >= 14) {
      const fullChunk = remaining.slice(lastConsumed, afterIndex).trim();
      if (fullChunk) sentences.push(fullChunk);
      lastConsumed = afterIndex;
    }
  }

  remaining = remaining.slice(lastConsumed).replace(/^\s+/, "");
  return { sentences, remainder: remaining };
};

class DebateVoiceManager {
  constructor() {
    this.supported = typeof window !== "undefined" && "speechSynthesis" in window;
    this.synth = this.supported ? window.speechSynthesis : null;
    this.listeners = new Set();

    this.voices = [];
    this.voiceMap = {};
    this.queue = [];
    this.currentItem = null;
    this.currentUtterance = null;
    this.generation = 0;
    this.mouthTimer = null;

    this.state = {
      supported: this.supported,
      autoPlay: true,
      muted: false,
      volume: 0.9,
      isSpeaking: false,
      isPaused: false,
      activeModelId: null,
      activeKey: null,
      mouthOpen: false,
      queueLength: 0,
      autoplayBlocked: false,
      lastError: "",
      voiceNames: {},
    };

    if (this.supported) {
      this._loadVoices();
      this._onVoicesChanged = () => this._loadVoices();
      this.synth.addEventListener?.("voiceschanged", this._onVoicesChanged);
    }
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getState() {
    return { ...this.state };
  }

  _emit(patch = {}) {
    this.state = {
      ...this.state,
      ...patch,
      queueLength: this.queue.length,
    };
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  _loadVoices() {
    if (!this.synth) return;
    const all = this.synth.getVoices() || [];
    const ranked = all
      .map((v) => ({ voice: v, score: scoreVoice(v) }))
      .filter((item) => item.score >= 0)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.voice);

    this.voices = ranked;
    const nextMap = {};
    const voiceNames = {};

    CHARACTER_ORDER.forEach((modelId, idx) => {
      const assigned = ranked.length > 0 ? ranked[idx % ranked.length] : null;
      nextMap[modelId] = assigned;
      voiceNames[modelId] = assigned ? assigned.name : "System Default";
    });

    this.voiceMap = nextMap;
    this._emit({ voiceNames });
  }

  _clearMouthTimer() {
    if (this.mouthTimer) {
      clearInterval(this.mouthTimer);
      this.mouthTimer = null;
    }
  }

  _startMouthPulse() {
    this._clearMouthTimer();
    this.mouthTimer = setInterval(() => {
      if (!this.state.isSpeaking || this.state.isPaused) return;
      this._emit({ mouthOpen: !this.state.mouthOpen });
    }, 150);
  }

  setAutoPlay(enabled) {
    const next = Boolean(enabled);
    if (!next) {
      this.stopAll();
      this._emit({ autoPlay: false, autoplayBlocked: false });
    } else {
      this._emit({ autoPlay: true, lastError: "" });
      if (!this.currentItem && this.queue.length > 0 && !this.state.muted) {
        this._playNext();
      }
    }
  }

  toggleMute() {
    const nextMuted = !this.state.muted;
    if (nextMuted) {
      this.stopAll();
      this._emit({ muted: true });
    } else {
      this._emit({ muted: false, autoplayBlocked: false, lastError: "" });
      if (this.state.autoPlay && !this.currentItem && this.queue.length > 0) {
        this._playNext();
      }
    }
  }

  setVolume(val) {
    const clamped = Math.max(0, Math.min(1, Number(val)));
    this._emit({ volume: clamped });
  }

  pause() {
    if (!this.synth || !this.state.isSpeaking || this.state.isPaused) return;
    this.synth.pause();
    this._emit({ isPaused: true, mouthOpen: false });
  }

  resume() {
    if (!this.synth || !this.state.isPaused) return;
    this.synth.resume();
    this._emit({ isPaused: false });
  }

  skip() {
    if (!this.synth) return;
    this.generation += 1;
    this._clearMouthTimer();
    this.synth.cancel();
    this.currentItem = null;
    this.currentUtterance = null;
    this._emit({
      isSpeaking: false,
      isPaused: false,
      activeModelId: null,
      activeKey: null,
      mouthOpen: false,
    });
    if (this.queue.length > 0 && !this.state.muted) {
      this._playNext();
    }
  }

  stopAll() {
    if (!this.synth) return;
    this.generation += 1;
    this.queue = [];
    this.currentItem = null;
    this.currentUtterance = null;
    this._clearMouthTimer();
    this.synth.cancel();
    this._emit({
      isSpeaking: false,
      isPaused: false,
      activeModelId: null,
      activeKey: null,
      mouthOpen: false,
      lastError: "",
    });
  }

  enqueue({ modelId, text, key, personality = null, round = 1 }) {
    if (!this.supported || !text || !text.trim()) return;
    if (!this.state.autoPlay || this.state.muted) return;

    this.queue.push({ modelId, text: text.trim(), key: key ?? null, personality, round });
    this._emit({ lastError: "" });

    if (!this.currentItem && !this.state.autoplayBlocked) {
      this._playNext();
    }
  }

  replay({ modelId, text, key, personality = null, round = 1 }) {
    if (!this.supported || !text || !text.trim()) return;
    this.stopAll();

    // Re-split full message into sentences so long messages don't hit Chrome's 15s cutoff
    const { sentences, remainder } = extractCompleteSentences(`${text.trim()} `);
    const parts = [...sentences, ...(remainder ? [remainder] : [])];
    if (parts.length === 0) parts.push(text.trim());

    this.queue = parts.map((part) => ({ modelId, text: part, key: key ?? null, personality, round }));
    this._emit({ muted: false, autoplayBlocked: false, lastError: "" });
    this._playNext();
  }

  unlockAutoplay() {
    if (!this.supported) return;
    this._emit({ autoplayBlocked: false, lastError: "" });
    if (this.currentItem) {
      // Re-queue current item at front
      this.queue.unshift(this.currentItem);
      this.currentItem = null;
    }
    if (!this.state.muted && this.queue.length > 0) {
      this._playNext();
    }
  }

  _playNext() {
    if (!this.synth || this.state.muted) return;
    if (this.queue.length === 0) {
      this.currentItem = null;
      this.currentUtterance = null;
      this._clearMouthTimer();
      this._emit({
        isSpeaking: false,
        isPaused: false,
        activeModelId: null,
        activeKey: null,
        mouthOpen: false,
      });
      return;
    }

    if (this.voices.length === 0) {
      this._loadVoices();
    }

    const next = this.queue.shift();
    this.currentItem = next;
    const gen = ++this.generation;
    const profile = CHARACTER_VOICE_PROFILES[next.modelId] || { rate: 1.0, pitch: 1.0 };
    const mod = next.personality ? PERSONALITY_VOICE_MODS[next.personality] : null;
    const roundStep = Math.max(0, (next.round || 1) - 1);

    const playfulRateDelta = mod?.playfulVariance ? ((gen % 3) - 1) * 0.04 : 0;
    const playfulPitchDelta = mod?.playfulVariance ? (gen % 2 === 0 ? 0.06 : -0.05) : 0;

    const rate = clampVoiceParam(
      profile.rate + (mod?.rate || 0) + roundStep * (mod?.roundRateStep || 0) + playfulRateDelta
    );
    const pitch = clampVoiceParam(
      profile.pitch + (mod?.pitch || 0) + roundStep * (mod?.roundPitchStep || 0) + playfulPitchDelta
    );

    const utterance = new SpeechSynthesisUtterance(next.text);
    utterance.lang = "en-US";
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.volume = this.state.volume;
    if (this.voiceMap[next.modelId]) {
      utterance.voice = this.voiceMap[next.modelId];
    }

    let started = false;
    this.currentUtterance = utterance;

    utterance.onstart = () => {
      if (gen !== this.generation) return;
      started = true;
      this._emit({
        isSpeaking: true,
        isPaused: false,
        activeModelId: next.modelId,
        activeKey: next.key,
        autoplayBlocked: false,
        lastError: "",
      });
      this._startMouthPulse();
    };

    utterance.onboundary = () => {
      if (gen !== this.generation) return;
      this._emit({ mouthOpen: !this.state.mouthOpen });
    };

    utterance.onpause = () => {
      if (gen !== this.generation) return;
      this._emit({ isPaused: true, mouthOpen: false });
    };

    utterance.onresume = () => {
      if (gen !== this.generation) return;
      this._emit({ isPaused: false });
    };

    utterance.onend = () => {
      if (gen !== this.generation) return;
      this._clearMouthTimer();
      this.currentItem = null;
      this.currentUtterance = null;
      this._playNext();
    };

    utterance.onerror = (event) => {
      if (gen !== this.generation) return;
      this._clearMouthTimer();
      const errCode = event?.error || "unknown";

      if (!started && errCode === "not-allowed") {
        // Browser blocked speech prior to user interaction; preserve item for 1-click unlock
        this.queue.unshift(next);
        this.currentItem = null;
        this.currentUtterance = null;
        this._emit({
          isSpeaking: false,
          isPaused: false,
          activeModelId: null,
          activeKey: null,
          mouthOpen: false,
          autoplayBlocked: true,
        });
        return;
      }

      if (errCode === "canceled" || errCode === "interrupted") {
        this.currentItem = null;
        this.currentUtterance = null;
        return;
      }

      this.currentItem = null;
      this.currentUtterance = null;
      this._emit({
        isSpeaking: false,
        isPaused: false,
        activeModelId: null,
        activeKey: null,
        mouthOpen: false,
        lastError: `Voice playback error (${errCode})`,
      });
      this._playNext();
    };

    try {
      this.synth.speak(utterance);
    } catch {
      this.currentItem = null;
      this.currentUtterance = null;
      this._emit({
        isSpeaking: false,
        activeModelId: null,
        activeKey: null,
        lastError: "Unable to start speech synthesis",
      });
    }
  }
}

export const voiceManager = new DebateVoiceManager();
