import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { systemPrompt, ROBOT_IDS } from './persona.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const app = express();
app.use(express.json({ limit: '64kb' }));

const PORT = Number(process.env.PORT) || 3000;
const API_KEY = process.env.GROQ_API_KEY || '';
const CHAT_MODEL = process.env.GROQ_CHAT_MODEL || 'openai/gpt-oss-120b';
const TTS_MODEL = process.env.GROQ_TTS_MODEL || 'canopylabs/orpheus-v1-english';
const TTS_VOICE = process.env.GROQ_TTS_VOICE || 'troy';

if (!API_KEY) {
  console.error('\n  FATAL: GROQ_API_KEY is missing. Five Nights at Jett\'s runs in LIVE MODE ONLY.');
  console.error('  Copy .env.example to .env and add your key.\n');
  process.exit(1);
}

// ---------- rate limiting ----------
const limits = new Map();
const WINDOW_MS = 60_000;
const LIMITS = { chat: 40, speech: 24 };

function rateLimit(bucket, max) {
  return (req, res, next) => {
    const sid = String(req.body?.sessionId || req.ip || 'anon').slice(0, 64);
    const key = `${bucket}:${sid}`;
    const now = Date.now();
    const rec = limits.get(key) || { start: now, count: 0 };
    if (now - rec.start > WINDOW_MS) { rec.start = now; rec.count = 0; }
    rec.count += 1;
    limits.set(key, rec);
    if (rec.count > max) {
      return res.status(429).json({ error: 'Too many requests. The facility needs a moment.' });
    }
    next();
  };
}

function sanitize(messages) {
  if (!Array.isArray(messages)) return [];
  return messages
    .filter(m => m && (m.role === 'user' || m.role === 'assistant'))
    .map(m => ({ role: m.role, content: String(m.content || '').slice(0, 2000) }))
    .slice(-16);
}

async function groqChat(messages, night, personality) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: { Authorization: `Bearer ${API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: CHAT_MODEL,
        messages,
        temperature: 0.82,
        max_tokens: 220,
      }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('Groq chat error:', res.status, detail.slice(0, 300));
      throw new Error(`Groq chat returned ${res.status}`);
    }
    const data = await res.json();
    const reply = data?.choices?.[0]?.message?.content?.trim();
    if (!reply) throw new Error('Empty chat response');
    return reply;
  } finally { clearTimeout(timer); }
}

// ---------- routes ----------
app.get('/api/status', (_req, res) => {
  res.json({ mode: 'live', chatModel: CHAT_MODEL, ttsModel: TTS_MODEL, voice: TTS_VOICE, robots: ROBOT_IDS });
});

app.post('/api/chat', rateLimit('chat', LIMITS.chat), async (req, res) => {
  const robotId = String(req.body?.robot || 'jett');
  if (!ROBOT_IDS.includes(robotId)) return res.status(400).json({ error: 'Unknown robot.' });
  const messages = sanitize(req.body?.messages);
  const latest = messages.filter(m => m.role === 'user').at(-1);
  if (!latest) return res.status(400).json({ error: 'No message received.' });

  const night = Math.min(5, Math.max(1, Number(req.body?.night) || 1));
  const personality = String(req.body?.personality || 'balanced');
  const system = systemPrompt(robotId, night, personality);

  try {
    let reply = await groqChat(
      [{ role: 'system', content: system }, ...messages],
      night, personality
    );
    // gpt-oss occasionally emits '?' where a dash belongs
    reply = reply.replace(/(\d)\?(\d)/g, '$1:$2').replace(/\?AM/g, ' AM').replace(/\?PM/g, ' PM').replace(/\s?\?\s/g, ' — ');
    res.json({ reply, robot: robotId, mode: 'live' });
  } catch (err) {
    console.error('Chat failed:', err.message);
    res.status(502).json({ error: `${robotId.toUpperCase()} lost his connection to the facility network. Try again in a moment.` });
  }
});

app.post('/api/speech', rateLimit('speech', LIMITS.speech), async (req, res) => {
  const text = String(req.body?.text || '').slice(0, 1800).trim();
  if (!text) return res.status(400).json({ error: 'No text to speak.' });
  const robotId = String(req.body?.robot || 'jett');
  const voice = ROBOT_IDS.includes(robotId) && robotId !== 'jett'
    ? (req.body?.voice || TTS_VOICE)
    : TTS_VOICE;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);
  try {
    const response = await fetch('https://api.groq.com/openai/v1/audio/speech', {
      method: 'POST',
      signal: controller.signal,
      headers: { Authorization: `Bearer ${API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: TTS_MODEL,
        voice,
        input: text,
        response_format: 'wav', // this Orpheus endpoint only supports wav
      }),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      if (response.status === 429) console.warn('Groq TTS quota/rate limit reached — subtitles still work.');
      else console.error('Groq TTS error:', response.status, detail.slice(0, 300));
      return res.status(response.status === 429 ? 429 : 502).json({
        error: response.status === 429 ? 'Voice quota reached. Captions are still active.' : 'Vocal processor offline.'
      });
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    res.set('Content-Type', 'audio/wav');
    res.set('Cache-Control', 'no-store');
    res.send(buffer);
  } catch (err) {
    console.error('Speech failed:', err.message);
    res.status(502).json({ error: 'Vocal processor offline.' });
  } finally { clearTimeout(timer); }
});

app.use(express.static(path.join(ROOT, 'public')));
app.get('*', (_req, res) => res.sendFile(path.join(ROOT, 'public', 'index.html')));

app.listen(PORT, () => {
  console.log(`\n  FIVE NIGHTS AT JETT'S — 3D AI EDITION`);
  console.log(`  Server: http://localhost:${PORT}`);
  console.log(`  Groq:   LIVE (${CHAT_MODEL})`);
  console.log(`  Speech: ${TTS_MODEL} / ${TTS_VOICE} (wav)\n`);
});
