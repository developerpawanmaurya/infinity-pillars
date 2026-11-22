import Anthropic from '@anthropic-ai/sdk';

// One text-completion helper for any AI service, configured from env:
//   AI_PROVIDER  gemini | openai | xai | groq | openrouter | anthropic | ollama | custom
//   AI_MODEL     the model id exactly as the service names it
//   AI_KEY       the service's API key (not needed for ollama)
//   AI_BASE_URL  only for custom (or to override a provider's default address)
// Everything except anthropic speaks the OpenAI chat-completions format.

const BASE_URLS = {
  gemini: 'https://generativelanguage.googleapis.com/v1beta/openai',
  openai: 'https://api.openai.com/v1',
  xai: 'https://api.x.ai/v1',
  groq: 'https://api.groq.com/openai/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  ollama: 'http://127.0.0.1:11434/v1',
};
const DEFAULT_MODELS = {
  anthropic: 'claude-opus-5-5',
  gemini: 'gemini-2.5-flash',
};

// Each service's usual key name works too, so a key saved as e.g. GEMINI_API_KEY is
// picked up without AI_PROVIDER/AI_KEY. The first one set, in this order, wins.
const KEY_NAMES = {
  gemini: ['GEMINI_API_KEY', 'GOOGLE_API_KEY'],
  openai: ['OPENAI_API_KEY'],
  anthropic: ['ANTHROPIC_API_KEY'],
  groq: ['GROQ_API_KEY'],
  xai: ['XAI_API_KEY'],
  openrouter: ['OPENROUTER_API_KEY'],
};
const keyFor = (p) => (KEY_NAMES[p] || []).map((n) => process.env[n]).find(Boolean) || '';
const DEFAULT_MODELS_BY_KEY = { openai: 'gpt-5-mini', groq: 'llama-3.3-70b-versatile', xai: 'grok-4', openrouter: 'openrouter/auto' };

const ALIASES = { google: 'gemini', claude: 'anthropic', chatgpt: 'openai', grok: 'xai' };
const named = (process.env.AI_PROVIDER || '').trim().toLowerCase();
const provider = ALIASES[named] || named || Object.keys(KEY_NAMES).find((p) => keyFor(p)) || '';
const key = (process.env.AI_KEY || keyFor(provider)).trim();
const model = (process.env.AI_MODEL || DEFAULT_MODELS[provider] || DEFAULT_MODELS_BY_KEY[provider] || '').trim();
const baseURL = (process.env.AI_BASE_URL || BASE_URLS[provider] || '').replace(/\/$/, '');
const maxTokens = Number(process.env.AI_MAX_TOKENS || 16000);

export const aiConfigured = Boolean(
  provider && model && (provider === 'anthropic' ? key : baseURL && (key || provider === 'ollama'))
);
if (!provider) console.warn('[ai] No AI key set (AI_PROVIDER + AI_KEY, or e.g. GEMINI_API_KEY); AI tools are off.');
else if (!aiConfigured) {
  console.warn(`[ai] AI_PROVIDER=${provider} is missing ${!model ? 'AI_MODEL' : !baseURL ? 'AI_BASE_URL' : 'AI_KEY'}; AI tools are off.`);
} else console.log(`[ai] Using ${provider} (${model}).`);

export class AiError extends Error {
  constructor(kind, message, status = 0) {
    super(message);
    this.kind = kind; // 'rate_limited' | 'refused' | 'failed'
    this.status = status; // the AI service's HTTP status, when it answered
  }
}

const anthropic = aiConfigured && provider === 'anthropic' ? new Anthropic({ apiKey: key }) : null;

const auth = key ? { Authorization: `Bearer ${key}` } : {};
let activeModel = model;

