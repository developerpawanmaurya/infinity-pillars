import { Router } from 'express';
import { z } from 'zod';
import { AiError, aiConfigured, aiInfo, complete } from '../ai.js';

// Backs the Interview Coach tool (/tools/interview-coach). The prompts live
// here, not in the browser: clients send only their resume/JD and pick a
// task, so this endpoint can't be used as a free general-purpose AI proxy.
// Which AI service it uses is set in env (see ../ai.js).

const router = Router();

// ── Rate limiting (in-memory; resets on restart, which is fine for one instance)
const PER_IP_HOURLY = Number(process.env.INTERVIEW_COACH_IP_HOURLY || 40);
const GLOBAL_DAILY = Number(process.env.INTERVIEW_COACH_DAILY || 600);
const hits = new Map();
let day = { key: '', count: 0 };

function allow(ip) {
  const now = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  if (day.key !== today) day = { key: today, count: 0 };
  if (day.count >= GLOBAL_DAILY) return 'daily';
  const recent = (hits.get(ip) || []).filter((t) => now - t < 3600_000);
  if (recent.length >= PER_IP_HOURLY) return 'ip';
  recent.push(now);
  hits.set(ip, recent);
  day.count += 1;
  return null;
}
setInterval(() => {
  const now = Date.now();
  for (const [ip, list] of hits) if (!list.some((t) => now - t < 3600_000)) hits.delete(ip);
}, 600_000).unref();

// ── Prompts (ported from the original claude.ai artifact)
const RULES = `Rules: Use ONLY facts present in the resume. Never invent employers, titles, numbers, tools or achievements. Where a strong answer needs a detail the resume lacks (e.g. a metric), write "[add detail: ...]". Be specific to this JD, not generic. Reply with a single JSON object and nothing else.`;
const ANS = `a complete, natural first-person answer the candidate could actually say out loud, 150-230 words; STAR structure for behavioral; built only from resume facts, with [add detail: ...] where a fact is missing; sounds human, not scripted`;
const QSHAPE = `{"questions":[{"category":"Behavioral|Technical|Role fit|Resume deep-dive|Situational|Gap defense|HR & salary|Curveball","difficulty":"easy|medium|hard","q":"the question as the interviewer would say it","why":"what the interviewer is really testing, one sentence","outline":["3-5 bullet answer plan"],"answer":"${ANS}","avoid":"one common mistake to avoid"}]}`;

const FOCUS = {
  core1: 'Behavioral (leadership, conflict, failure, ownership), Resume deep-dive and one Curveball, weighted to the interview round',
  core2: 'Technical and Role fit questions specific to this JD, plus one HR & salary question (why this company / why leaving), weighted to the interview round',
  'Gap defense': 'tough questions that target the candidate\'s weakest areas versus the JD (category "Gap defense"); answers address the gap honestly, then bridge to adjacent strengths and a plan to close it',
  Technical: 'deeper technical questions on this JD\'s stack, tools and responsibilities, including design/trade-off questions (category "Technical")',
  Behavioral: 'behavioral questions not yet covered: teamwork, prioritisation, feedback, ambiguity, influence without authority (category "Behavioral")',
  Situational: 'hypothetical "what would you do if..." scenarios realistic for this exact role in its first 90 days (category "Situational")',
  'HR & salary': 'HR and motivation questions: why leaving, why us, career goals, notice period, salary expectations, strengths/weaknesses (category "HR & salary"); for salary give a negotiation-safe script without inventing figures',
  Curveball: 'unexpected, self-reflective or brainteaser-style questions (category "Curveball")',
};

const ctxOf = ({ resume, jd, stage, company }) =>
  `<resume>\n${resume}\n</resume>\n<job_description>\n${jd}\n</job_description>\nInterview round: ${stage}.${company ? ` Company: ${company}.` : ''}`;

