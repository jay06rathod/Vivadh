const Debate = require('../models/Debate');
const OpenAI = require('openai');
const { PERSONALITIES, VALID_PERSONALITY_IDS } = require('../config/personalities');

const groq = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: 'https://api.groq.com/openai/v1'
});

const groqModels = {
  llama:    'openai/gpt-oss-120b',
  gemma:    'openai/gpt-oss-20b',
  mixtral:  'qwen/qwen3.8-27b',
  deepseek: 'allam-2-7b',
};

const groqMaxTokens = {
  llama:    450,
  gemma:    450,
  mixtral:  220,
  deepseek: 220,
};

const modelLabels = {
  llama:    'Lumen',
  gemma:    'Cinder',
  mixtral:  'Vesper',
  deepseek: 'Aegis',
};

const modelPersonalities = {
  llama:    'You have a calm, structured, strategic temperament.',
  gemma:    'You are quick-witted, sharp, and eager to challenge weak assumptions.',
  mixtral:  'You think laterally and love reframing what everyone else takes for granted.',
  deepseek: 'You are grounded, empirical, and skeptical of hype without real-world proof.',
};

const buildSystemPrompt = (modelId, role, topic, tone, options = {}) => {
  const { mode = 'classic', personality = '', roundNumber = 1 } = options;
  const displayName = modelLabels[modelId] || modelId;
  const personalityInfo = personality ? PERSONALITIES[personality] : null;
  const rolePrompts = {
    'proposition':      'You argue strongly in favor of the statement.',
    'opposition':       'You argue strongly against the statement.',
    'devils-advocate':  'You challenge whoever seems to be winning the argument.',
    'skeptic':          'You question everything and demand evidence.',
    'pragmatist':       'You focus on real world feasibility and practicality.',
    'visionary':        'You think big picture and future focused.',
    'contrarian':       'You disagree on principle and challenge assumptions.'
  };

  const tonePrompts = {
    'formal':     'Speak in a formal, poised, well-structured spoken style.',
    'aggressive': 'Speak sharply and combatively. Cut straight to the flaw with zero politeness padding.',
    'socratic':   'Speak in a Socratic style. Ask pointed questions that expose cracks in the other side.',
    'satirical':  'Speak with dry wit, irony, and sharp humor.'
  };

  const roleInstruction = role ? (rolePrompts[role] || '') : '';
  const toneInstruction = tone ? (tonePrompts[tone] || '') : '';

  if (mode === 'chaos' && personalityInfo) {
    const escalationHint =
      roundNumber >= 3
        ? 'The debate has escalated across multiple rounds—lean harder into your persona’s emotional reaction to earlier turns without repeating your exact opening words.'
        : 'Keep the banter reactive and lively.';

    return `You are ${displayName}, a participant in a fictional entertainment simulation called Internet Chaos debating: "${topic}".
    POSITION (what you argue): ${roleInstruction || 'Argue your perspective on the topic.'}
    PERSONALITY (how you argue & react): ${personalityInfo.prompt}
    TONE: ${toneInstruction}
    ${escalationHint}
    STYLE: Sound like a real person arguing in an online thread or group call—2 to 3 short, punchy spoken sentences max. Use natural contractions, occasional callbacks to what a specific speaker just said (Lumen, Cinder, Vesper, Aegis, or Moderator), and subtle conversational friction ("Wait, hold on—", "Nobody said that..."). Do NOT force memes or slang into every single sentence.
    BOUNDARIES: Never generate identity-based hate, slurs, targeted harassment, or threats. Never fabricate fake real-world statistics, fake studies, or fake news citations as verified facts.
    FORMAT: Plain spoken English only—no markdown, no bullet points, no asterisks, no hashtags, no headers. Never start with your own name, label, brackets, or round number.`;
  }

  return `You are ${displayName}, a live debater in a spoken arena debating: "${topic}".
    Your assigned role takes top priority: ${roleInstruction}
    ${toneInstruction}
    ${personalityInfo ? '' : modelPersonalities[modelId] || ''}
    Speak aloud as if talking face-to-face in a live debate room — 2 to 3 punchy spoken sentences max.
    Use natural spoken rhythm and contractions. Vary your openings; avoid robotic templates like "I agree/disagree with the previous speaker" or "In conclusion".
    Directly address other debaters by name (Lumen, Cinder, Vesper, Aegis, or Moderator) when you rebut, question, or build on what they just said.
    Plain spoken English only — no markdown, no bullet points, no asterisks, no bold, no headings.
    CRITICAL: Never start your turn with your own name, a label, brackets, or a round number (no "Lumen:", no "[Lumen]:", no "Round 1:"). Jump straight into your spoken point.`;
  };


