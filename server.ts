import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Basic security headers compatible with AI Studio iframe embedding
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Conservative in-memory limits for the Gemini free tier.
// Keep the service below the observed 5 RPM / 20 RPD project limits.
const perIpRequests = new Map<string, number[]>();
const globalRequests: number[] = [];
let dailyRequestCount = 0;
let dailyWindowStart = new Date().toISOString().slice(0, 10);

function getUtcDay(): string {
  return new Date().toISOString().slice(0, 10);
}

function checkAiRateLimit(ip: string): { allowed: boolean; retryAfterSeconds: number; reason?: 'minute' | 'daily' } {
  const now = Date.now();
  const day = getUtcDay();
  if (day !== dailyWindowStart) {
    dailyWindowStart = day;
    dailyRequestCount = 0;
  }

  // Leave headroom for other callers and avoid exhausting Google's daily quota.
  if (dailyRequestCount >= 18) {
    const tomorrow = new Date();
    tomorrow.setUTCHours(24, 0, 0, 0);
    return { allowed: false, retryAfterSeconds: Math.max(60, Math.ceil((tomorrow.getTime() - now) / 1000)), reason: 'daily' };
  }

  const recentGlobal = globalRequests.filter((time) => now - time < 60_000);
  globalRequests.splice(0, globalRequests.length, ...recentGlobal);
  const recentIp = (perIpRequests.get(ip) ?? []).filter((time) => now - time < 60_000);

  if (recentGlobal.length >= 4) {
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((60_000 - (now - recentGlobal[0])) / 1000)), reason: 'minute' };
  }
  if (recentIp.length >= 4) {
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((60_000 - (now - recentIp[0])) / 1000)), reason: 'minute' };
  }

  globalRequests.push(now);
  recentIp.push(now);
  perIpRequests.set(ip, recentIp);
  dailyRequestCount += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ALLOWED_LANGS = new Set(['ar', 'en', 'fr', 'de', 'ru', 'zh', 'ja']);
const ALLOWED_LEVELS = new Set(['beginner', 'university', 'researcher']);
const ALLOWED_MODES = new Set([
  'qa',
  'simplify',
  'translate',
  'compare_reactors',
  'summarize',
  'references',
]);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'WISAM NUCLEAR SCIENCE' });
});

