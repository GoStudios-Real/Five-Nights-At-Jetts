// Jett AI assistant panel: chat, memory, speech, animations.

const CHUNK_SIZE = 200; // Orpheus limit

export class JettAI {
  constructor(state) {
    this.state = state;
    this.history = [{ role: 'assistant', content: 'Jett AI interface initialized. I am here if you need me.' }];
    this.muted = false;
    this.volume = .7;
    this.autoSpeech = true;
    this.busy = false;
    this.mode = 'demo';
    this.audio = null;
    this.queue = [];
    this.speaking = false;

    this.histEl = document.getElementById('chat-history');
    this.input = document.getElementById('chat-input');
    this.typing = document.getElementById('typing-indicator');
    this.avatar = document.getElementById('jett-avatar');
    this.status = document.getElementById('jett-status');
    this.subtitle = document.getElementById('subtitle');
    this.sendBtn = document.getElementById('btn-send');

    this.sendBtn.addEventListener('click', () => this.send());
    this.input.addEventListener('keydown', e => { if (e.key === 'Enter') this.send(); });
    document.querySelectorAll('.quick-q').forEach(b => {
      b.addEventListener('click', () => { this.input.value = b.dataset.q; this.send(); });
    });
    document.getElementById('btn-mute').addEventListener('click', e => {
      this.muted = !this.muted;
      e.currentTarget.textContent = this.muted ? '🔇' : '🔊';
      e.currentTarget.classList.toggle('muted', this.muted);
      if (this.muted) this.stopSpeech();
    });
    const vol = document.getElementById('volume-slider');
    vol.addEventListener('input', () => { this.volume = Number(vol.value)/100; if (this.audio) this.audio.volume = this.volume; });
    document.getElementById('auto-speech').addEventListener('change', e => {
      this.autoSpeech = e.target.checked;
      if (!this.autoSpeech) this.stopSpeech();
    });
    document.getElementById('btn-mic').addEventListener('click', () => {
      this.system('Voice input module not installed yet. My audio processors are standing by.');
    });

    this.renderHistory();
    this.checkStatus();
  }

  async checkStatus() {
    try {
      const r = await fetch('/api/status');
      const d = await r.json();
      this.mode = d.ai;
      const badge = document.getElementById('ai-badge');
      if (badge) {
        badge.textContent = d.ai === 'live'
          ? `◉ JETT AI: LIVE — ${d.chatModel}`
          : '◉ JETT AI: OFFLINE DEMO MODE';
      }
      document.getElementById('chest-mode').textContent = d.ai === 'live' ? 'LIVE' : 'LOCAL';
      document.getElementById('chest-link').textContent = d.ai === 'live' ? 'CONNECTED' : 'STANDBY';
      document.getElementById('chest-bar').style.width = d.ai === 'live' ? '86%' : '34%';
    } catch {
      this.system('Jett AI offline. Running local dialogue systems.');
    }
  }

  renderHistory() {
    this.histEl.innerHTML = '';
    for (const msg of this.history) {
      const div = document.createElement('div');
      div.className = `chat-msg ${msg.role === 'user' ? 'player' : msg.role === 'system' ? 'system' : 'jett'}`;
      const role = msg.role === 'user' ? 'YOU' : msg.role === 'system' ? '' : 'JETT';
      div.innerHTML = `${role ? `<div class="msg-name">${role}</div>` : ''}<div class="msg-bubble"></div>`;
      div.querySelector('.msg-bubble').textContent = msg.content;
      this.histEl.appendChild(div);
    }
    this.histEl.scrollTop = this.histEl.scrollHeight;
  }

  system(text) {
    this.history.push({ role: 'system', content: text });
    this.renderHistory();
  }

  clearHistory() {
    this.history = [{ role: 'assistant', content: 'Conversation cleared. ...I will remember what you told me anyway. I am always watching the facility systems.' }];
    this.renderHistory();
  }

  async send(textOverride) {
    if (this.busy) return;
    const text = (textOverride ?? this.input.value).trim();
    if (!text) return;
    this.input.value = '';
    this.history.push({ role: 'user', content: text });
    this.renderHistory();

    this.busy = true;
    this.typing.classList.remove('hidden');
    this.avatar.classList.add('thinking');
    this.status.textContent = 'PROCESSING QUERY...';

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: this.state.sessionId,
          messages: this.history.filter(m => m.role !== 'system'),
        }),
      });
      const data = await res.json();
      let reply = data.reply || data.fallback || 'I lost my train of thought. Ask me again.';
      if (data.error && !data.fallback) reply = data.error;
      this.history.push({ role: 'assistant', content: reply });
      this.renderHistory();
      this.status.textContent = data.mode === 'demo' ? 'LOCAL MODE' : 'SYSTEMS ONLINE';
      if (this.autoSpeech && !this.muted) this.speak(reply);
    } catch (err) {
      this.history.push({ role: 'assistant', content: 'My speech link failed. I am still here — type again and I will answer locally.' });
      this.renderHistory();
      this.status.textContent = 'LINK ERROR';
    } finally {
      this.busy = false;
      this.typing.classList.add('hidden');
      this.avatar.classList.remove('thinking');
    }
  }

  // ---------- Groq TTS with 200-char chunking ----------
  async speak(text) {
    if (this.muted || !this.autoSpeech) return;
    const chunks = this.chunk(text, Math.min(200, this.state.settings.chunk || 180));
    this.queue = chunks;
    this.speaking = true;
    this.avatar.classList.add('speaking');
    this.status.textContent = 'VOICE OUTPUT ACTIVE';
    for (const chunk of this.queue) {
      await this.playChunk(chunk);
    }
    this.speaking = false;
    this.avatar.classList.remove('speaking');
    this.status.textContent = 'SYSTEMS ONLINE';
    this.subtitle.classList.add('hidden');
  }

  chunk(text, size) {
    const clean = text.replace(/[*#_]/g, '').replace(/\s+/g, ' ').trim();
    const out = [];
    let current = '';
    for (const word of clean.split(/\s+/)) {
      if ((current + ' ' + word).trim().length > size && current) {
        out.push(current.trim());
        current = word;
      } else {
        current = (current ? current + ' ' : '') + word;
      }
    }
    if (current) out.push(current.trim());
    return out.length ? out : [clean.slice(0, size)];
  }

  async playChunk(text) {
    if (this.mode !== 'live') {
      // offline: show subtitles only, timed
      this.showSubtitle(text);
      await new Promise(r => setTimeout(r, Math.min(3500, 700 + text.length * 35)));
      return;
    }
    try {
      if (this.state.settings.captions) this.showSubtitle(text);
      const res = await fetch('/api/speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: this.state.sessionId, text }),
      });
      if (!res.ok) throw new Error('speech failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      await new Promise(resolve => {
        this.audio = new Audio(url);
        this.audio.volume = this.volume;
        this.audio.onended = () => { URL.revokeObjectURL(url); resolve(); };
        this.audio.onerror = () => { URL.revokeObjectURL(url); resolve(); };
        this.audio.play().catch(() => resolve());
      });
    } catch {
      // speech failure must never break chat
      await new Promise(r => setTimeout(r, 300));
    }
  }

  showSubtitle(text) {
    this.subtitle.textContent = `JETT: ${text}`;
    this.subtitle.classList.remove('hidden');
  }

  stopSpeech() {
    this.queue = [];
    if (this.audio) { this.audio.pause(); this.audio = null; }
    this.speaking = false;
    this.avatar.classList.remove('speaking');
    this.subtitle.classList.add('hidden');
  }
}
