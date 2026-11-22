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

// The newest general-purpose model the service lists, preferring Gemini's plain
// "gemini-<version>-flash" (fast, cheap, good at JSON), then any non-specialist model.
async function pickModel() {
  try {
    const res = await fetch(`${baseURL}/models`, { headers: auth, signal: AbortSignal.timeout(20_000) });
    if (!res.ok) return '';
    const ids = ((await res.json()).data || []).map((m) => String(m.id || '').replace(/^models\//, '')).filter(Boolean);
    const ver = (id) => Number((id.match(/(\d+(?:\.\d+)?)/) || [])[1] || 0);
    const newest = (list) => list.sort((a, b) => ver(b) - ver(a))[0] || '';
    const general = ids.filter((id) => !/embed|image|tts|audio|live|vision|transcribe|whisper|dall|moderation|search|realtime|guard/i.test(id));
    return newest(general.filter((id) => /^gemini-[\d.]+-flash$/.test(id)))
      || newest(general.filter((id) => /flash|mini/i.test(id) && !/lite|nano/i.test(id)))
      || general[0] || '';
  } catch {
    return '';
  }
}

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
  const send = (m) => fetch(`${baseURL}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...auth },
    body: JSON.stringify({ model: m, messages: [{ role: 'user', content: prompt }], ...limit }),
    signal: AbortSignal.timeout(240_000),
  });
  let res;
  try {
    res = await send(activeModel);
    // 404 = the service doesn't offer this model (default names get retired). Unless
    // AI_MODEL was set on purpose, switch to one the service does list, once.
    if (res.status === 404 && !process.env.AI_MODEL) {
      const alt = await pickModel();
      if (alt && alt !== activeModel) {
        console.warn(`[ai] Model ${activeModel} not found; switching to ${alt}. Set AI_MODEL to choose one yourself.`);
        activeModel = alt;
        res = await send(alt);
      }
    }
  } catch (error) {
    throw new AiError('failed', error.message);
  }
  if (res.status === 429) throw new AiError('rate_limited', await res.text());
  if (!res.ok) throw new AiError('failed', `${res.status} ${await res.text()}`, res.status);
  const data = await res.json();
  const choice = data.choices?.[0];
  const content = choice?.message?.content;
  return {
    text: Array.isArray(content) ? content.map((p) => p.text || '').join('') : content || '',
    truncated: choice?.finish_reason === 'length',
  };
}