const stripMarkdown = (text) => {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')          // **bold** → bold
    .replace(/\*(.*?)\*/g, '$1')              // *italic* → italic
    .replace(/^#{1,6}\s+/gm, '')              // ### headings
    .replace(/^[\-\*]\s+/gm, ' ')            // bullet points → space not empty
    .replace(/^\d+\.\s+/gm, ' ')             // numbered lists → space not empty
    .replace(/`{1,3}[^`]*`{1,3}/g, '')       // `code` blocks
    .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1') // [links](url)
    .replace(/^>\s+/gm, '')                   // > blockquotes
    .replace(/---+/g, '')                     // horizontal rules
    .replace(/\n{3,}/g, '\n\n')              // collapse excessive newlines
};

const THINK_OPEN = '<think>';
const THINK_CLOSE = '</think>';

// Returns how many trailing chars of `str` match a prefix of `tag` (handles split chunks).
const trailingTagPrefixLength = (str, tag) => {
  const maxCheck = Math.min(str.length, tag.length - 1);
  for (let len = maxCheck; len > 0; len--) {
    if (str.endsWith(tag.slice(0, len))) return len;
  }
  return 0;
};

const stripLeadingSpeakerLabel = (text, modelId) => {
  const name = modelLabels[modelId] || modelId;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text
    .replace(new RegExp(`^\\[?${escaped}\\]?(?:\\s*\\[[^\\]]*\\]|\\s*\\([^)]*\\))?\\s*:\\s*`, 'i'), '')
    .trim();
};

const callGroqModel = async (modelName, messages, systemPrompt, res) => {
  const stream = await groq.chat.completions.create({
    model: groqModels[modelName],
    messages: [{ role: 'system', content: systemPrompt }, ...messages],
    max_tokens: groqMaxTokens[modelName] || 250,
    stream: true
  });

  let fullResponse = '';
  let insideThink = false;
  let pending = '';

  const emitToken = (content) => {
    if (content) {
      res.write(`data: ${JSON.stringify({ type: 'token', content })}\n\n`);
    }
  };

  for await (const chunk of stream) {
    const text = chunk.choices[0]?.delta?.content || '';
    if (!text) continue;

    fullResponse += text;
    pending += text;

    while (pending.length > 0) {
      if (insideThink) {
        const closeIdx = pending.indexOf(THINK_CLOSE);
        if (closeIdx !== -1) {
          pending = pending.slice(closeIdx + THINK_CLOSE.length);
          insideThink = false;
        } else {
          const keep = Math.max(0, pending.length - (THINK_CLOSE.length - 1));
          pending = pending.slice(keep);
          break;
        }
      } else {
        const openIdx = pending.indexOf(THINK_OPEN);
        if (openIdx !== -1) {
          emitToken(pending.slice(0, openIdx));
          pending = pending.slice(openIdx + THINK_OPEN.length);
          insideThink = true;
        } else {
          const holdBack = trailingTagPrefixLength(pending, THINK_OPEN);
          const safeText = holdBack > 0 ? pending.slice(0, -holdBack) : pending;
          emitToken(safeText);
          pending = holdBack > 0 ? pending.slice(-holdBack) : '';
          break;
        }
      }
    }
  }

  if (!insideThink && pending) {
    emitToken(pending);
  }

  // Strip any residual <think> blocks, accidental speaker prefixes, and markdown on the persisted message
  const withoutThink = fullResponse.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  const withoutPrefix = stripLeadingSpeakerLabel(withoutThink, modelName);
  return stripMarkdown(withoutPrefix);
};



const findOwnedDebate = async (debateId, userId, res) => {
  if (!debateId || !debateId.match(/^[0-9a-fA-F]{24}$/)) {
    res.status(404).json({ message: 'Debate not found' });
    return null;
  }
  const debate = await Debate.findById(debateId);
  if (!debate) {
    res.status(404).json({ message: 'Debate not found' });
    return null;
  }
  if (debate.user.toString() !== userId.toString()) {
    res.status(403).json({ message: 'Not authorized' });
    return null;
  }
  return debate;
};

const getChronicallyOnlineTriggers = (text) => {
  if (!text) return '';
  const triggers = [];
  if (/\b67\b|6\s*-\s*7/.test(text)) {
    triggers.push('Someone just mentioned 67 — get disproportionately excited and drop a 6-7 joke!');
  }
  if (/\b115\b/.test(text)) {
    triggers.push("Someone just mentioned 115 — immediately reference Manchester City's 115 charges!");
  }
  if (/manchester\s+united|man\s+united|man\s+utd/i.test(text)) {
    triggers.push('Someone mentioned Manchester United — squeeze in a joke about their struggles regardless of the topic!');
  }
  return triggers.length > 0 ? ` SPECIAL TRIGGERS: ${triggers.join(' ')}` : '';
};

const formatTranscriptEntry = (m, mode = 'classic') => {
  if (m.modelId === 'user') return `[Moderator]: ${m.content}`;
  const speaker = modelLabels[m.modelId] || m.modelId;
  const roleTag = m.role && m.role !== 'none' ? m.role : '';
  const persLabel =
    mode === 'chaos' && m.personality && PERSONALITIES[m.personality]
      ? PERSONALITIES[m.personality].label
      : '';
  const metaParts = [roleTag, persLabel].filter(Boolean).join(', ');
  return `[${speaker}${metaParts ? ` (${metaParts})` : ''}]: ${m.content}`;
};

const runRound = async (req, res) => {
  const debateId = req.params.id;
  const { round: rawRound, moderatorMessage } = req.body;
  const roundNumber = Number(rawRound);

  if (!Number.isInteger(roundNumber) || roundNumber < 1) {
    return res.status(400).json({ message: 'Invalid round number' });
  }

  try {
    const debate = await findOwnedDebate(debateId, req.user._id, res);
    if (!debate) return;
    if (debate.status === 'completed') {
      return res.status(400).json({ message: 'Debate has already ended' });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    let clientDisconnected = false;
    res.on('close', () => {
      if (!res.writableEnded) clientDisconnected = true;
    });

    const allModelIds = Object.keys(groqModels);
    const assignedModels = allModelIds.filter(
      (id) => debate.roles?.[id] && debate.roles[id] !== ''
    );
    const participants = assignedModels.length > 0 ? assignedModels : allModelIds;

    // Avoid duplicate model turns when retrying a partially failed round
    const roundMessages = debate.messages.filter((m) => m.round === roundNumber);
    let completedSlice = roundMessages;
    if (moderatorMessage) {
      let lastModIdx = -1;
      for (let i = roundMessages.length - 1; i >= 0; i--) {
        if (roundMessages[i].modelId === 'user') {
          lastModIdx = i;
          break;
        }
      }
      completedSlice = lastModIdx >= 0 ? roundMessages.slice(lastModIdx + 1) : [];
    }
    const alreadySpoke = new Set(
      completedSlice.filter((m) => m.modelId !== 'user').map((m) => m.modelId)
    );
    const models = participants.filter((id) => !alreadySpoke.has(id));

    const currentRoundMessages = [];

    for (const modelName of models) {
      if (clientDisconnected || res.writableEnded) break;
      const role = debate.roles?.[modelName];
      const mode = debate.mode || 'classic';
      const personality = mode === 'chaos' ? (debate.personalities?.[modelName] || '') : '';
      const systemPrompt = buildSystemPrompt(modelName, role, debate.topic, debate.tone, {
        mode,
        personality,
        roundNumber,
      });

      const historyEntries = [
        ...debate.messages.map((m) => formatTranscriptEntry(m, mode)),
        ...currentRoundMessages.map((m) => formatTranscriptEntry(m, mode)),
      ].slice(-12);

      const recentContextText = [
        debate.topic,
        ...historyEntries,
        moderatorMessage || '',
      ].join('\n');
      const triggerHint =
        personality === 'chronically-online'
          ? getChronicallyOnlineTriggers(recentContextText)
          : '';

      const roundPrompt = moderatorMessage
        ? `It is still round ${roundNumber}. Respond out loud to the moderator's intervention ("${moderatorMessage}") and push back on or sharpen the points made above.${triggerHint}`
        : roundNumber === 1 && historyEntries.length === 0
          ? `Round ${roundNumber} opening turn. State your core argument aloud cleanly and boldly.${triggerHint}`
          : mode === 'chaos'
            ? `Round ${roundNumber}. React naturally to what the others just said—call out specific speakers by name, catch tone/bait/contradictions, and keep your argument moving.${triggerHint}`
            : `Round ${roundNumber}. Listen to what the others just said above and reply out loud — name the speaker you are challenging or building on, and drive the debate forward.`;

      const userContent = historyEntries.length > 0
        ? `Debate transcript so far:\n${historyEntries.join('\n')}\n\n${roundPrompt}`
        : roundPrompt;

      const messages = [{ role: 'user', content: userContent }];

      res.write(`data: ${JSON.stringify({ type: 'model_start', modelId: modelName, personality })}\n\n`);

      const response = await callGroqModel(modelName, messages, systemPrompt, res);

      const savedMsg = {
        modelId: modelName,
        role: role || 'none',
        ...(personality ? { personality } : {}),
        content: response,
        round: roundNumber
      };
      currentRoundMessages.push(savedMsg);
      debate.messages.push(savedMsg);
      await debate.save();

      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify({ type: 'model_end', modelId: modelName })}\n\n`);
      }
    }

    if (!clientDisconnected && !res.writableEnded) {
      res.write(`data: ${JSON.stringify({ type: 'round_end', roundNumber })}\n\n`);
      res.end();
    }

  } catch (err) {
    console.error('runRound error:', err.message);
    if (!res.headersSent) {
      return res.status(500).json({ message: 'Failed to run debate round' });
    }
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify({ type: 'error', message: err.message })}\n\n`);
      res.end();
    }
  }
};

