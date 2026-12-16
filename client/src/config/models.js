export const MODEL_META = {
  llama:    { id: "llama",    name: "GPT-OSS 120B", handle: "@gptoss120b", initial: "L", bg: "#0f2010", color: "#4ade80" },
  gemma:    { id: "gemma",    name: "GPT-OSS 20B",  handle: "@gptoss20b",  initial: "G", bg: "#2a1005", color: "#fb923c" },
  mixtral:  { id: "mixtral",  name: "Qwen3.8 27B",  handle: "@qwen",       initial: "Q", bg: "#1a0f1a", color: "#d946ef" },
  deepseek: { id: "deepseek", name: "Allam 2 7B",   handle: "@allam",      initial: "A", bg: "#0f0f2e", color: "#818cf8" },
};

export const MODELS = [
  MODEL_META.llama,
  MODEL_META.deepseek,
  MODEL_META.gemma,
  MODEL_META.mixtral,
];

export const ROLE_LABELS = {
  proposition:       "Proposition",
  opposition:        "Opposition",
  "devils-advocate": "Devil's Advocate",
  skeptic:           "Skeptic",
  pragmatist:        "Pragmatist",
  visionary:         "Visionary",
  contrarian:        "Contrarian",
};