app.post('/api/ai/research', async (req, res) => {
  const clientIp = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown')
    .split(',')[0]
    .trim();
  const limit = checkAiRateLimit(clientIp);
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSeconds));
    res.status(429).json({
      error: limit.reason === 'daily'
        ? 'تم بلوغ الحد اليومي المجاني لخدمة الذكاء الاصطناعي. يرجى المحاولة بعد تجدد الحصة.'
        : 'عدد الاستفسارات مرتفع حالياً. يرجى الانتظار قليلاً ثم إعادة المحاولة.',
      details: limit.reason === 'daily'
        ? 'Daily free-tier safety limit reached.'
        : 'Please wait before sending another request.',
      retryAfterSeconds: limit.retryAfterSeconds,
      retryable: true,
    });
    return;
  }

  const rawQuestion = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
  const lang = ALLOWED_LANGS.has(req.body?.lang) ? req.body.lang : 'ar';
  const level = ALLOWED_LEVELS.has(req.body?.level) ? req.body.level : 'university';
  const mode = ALLOWED_MODES.has(req.body?.mode) ? req.body.mode : 'qa';

  if (!rawQuestion || rawQuestion.length < 3 || rawQuestion.length > 2000) {
    res.status(400).json({ error: 'Question must be between 3 and 2000 characters.' });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'AI research service is not configured yet. Please check Settings > Secrets.',
    });
    return;
  }

  const langNames: Record<string, string> = {
    ar: 'Arabic (العربية الفصحى الأكاديمية)',
    en: 'English',
    fr: 'French',
    de: 'German',
    ru: 'Russian',
    zh: 'Simplified Chinese',
    ja: 'Japanese',
  };

  const levelDesc: Record<string, string> = {
    beginner: 'accessible introductory explanation with everyday analogies while keeping scientific accuracy',
    university: 'undergraduate nuclear physics / engineering level with clear physical principles and standard equations',
    researcher: 'graduate/researcher rigor with formal terminology, cross-section/conservation context, and institutional references',
  };

  const modeInstructions: Record<string, string> = {
    qa: 'Answer the nuclear science question directly and systematically.',
    simplify: 'Simplify the provided concept or academic abstract into digestible structured points.',
    translate: 'Translate the nuclear terminology accurately with Arabic, English, French, and concise scientific definitions.',
    compare_reactors: 'Provide a structured technical comparison (coolant, moderator, fuel, operating pressure/temperature, passive safety, civil applications).',
    summarize: 'Summarize the core findings, methodology, limitations, and key academic takeaways.',
    references: 'Suggest real, verifiable academic sources, IAEA/OECD-NEA/ICRP/UNSCEAR reports, and canonical university textbooks with exact links when verified by search.',
  };

  const systemInstruction = `You are WISAM NUCLEAR AI, the academic research assistant for WISAM NUCLEAR SCIENCE (موسوعة وسام للعلوم النووية).

Respond strictly in: ${langNames[lang]}.
Explanation depth: ${levelDesc[level]}.
Task mode: ${modeInstructions[mode]}.

Strict Academic & Safety Rules:
1. Ground claims in verifiable authoritative sources (IAEA, OECD-NEA, ITER, ICRP, UNSCEAR, CTBTO, MIT, Stanford, Oxford, ETH Zurich, OSTI.GOV, arXiv, PubMed).
2. Clearly distinguish between:
   - Established scientific facts (حقائق علمية مثبتة)
   - Active hypotheses or open research (فرضيات وأبحاث جارية)
   - Policy or engineering opinions (آراء وتقديرات سياسية أو هندسية)
3. Include real LaTeX notation (e.g. $E = mc^2$, $N(t) = N_0 e^{-\\lambda t}$) where genuinely helpful, never invent fake DOIs, fake papers, or fake URLs.
4. STRICT NON-PROLIFERATION & SAFETY: You may discuss nuclear enrichment, historical nuclear weapons, and radiation effects strictly from a high-level academic, physical, historical, legal, and IAEA safeguards perspective. NEVER provide centrifuge designs, operational enrichment parameters, fabrication or assembly instructions, weapon blueprints, or optimization calculations for weapons-grade material.
5. Structure your response cleanly with short paragraphs and concise section headings (no code comments, no fluff).`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: rawQuestion,
      system_instruction: systemInstruction,
      tools: [{ type: 'google_search' }],
      store: false,
    });

    const answerText = interaction.output_text || '';
    const sourcesMap = new Map<string, { url: string; title: string }>();

    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url) {
                try {
                  const parsed = new URL(ann.url);
                  if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
                    if (!sourcesMap.has(ann.url)) {
                      sourcesMap.set(ann.url, {
                        url: ann.url,
                        title: ann.title || parsed.hostname,
                      });
                    }
                  }
                } catch {
                  // Ignore malformed citation URLs
                }
              }
            }
          }
        }
      }
    }

    res.json({
      answer: answerText,
      sources: Array.from(sourcesMap.values()).slice(0, 8),
      lang,
      level,
      mode,
    });
  } catch (err) {
    console.error('WISAM AI error:', err);
    const msg = err instanceof Error ? err.message : 'Upstream AI service error';
    res.status(502).json({
      error: 'Unable to reach WISAM NUCLEAR AI right now.',
      details: msg.includes('429')
        ? 'Quota limit reached. Please try again shortly.'
        : msg.includes('403') || msg.includes('API_KEY')
          ? 'Please verify the API key in Settings > Secrets.'
          : 'Upstream error occurred.',
    });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WISAM NUCLEAR SCIENCE server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