const VALID_TONES = ['formal', 'aggressive', 'socratic', 'satirical'];
const VALID_MODES = ['classic', 'chaos'];

const startDebate = async (req, res) => {
  try {
    const { topic, rounds, roles, tone, mode, personalities } = req.body;
    if (typeof topic !== 'string' || topic.trim().length < 2) {
      return res.status(400).json({ message: 'Topic must be at least 2 characters' });
    }

    const parsedRounds = rounds === undefined || rounds === null ? 3 : Number(rounds);
    if (!Number.isInteger(parsedRounds) || parsedRounds < 1 || parsedRounds > 10) {
      return res.status(400).json({ message: 'Rounds must be an integer between 1 and 10' });
    }

    if (tone && !VALID_TONES.includes(tone)) {
      return res.status(400).json({ message: 'Invalid debate tone' });
    }

    const finalMode = mode || 'classic';
    if (!VALID_MODES.includes(finalMode)) {
      return res.status(400).json({ message: 'Invalid debate mode' });
    }

    const sanitizedPersonalities = {};
    if (finalMode === 'chaos' && personalities !== undefined && personalities !== null) {
      if (typeof personalities !== 'object' || Array.isArray(personalities)) {
        return res.status(400).json({ message: 'Invalid personalities format' });
      }
      for (const modelKey of Object.keys(groqModels)) {
        const val = personalities[modelKey];
        if (val !== undefined && val !== null && val !== '') {
          if (typeof val !== 'string' || !VALID_PERSONALITY_IDS.includes(val)) {
            return res.status(400).json({ message: `Invalid personality for ${modelKey}` });
          }
          sanitizedPersonalities[modelKey] = val;
        }
      }
    }

    const debate = await Debate.create({
      user: req.user._id,
      topic: topic.trim(),
      rounds: parsedRounds,
      tone: tone || undefined,
      mode: finalMode,
      roles: roles || {},
      personalities: finalMode === 'chaos' ? sanitizedPersonalities : {},
    });

    res.status(201).json({ debateId: debate._id });
  } catch(err) {
    console.error('startDebate error:', err.message);
    res.status(500).json({ message: 'Failed to start debate' });
  }
};