const PROMPTS = {
  analyze: (d) => `You are an expert interview coach. Analyse how this candidate fits this job and build their prep sheet.\n${ctxOf(d)}\n${RULES}\nJSON shape:\n{"role_title":"","company":"(from JD or empty)","match_score":0-100 integer (honest),"verdict":"one or two sentences: overall fit and the main thing to prove in the interview","matches":[{"requirement":"JD requirement","evidence":"concrete resume evidence"}] (5-8),"gaps":[{"requirement":"","severity":"high|medium|low","how_to_address":"what to say in the interview"}] (2-6),"keywords":["JD terms to use naturally"] (8-14),"probe_points":["things in the resume an interviewer may probe, e.g. short tenure, career switch, vague claims"] (2-5),"pitch":"A 60-75 second first-person 'Tell me about yourself' tailored to this role","stories":[{"title":"","situation":"","task":"","action":"","result":"","use_for":["question themes this story answers"]}] (3-4, STAR, from resume),"ask_them":["sharp questions the candidate should ask the interviewer"] (5)}`,
  questions: (d) => `You are an experienced hiring manager for this role. Predict the questions this candidate is most likely to be asked and coach them with full answers.\n${ctxOf(d)}\n${RULES}\nWrite ${d.n} questions. Focus: ${FOCUS[d.focus]}${d.avoid.length ? `\nDo NOT repeat or rephrase any of these existing questions:\n- ${d.avoid.join('\n- ')}` : ''}\nJSON shape:\n${QSHAPE}`,
  answer: (d) => `You are an interview coach. Write the answer this candidate should give.\n${ctxOf(d)}\nQuestion (${d.category || 'General'}): "${d.question}"\n${RULES}\nJSON shape: {"answer":"${ANS}"}`,
  // The browser sends the resume's paragraphs exactly as they sit in the Word
  // file, and writes these find/replace edits back into it, so each edit has to
  // match the original text exactly and stay inside one paragraph.
  tailor: (d) => `You are an expert resume writer. Tailor this candidate's resume to the job by editing the wording of its existing text. The resume is given as numbered paragraphs, exactly as they appear in their Word file.\n<paragraphs>\n${d.paras.map((t, i) => `[${i}] ${t}`).join('\n')}\n</paragraphs>\n<job_description>\n${d.jd}\n</job_description>${d.company ? `\nCompany: ${d.company}.` : ''}\nRules:\n- Keep every fact true. Never add or change employers, job titles, dates, degrees, schools, numbers, metrics, tools or achievements that are not already in the resume.\n- You may reword and tighten bullets toward this job, lead with what this job cares about, rewrite the summary or objective, use the job description's terms where the resume already shows that skill, and reorder comma-separated skill lists so the most relevant come first.\n- Do not touch the name, contact details or section headings.\n- Keep each edited piece about the same length (within ~20%) so the layout and page count stay the same.\n- Each edit replaces one exact piece of text inside one paragraph. "find" must be copied character for character from that paragraph and must not contain a tab or line break. Prefer replacing a whole bullet or sentence. Never return two edits whose "find" overlaps.\n- Make the 6-20 edits that matter most for this job.\n- Improvements that would need facts the resume lacks go in "suggestions", not in edits.\nReply with a single JSON object and nothing else.\nJSON shape:\n{"summary":"one or two sentences: what you changed and why","edits":[{"p":paragraph number,"find":"exact text from that paragraph","replace":"new text","why":"short reason tied to the job"}],"suggestions":["things worth adding that need the candidate's own facts"] (0-5)}`,
  feedback: (d) => `You are a tough but fair interviewer and coach for this role.\n${ctxOf(d)}\nThe question asked: "${d.question}" (${d.category || 'General'})\nThe candidate answered:\n"""${d.answer}"""\nEvaluate the answer against what a strong hire would say for THIS job. ${RULES}\nJSON shape:\n{"score":1-10 integer,"summary":"one sentence verdict","worked":["specific strengths"] (1-3),"improve":["specific fixes"] (2-4),"stronger":"a rewritten stronger answer in first person, ~120-180 words, using only resume facts plus the candidate's own answer","follow_up":"a natural follow-up question the interviewer would ask next, or empty string"}`,
};

