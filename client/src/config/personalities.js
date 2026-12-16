export const PERSONALITY_LIST = [
  {
    id: "twitter-ragebaiter",
    label: "Twitter Ragebaiter",
    description: "Provocative, sarcastic, exaggerates takes to bait reactions.",
    speakExpression: "smug",
    reactExpression: "laughing",
  },
  {
    id: "baited-guy",
    label: "The Baited Guy",
    description: "Takes sarcasm literally, gets defensive, falls for bait.",
    speakExpression: "angry",
    reactExpression: "shock",
  },
  {
    id: "instagram-scholar",
    label: "Instagram Scholar",
    description: "Learned everything from reels; oversimplifies with confidence.",
    speakExpression: "smug",
    reactExpression: "confused",
  },
  {
    id: "propaganda-victim",
    label: "Propaganda Victim",
    description: "Repeats rigid talking points and filters out counter-evidence.",
    speakExpression: "angry",
    reactExpression: "eyeroll",
  },
  {
    id: "reddit-intellectual",
    label: "Reddit Intellectual",
    description: "Pedantic nitpicker who corrects minor errors condescendingly.",
    speakExpression: "smug",
    reactExpression: "eyeroll",
  },
  {
    id: "confidently-wrong",
    label: "Confidently Wrong",
    description: "Misunderstands basics and doubles down when corrected.",
    speakExpression: "smug",
    reactExpression: "confused",
  },
  {
    id: "conspiracy-theorist",
    label: "Conspiracy Theorist",
    description: "Connects unrelated dots and suspects hidden motives everywhere.",
    speakExpression: "suspicious",
    reactExpression: "shock",
  },
  {
    id: "professional-contrarian",
    label: "Professional Contrarian",
    description: "Opposes the consensus on reflex, even contradicting themselves.",
    speakExpression: "eyeroll",
    reactExpression: "suspicious",
  },
  {
    id: "whataboutism-expert",
    label: "Whataboutism Expert",
    description: "Dodges criticism by pivoting to unrelated double standards.",
    speakExpression: "frustrated",
    reactExpression: "eyeroll",
  },
  {
    id: "meme-lord",
    label: "Meme Lord",
    description: "Uses absurd comparisons, internet humor, and dry sarcasm.",
    speakExpression: "laughing",
    reactExpression: "laughing",
  },
  {
    id: "moving-goalpost",
    label: "The Moving Goalpost",
    description: "Shifts the criteria every time their argument gets cornered.",
    speakExpression: "confused",
    reactExpression: "smug",
  },
  {
    id: "sane-guy",
    label: "The Sane Guy",
    description: "Tries to stay reasonable while losing patience with the chaos.",
    speakExpression: "frustrated",
    reactExpression: "facepalm",
  },
  {
    id: "chronically-online",
    label: "The Chronically Online Guy",
    description: "Brainrot enjoyer: short attention span, memes, football banter & 67/115 lore.",
    speakExpression: "laughing",
    reactExpression: "distracted",
  },
];

export const PERSONALITY_META = Object.fromEntries(
  PERSONALITY_LIST.map((p) => [p.id, p])
);

export const DEBATE_MODES = [
  {
    id: "classic",
    label: "Classic Debate",
    description: "Structured, intellectual discussion focused on arguments and rebuttals.",
  },
  {
    id: "chaos",
    label: "Internet Chaos",
    description: "Personality-driven social media arguments. Fictional entertainment only.",
  },
];
