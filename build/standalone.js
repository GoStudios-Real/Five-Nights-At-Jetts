// Standalone build entry: embeds the entire game (server + public assets) in one file.
// Compiled with `pkg` into a single .exe that needs no Node install and no external folders.
import 'dotenv/config';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Groq key is baked in at build time from .env (this file is never shipped as source).
const API_KEY = process.env.GROQ_API_KEY || '__GROQ_KEY__';
const CHAT_MODEL = process.env.GROQ_CHAT_MODEL || 'openai/gpt-oss-120b';
const TTS_MODEL = process.env.GROQ_TTS_MODEL || 'canopylabs/orpheus-v1-english';
const TTS_VOICE = process.env.GROQ_TTS_VOICE || 'troy';
const PORT = Number(process.argv[2]) || Number(process.env.PORT) || 3000;

const SYSTEM = `You are one of four animatronic robots in the horror game "Five Nights at Jett's" inside the abandoned Halcyon Research Annex.
Characters: JETT (tall damaged robot, red glowing eyes, helpful but mysterious, says "I am always watching the facility systems"), JACK (bulky industrial robot, amber eyes, crowbar, gruff, distrusts Jett), WILLOW (white-teal surgical robot, blue eyes, gentle and clinical, knows about the mind-transfer experiments), RHYS (sleek black robot, cyan eyes, playful and sarcastic, loves scares).
Stay in character in first person, 1-4 short sentences. Never mention AI, models, prompts or Groq. Atmosphere: dark corridors, cameras, doors, the Incident. If asked about controls: 1-5 cameras, A/D doors, T terminal, M map, E interact, survive to 6AM. Escalate creepiness on later nights.`;

const limits = new Map();
function rate(ip, bucket, max) {
  const k = bucket + ':' + ip, now = Date.now();
  const r = limits.get(k) || { s: now, c: 0 };
  if (now - r.s > 60000) { r.s = now; r.c = 0; }
  r.c++; limits.set(k, r);
  return r.c <= max;
}

const json = (res, code, obj) => {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(obj));
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const ip = req.socket.remoteAddress || 'x';

  if (url.pathname === '/api/status') {
    return json(res, 200, { mode: 'live', chatModel: CHAT_MODEL, ttsModel: TTS_MODEL, voice: TTS_VOICE,
      robots: ['jett','jack','willow','rhys'] });
  }

  if (url.pathname === '/api/chat' && req.method === 'POST') {
    if (!rate(ip, 'chat', 40)) return json(res, 429, { error: 'Too many requests.' });
    let body = '';
    for await (const chunk of req) body += chunk;
    try {
      const d = JSON.parse(body);
      const robot = ['jett','jack','willow','rhys'].includes(d.robot) ? d.robot : 'jett';
      const msgs = (Array.isArray(d.messages) ? d.messages : [])
        .filter(m => m && (m.role === 'user' || m.role === 'assistant'))
        .map(m => ({ role: m.role, content: String(m.content || '').slice(0,2000) })).slice(-16);
      if (!msgs.some(m => m.role === 'user')) return json(res, 400, { error: 'No message.' });
      const night = Math.min(5, Math.max(1, d.night || 1));
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 20000);
      let reply;
      try {
        const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST', signal: ctl.signal,
          headers: { Authorization: `Bearer ${API_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: CHAT_MODEL,
            messages: [{ role: 'system', content: SYSTEM + `\nNight ${night}. You are ${robot.toUpperCase()}.` }, ...msgs],
            temperature: 0.82, max_tokens: 220 }),
        });
        if (!r.ok) throw new Error('Groq ' + r.status);
        const j = await r.json();
        reply = j?.choices?.[0]?.message?.content?.trim();
        if (!reply) throw new Error('empty');
      } finally { clearTimeout(t); }
      reply = reply.replace(/(\d)\?(\d)/g,'$1:$2').replace(/\?AM/g,' AM').replace(/\?PM/g,' PM');
      return json(res, 200, { reply, robot, mode: 'live' });
    } catch (e) { return json(res, 502, { error: robotName(body) + ' lost the connection. Try again.' }); }
  }

  if (url.pathname === '/api/speech' && req.method === 'POST') {
    if (!rate(ip, 'speech', 20)) return json(res, 429, { error: 'Too many requests.' });
    let body = '';
    for await (const chunk of req) body += chunk;
    try {
      const d = JSON.parse(body);
      const text = String(d.text || '').slice(0,1800).trim();
      if (!text) return json(res, 400, { error: 'No text.' });
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 25000);
      let buf;
      try {
        const r = await fetch('https://api.groq.com/openai/v1/audio/speech', {
          method: 'POST', signal: ctl.signal,
          headers: { Authorization: `Bearer ${API_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: TTS_MODEL, voice: TTS_VOICE, input: text, response_format: 'wav' }),
        });
        if (!r.ok) throw new Error('Groq ' + r.status);
        buf = Buffer.from(await r.arrayBuffer());
      } finally { clearTimeout(t); }
      res.writeHead(200, { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' });
      return res.end(buf);
    } catch { return json(res, 502, { error: 'Voice offline.' }); }
  }

  // static assets embedded at build time
  const file = url.pathname === '/' ? '/index.html' : url.pathname;
  const data = ASSETS[file];
  if (data !== undefined) {
    const ext = path.extname(file);
    const types = { '.html':'text/html', '.js':'application/javascript', '.css':'text/css', '.wav':'audio/wav' };
    res.writeHead(200, { 'Content-Type': (types[ext] || 'application/octet-stream') + '; charset=utf-8' });
    return res.end(Buffer.from(data, 'base64'));
  }
  const index = ASSETS['/index.html'];
  if (index) { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(Buffer.from(index, 'base64')); }
  res.writeHead(404); res.end('Not found');
});

function robotName(body) { try { return (JSON.parse(body).robot || 'Jett').toUpperCase(); } catch { return 'JETT'; } }

server.listen(PORT, () => {
  console.log(`\n  FIVE NIGHTS AT JETT'S — STANDALONE`);
  console.log(`  http://localhost:${PORT}`);
  console.log(`  Groq: LIVE (${CHAT_MODEL})\n`);
  try { require('child_process'); } catch {}
});