const schema = z.object({
  task: z.enum(['analyze', 'questions', 'answer', 'feedback', 'tailor']),
  resume: z.string().trim().min(150).max(16000),
  jd: z.string().trim().min(150).max(12000),
  stage: z.string().trim().max(60).default('Mixed / not sure'),
  company: z.string().trim().max(120).optional().default(''),
  focus: z.enum(Object.keys(FOCUS)).optional().default('core1'),
  n: z.number().int().min(1).max(8).optional().default(6),
  avoid: z.array(z.string().max(400)).max(80).optional().default([]),
  question: z.string().trim().max(600).optional().default(''),
  category: z.string().trim().max(40).optional().default(''),
  answer: z.string().trim().max(6000).optional().default(''),
  paras: z.array(z.string().max(3000)).max(400).optional().default([]),
});

// Which AI service and model the coach is using right now (it can switch models on
// its own when one is retired or overloaded). No key, no visitor data.
router.get('/status', async (_req, res) => res.json({ configured: aiConfigured, ...(await aiInfo()) }));

router.post('/', async (req, res) => {
  if (!aiConfigured) return res.status(503).json({ error: 'The interview coach is not configured yet.' });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Add both your resume and the full job description first.' });
  const d = parsed.data;
  if ((d.task === 'answer' || d.task === 'feedback') && !d.question) return res.status(400).json({ error: 'Missing question.' });
  if (d.task === 'feedback' && d.answer.length < 20) return res.status(400).json({ error: 'Write a fuller answer first.' });
  if (d.task === 'tailor') {
    const size = d.paras.reduce((n, t) => n + t.length, 0);
    if (size < 150) return res.status(400).json({ error: 'Couldn’t find enough text in that Word file.' });
    if (size > 20000) return res.status(400).json({ error: 'That resume is too long to tailor. Try a shorter version (about 4 pages or less).' });
  }

  const limited = allow(req.ip);
  if (limited) {
    return res.status(429).json({
      error: limited === 'daily'
        ? 'The coach has hit its daily limit. Please try again tomorrow.'
        : 'Too many requests right now. Wait a few minutes and try again.',
    });
  }

  // The host drops requests that send nothing for 60 seconds, and an AI reply can take
  // longer. After 20 s of silence, start the response and send a space every 20 s
  // (whitespace before JSON is still valid JSON). Once started, the status is 200, so
  // errors then travel as {"error": ...} in the body; the page checks for that.
  let beat;
  const keepAlive = () => {
    if (!res.headersSent) res.status(200).type('json').flushHeaders();
    res.write(' ');
    beat = setTimeout(keepAlive, 20_000);
  };
  beat = setTimeout(keepAlive, 20_000);
  res.on('close', () => clearTimeout(beat));   // finished, or the visitor left
  const reply = (status, body) => {
    clearTimeout(beat);
    if (res.headersSent) return res.end(JSON.stringify(body));
    return res.status(status).json(body);
  };

  try {
    const { text, truncated } = await complete(PROMPTS[d.task](d));
    const a = text.indexOf('{');
    const b = text.lastIndexOf('}');
    try {
      return reply(200, JSON.parse(text.slice(a, b + 1)));
    } catch {
      return reply(502, {
        error: truncated
          ? 'The reply was cut short. Try again, or shorten your inputs.'
          : 'Couldn’t read the reply. Please try again.',
      });
    }
  } catch (error) {
    if (error instanceof AiError && error.kind === 'rate_limited') {
      return reply(429, { error: 'The coach is busy right now. Wait a minute and try again.' });
    }
    if (error instanceof AiError && error.kind === 'refused') {
      return reply(422, { error: 'The AI declined this request. Try rewording your inputs.' });
    }
    if (error instanceof AiError && error.status === 504) {
      return reply(504, { error: 'The AI service is slow right now and didn’t answer in time. Please try again in a few minutes.' });
    }
    console.error('[interview-coach] AI request failed:', error);
    // Only the status code goes out, never the AI service's message: enough to tell
    // a bad key (400/401/403) from a wrong model name (404) without leaking details.
    const code = error instanceof AiError && error.status ? ` (AI service error ${error.status})` : '';
    return reply(502, { error: `Something went wrong. Please try again.${code}` });
  }
});

export default router;