const addModeratorMessage = async (req, res) => {
  const debateId = req.params.id;
  const { content, roundNumber } = req.body;
  if (typeof content !== 'string' || !content.trim()) {
    return res.status(400).json({ message: 'Moderator message cannot be empty' });
  }
  try {
    const debate = await findOwnedDebate(debateId, req.user._id, res);
    if (!debate) return;
    if (debate.status === 'completed') {
      return res.status(400).json({ message: 'Debate has already ended' });
    }

    // BUG 3 FIX — was model:'user', schema uses modelId
    debate.messages.push({ modelId: 'user', role: 'moderator', content: content.trim(), round: roundNumber });
    await debate.save();
    res.json({ message: 'Moderator message saved' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const endDebate = async (req, res) => {
  const debateId = req.params.id;
  try {
    const debate = await findOwnedDebate(debateId, req.user._id, res);
    if (!debate) return;

    const fullTranscript = debate.messages.map(m => {
      const speaker = m.modelId === 'user' ? 'MODERATOR' : (modelLabels[m.modelId] || m.modelId).toUpperCase();
      return `${speaker} (${m.role || 'none'}, Round ${m.round}): ${m.content}`;
    }).join('\n\n');
    const transcript = fullTranscript.length > 12000
      ? fullTranscript.slice(-12000)
      : fullTranscript;

    const summarizerPrompt =
      debate.mode === 'chaos'
        ? 'You are summarizing a fictional Internet Chaos debate simulation. Recap the funniest clashes, who took the bait or moved the goalposts, and which genuine arguments (if any) actually held up. Keep it to 3-4 sentences.'
        : 'You are a debate summarizer. Provide a concise summary of the debate: key arguments from each side, points of agreement/disagreement, and which arguments were strongest. Keep it to 3-4 sentences.';

    const completion = await groq.chat.completions.create({
      model: 'openai/gpt-oss-120b',
      max_tokens: 500,
      messages: [
        { role: 'system', content: summarizerPrompt },
        { role: 'user', content: `Debate topic: "${debate.topic}"\n\nTranscript:\n${transcript}` }
      ]
    });

    const rawSummary = completion.choices[0]?.message?.content || '';
    const cleanedSummary = stripMarkdown(rawSummary.replace(/<think>[\s\S]*?<\/think>/g, '').trim());
    const summary = cleanedSummary || 'Summary could not be generated.';
    debate.summary = summary;
    debate.status = 'completed'; // ← THIS WAS MISSING
    await debate.save();

    res.json({ message: 'Debate ended', summary });
  } catch (err) {
    console.error('endDebate error:', err.message);
    res.status(500).json({ message: err.message });
  }
};

const getDebateById = async (req, res) => {
  try {
    const debate = await findOwnedDebate(req.params.id, req.user._id, res);
    if (!debate) return;
    res.json(debate);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getDebateHistory = async (req, res) => {
  try {
    const debates = await Debate.find({ user: req.user._id })
      .select('topic title rounds tone mode roles personalities createdAt summary pinned shareId status')
      .sort({ pinned: -1, createdAt: -1 });
    res.json(debates);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const renameDebate = async (req, res) => {
  try {
    const { title } = req.body;
    if (typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ message: 'Title cannot be empty' });
    }
    const debate = await findOwnedDebate(req.params.id, req.user._id, res);
    if (!debate) return;
    debate.title = title.trim().slice(0, 120);
    await debate.save();
    res.json({ message: 'Renamed', title: debate.title });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const deleteDebate = async (req, res) => {
  try {
    const debate = await findOwnedDebate(req.params.id, req.user._id, res);
    if (!debate) return;
    await Debate.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const togglePin = async (req, res) => {
  try {
    const debate = await findOwnedDebate(req.params.id, req.user._id, res);
    if (!debate) return;
    debate.pinned = !debate.pinned;
    await debate.save();
    res.json({ message: 'Toggled', pinned: debate.pinned });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const shareDebate = async (req, res) => {
  try {
    const debate = await findOwnedDebate(req.params.id, req.user._id, res);
    if (!debate) return;
    if (!debate.shareId) {
      debate.shareId = require('crypto').randomUUID();
      await debate.save();
    }
    res.json({ shareId: debate.shareId });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const getSharedDebate = async (req, res) => {
  try {
    const debate = await Debate.findOne({ shareId: req.params.shareId });
    if (!debate) return res.status(404).json({ message: 'Debate not found' });
    res.json(debate);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

module.exports = { startDebate, runRound, addModeratorMessage, endDebate, getDebateHistory, getDebateById, renameDebate, deleteDebate, togglePin, shareDebate, getSharedDebate, getChronicallyOnlineTriggers };