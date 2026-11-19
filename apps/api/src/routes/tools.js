import { Router } from 'express';
import { z } from 'zod';

// Public, free tools on infinitypillars.com/tools.
//
// POST /api/tools/interview-answer
//   Turns an interview question into an answer written the way a person would
//   actually say it in the room. Calls an AI model with the site owner's key,
//   so every caller is rate-limited per IP and there is a global daily cap.
//
// Env (set on Render):
//   TOOLS_AI_PROVIDER   anthropic | openai   (openai = any OpenAI-compatible API:
//                       OpenAI, Gemini, Groq, OpenRouter… via TOOLS_AI_BASE_URL)
//   TOOLS_AI_API_KEY    the key
//   TOOLS_AI_MODEL      optional model id (sensible default per provider)
//   TOOLS_AI_BASE_URL   optional, for OpenAI-compatible providers
//   TOOLS_DAILY_LIMIT_PER_IP   default 15
//   TOOLS_DAILY_LIMIT_TOTAL    default 500

const router = Router();

const PROVIDER = (process.env.TOOLS_AI_PROVIDER || 'anthropic').toLowerCase();
const DEFAULT_MODELS = {
  anthropic: 'claude-haiku-5-5',
  openai: 'gpt-4o-mini',
};

const PER_IP_LIMIT = Number(process.env.TOOLS_DAILY_LIMIT_PER_IP || 15);
const TOTAL_LIMIT = Number(process.env.TOOLS_DAILY_LIMIT_TOTAL || 500);

// In-memory daily counters. Resets on restart and at UTC midnight, which is
// fine for a single small instance: the goal is to stop abuse of the key, not
// to bill anyone precisely.
const usage = { day: '', total: 0, byIp: new Map() };

function today() {
  return new Date().toISOString().slice(0, 10);
}

function takeQuota(ip) {
  const day = today();
  if (usage.day !== day) {
    usage.day = day;
    usage.total = 0;
    usage.byIp.clear();
  }
  if (usage.total >= TOTAL_LIMIT) return { ok: false, reason: 'total' };
  const used = usage.byIp.get(ip) || 0;
  if (used >= PER_IP_LIMIT) return { ok: false, reason: 'ip' };
  usage.byIp.set(ip, used + 1);
  usage.total += 1;
  return { ok: true, remaining: PER_IP_LIMIT - used - 1 };
}

function refundQuota(ip) {
  const used = usage.byIp.get(ip) || 0;
  if (used > 0) usage.byIp.set(ip, used - 1);
  if (usage.total > 0) usage.total -= 1;
}

const answerSchema = z.object({
  question: z.string().trim().min(5, 'Type the interview question.').max(800),
  role: z.string().trim().max(120).optional().default(''),
  background: z.string().trim().max(1500).optional().default(''),
  type: z.enum(['auto', 'behavioral', 'technical', 'system-design', 'hr']).optional().default('auto'),
  length: z.enum(['short', 'medium', 'detailed']).optional().default('medium'),
});

const LENGTH_GUIDE = {
  short: 'about 60 to 90 words, roughly 30 seconds spoken',
  medium: 'about 120 to 180 words, roughly a minute spoken',
  detailed: 'about 220 to 320 words, roughly two minutes spoken',
};

const TYPE_GUIDE = {
  auto: 'Work out what kind of question it is and answer it the way that kind is best answered.',
  behavioral: 'It is a behavioral question: tell one concrete story with the situation, what you did, and how it turned out, without naming the STAR method.',
  technical: 'It is a technical question: explain the idea correctly and simply, then show you have used it in real work.',
  'system-design': 'It is a system design question: open by asking one or two clarifying questions out loud, then walk through the high-level design, where it breaks at scale and the trade-offs, all as spoken reasoning.',
  hr: 'It is an HR or fit question (salary, notice period, why this company, weaknesses): be honest, warm and direct without sounding rehearsed.',
};

function buildSystemPrompt({ role, background, type, length }) {
  return [
    'You help job candidates answer interview questions out loud.',
    'Write the answer the candidate will say, in the first person, exactly as a confident, likeable person talks in an interview:',
    'contractions, plain words, short sentences mixed with longer ones, an occasional natural opener like "Sure," or "Good question," but no filler, no buzzword stacks, no bullet points, no headings, no markdown.',
    `Length: ${LENGTH_GUIDE[length]}.`,
    TYPE_GUIDE[type],
    role ? `The candidate is interviewing for: ${role}.` : '',
    background
      ? `The candidate's real background, which you should draw on and never contradict: ${background}`
      : 'You know nothing about the candidate, so do not invent employers, names or precise numbers; keep examples believable and general enough that anyone could adapt them.',
    'If the text is not an interview question, or asks for something unrelated or harmful, reply only with: "Paste an interview question and I\'ll write how to answer it."',
    'Output only the answer the candidate would say. Nothing before or after it.',
  ]
    .filter(Boolean)
    .join('\n');
}

async function callAnthropic({ system, question, signal }) {
  const response = await fetch(process.env.TOOLS_AI_BASE_URL || 'https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal,
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.TOOLS_AI_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: process.env.TOOLS_AI_MODEL || DEFAULT_MODELS.anthropic,
      max_tokens: 900,
      system,
      messages: [{ role: 'user', content: `Interview question: ${question}` }],
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`Anthropic ${response.status}: ${data?.error?.message || 'request failed'}`);
  return (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
}

async function callOpenAICompatible({ system, question, signal }) {
  const base = (process.env.TOOLS_AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const response = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    signal,
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${process.env.TOOLS_AI_API_KEY}`,
    },
    body: JSON.stringify({
      model: process.env.TOOLS_AI_MODEL || DEFAULT_MODELS.openai,
      max_tokens: 900,
      temperature: 0.7,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: `Interview question: ${question}` },
      ],
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`AI ${response.status}: ${data?.error?.message || 'request failed'}`);
  return (data.choices?.[0]?.message?.content || '').trim();
}

router.post('/interview-answer', async (req, res) => {
  if (!process.env.TOOLS_AI_API_KEY) {
    return res.status(503).json({ error: 'This tool is not switched on yet. Check back soon.' });
  }

  const parsed = answerSchema.safeParse(req.body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return res.status(400).json({ error: first?.message || 'Invalid request' });
  }

  const ip = req.ip || 'unknown';
  const quota = takeQuota(ip);
  if (!quota.ok) {
    return res.status(429).json({
      error:
        quota.reason === 'ip'
          ? `You've used today's ${PER_IP_LIMIT} free answers. Come back tomorrow.`
          : 'The tool has hit its daily limit. Try again tomorrow.',
    });
  }

  const system = buildSystemPrompt(parsed.data);
  const call = PROVIDER === 'anthropic' ? callAnthropic : callOpenAICompatible;

  try {
    const answer = await call({
      system,
      question: parsed.data.question,
      signal: AbortSignal.timeout(45_000),
    });
    if (!answer) throw new Error('Empty answer from model');
    return res.json({ answer, remaining: quota.remaining });
  } catch (error) {
    refundQuota(ip);
    console.error('[tools] interview-answer failed:', error.message);
    return res.status(502).json({ error: 'Could not write an answer right now. Please try again.' });
  }
});

export default router;