// Other models the service lists, best first: Gemini's plain "gemini-<version>-flash"
// (fast, cheap, good at JSON), then other flash/mini models, then their lite/nano
// versions. Specialist models (images, speech, embeddings...) are left out.
let listed = { at: 0, ids: [] };
async function candidates() {
  if (Date.now() - listed.at < 3600_000) return listed.ids;
  try {
    const res = await fetch(`${baseURL}/models`, { headers: auth, signal: AbortSignal.timeout(20_000) });
    if (!res.ok) return [];
    const ids = ((await res.json()).data || []).map((m) => String(m.id || '').replace(/^models\//, '')).filter(Boolean);
    const ver = (id) => Number((id.match(/(\d+(?:\.\d+)?)/) || [])[1] || 0);
    const newest = (list) => [...list].sort((a, b) => ver(b) - ver(a));
    const general = ids.filter((id) => !/embed|image|tts|audio|live|vision|transcribe|whisper|dall|moderation|search|realtime|guard|computer|robotics/i.test(id));
    const fast = general.filter((id) => /flash|mini/i.test(id));
    const order = [
      ...newest(fast.filter((id) => /^gemini-[\d.]+-flash$/.test(id))),
      ...newest(fast.filter((id) => !/lite|nano/i.test(id))),
      ...newest(fast),
      ...newest(general.filter((id) => !/preview|exp/i.test(id))),   // last resort: any other stable model
    ];
    listed = { at: Date.now(), ids: [...new Set(order)] };
    return listed.ids;
  } catch {
    return [];
  }
}
// Which service and model are in use (never the key), for the coach's status route.
// `fallbacks` lists the models it would switch to, best first; `lastError` is the AI
// service's own explanation of the most recent failure, so the owner can see why
// without server logs. Anything key-like is masked first.
let lastError = null;
const shortMessage = (body) => {
  let msg = body;
  try {
    const j = JSON.parse(body);
    const e = Array.isArray(j) ? j[0]?.error : j.error;
    msg = (typeof e === 'string' ? e : e?.message) || body;
  } catch { /* not JSON: use the raw text */ }
  return String(msg).replace(/[A-Za-z0-9_\-]{24,}/g, '[hidden]').replace(/\s+/g, ' ').trim().slice(0, 300);
};
export const aiInfo = async () => ({
  provider: provider || null,
  model: aiConfigured ? activeModel : null,
  fallbacks: aiConfigured && provider !== 'anthropic' ? (await candidates()).slice(0, 8) : [],
  lastError,
});

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const busy = (s) => s >= 500 || s === 408;

// Returns { text, truncated }.
export async function complete(prompt) {
  if (!aiConfigured) throw new AiError('failed', 'AI is not configured');

  if (anthropic) {
    try {
      const response = await anthropic.beta.messages.stream({
        model,
        max_tokens: maxTokens,
        output_config: { effort: 'medium' },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        messages: [{ role: 'user', content: prompt }],
      }).finalMessage();
      if (response.stop_reason === 'refusal') throw new AiError('refused', 'Refused');
      return {
        text: response.content.filter((b) => b.type === 'text').map((b) => b.text).join(''),
        truncated: response.stop_reason === 'max_tokens',
      };
    } catch (error) {
      if (error instanceof AiError) throw error;
      if (error instanceof Anthropic.RateLimitError) throw new AiError('rate_limited', error.message);
      throw new AiError('failed', error.message, error.status || 0);
    }
  }

  // OpenAI's newer models reject max_tokens; everyone else still expects it.
  const limit = provider === 'openai' ? { max_completion_tokens: maxTokens } : { max_tokens: maxTokens };
  // The whole call, retries and fallbacks included, gets about 100 s: past that the
  // visitor is better off with a clear "try again" than a page that hangs.
  const deadline = Date.now() + 100_000;
  const left = () => deadline - Date.now();
  const send = async (m) => {
    try {
      return await fetch(`${baseURL}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...auth },
        body: JSON.stringify({ model: m, messages: [{ role: 'user', content: prompt }], ...limit }),
        signal: AbortSignal.timeout(Math.max(1000, left())),
      });
    } catch (error) {
      if (error.name !== 'TimeoutError') throw error;
      // No answer in time: report it like the service's own "timed out" status.
      return new Response(JSON.stringify({ error: { message: `No reply from ${m} within the time limit.` } }), { status: 504 });
    }
  };
  // A busy model (5xx, e.g. Gemini's "overloaded" 503) gets one retry. Kept low on
  // purpose: every retry counts against free-tier per-minute limits.
  const attempt = async (m, retries) => {
    let r = await send(m);
    for (let i = 0; i < retries && busy(r.status) && left() > 15_000; i++) {
      await wait(2000);
      r = await send(m);
    }
    return r;
  };
  let res;
  try {
    res = await attempt(activeModel, 1);
    // 404 = the service doesn't offer this model (default names get retired); a 5xx
    // that outlasts the retry = it's overloaded. Unless AI_MODEL was set on purpose,
    // try up to five other models the service lists (busy ones refuse within a second
    // or two), and keep the first that answers.
    if ((res.status === 404 || busy(res.status)) && !process.env.AI_MODEL) {
      for (const alt of (await candidates()).filter((m) => m !== activeModel).slice(0, 5)) {
        if (left() < 15_000) break;
        const r = await attempt(alt, 0);
        if (r.status === 404 || busy(r.status)) {
          if (res.status === 404) res = r;   // report "busy" rather than the first model's 404
          continue;
        }
        console.warn(`[ai] Model ${activeModel} answered ${res.status}; using ${alt} from now on. Set AI_MODEL to choose one yourself.`);
        activeModel = alt;
        res = r;
        break;
      }
    }
  } catch (error) {
    throw new AiError('failed', error.message);
  }
  if (!res.ok) {
    const body = await res.text();
    lastError = { at: new Date().toISOString(), model: activeModel, status: res.status, message: shortMessage(body) };
    if (res.status === 429) throw new AiError('rate_limited', body, 429);
    throw new AiError('failed', `${res.status} ${body}`, res.status);
  }
  const data = await res.json();
  const choice = data.choices?.[0];
  const content = choice?.message?.content;
  return {
    text: Array.isArray(content) ? content.map((p) => p.text || '').join('') : content || '',
    truncated: choice?.finish_reason === 'length',
  };
}
