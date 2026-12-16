export const MODEL_META = {
  llama: {
    id: "llama",
    character: "Lumen",
    name: "GPT-OSS 120B",
    personality: "Measured Strategist",
    handle: "@lumen",
    initial: "L",
    bg: "#0f2010",
    color: "#4ade80",
    border: "#1f4d28",
  },
  gemma: {
    id: "gemma",
    character: "Cinder",
    name: "GPT-OSS 20B",
    personality: "Quick Challenger",
    handle: "@cinder",
    initial: "C",
    bg: "#2a1005",
    color: "#fb923c",
    border: "#5c2710",
  },
  mixtral: {
    id: "mixtral",
    character: "Vesper",
    name: "Qwen3.8 27B",
    personality: "Lateral Thinker",
    handle: "@vesper",
    initial: "V",
    bg: "#1a0f1a",
    color: "#d946ef",
    border: "#4c1d52",
  },
  deepseek: {
    id: "deepseek",
    character: "Aegis",
    name: "Allam 2 7B",
    personality: "Steadfast Empiricist",
    handle: "@aegis",
    initial: "A",
    bg: "#0f0f2e",
    color: "#818cf8",
    border: "#28286b",
  },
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
