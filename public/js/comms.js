// Live Groq robot communications — four separate personalities and memories.

import { ROBOTS, ROBOT_IDS } from './game-data.js';

export class Comms {
  constructor(state) {
    this.state = state;
    this.active = 'jett';
    this.histories = Object.fromEntries(ROBOT_IDS.map(id => [id, []]));
    this.busy = false;
    this.muted = false;
    this.volume = .7;
    this.autoSpeech = true;
    this.mode = 'live';
    this.audio = null;
    this.speaking = false;

    this.histEl = document.getElementById('chat-history');
    this.input = document.getElementById('chat-input');
    this.typing = document.getElementById('typing-indicator');
    this.avatar = document.getElementById('robot-avatar');
    this.status = document.getElementById('robot-status');
    this.name = document.getElementById('robot-name');
    this.subtitle = document.getElementById('subtitle');
    this.tabs = document.getElementById('robot-tabs');

    ROBOT_IDS.forEach(id => {
      const b = document.createElement('button');
      b.className = 'robot-tab';
      b.dataset.robot = id;
      b.textContent = ROBOTS[id].name;
      b.style.setProperty('--tab-color', ROBOTS[id].color);
      b.addEventListener('click', () => this.select(id));
      this.tabs.appendChild(b);
    });

    document.getElementById('btn-send').addEventListener('click', () => this.send());
    this.input.addEventListener('keydown', e => { if (e.key==='Enter') this.send(); });
    document.querySelectorAll('.quick-q').forEach(b => b.addEventListener('click', () => {
      this.input.value = b.dataset.q; this.send();
    }));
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

    this.select('jett');
    this.system('FACILITY COMMS ONLINE. Four robot units detected. Select a channel to speak.');
    this.checkStatus();
  }

  async checkStatus() {
    try {
      const d = await (await fetch('/api/status')).json();
      this.mode = d.mode || 'live';
      const badge = document.getElementById('ai-badge');
      if (badge) badge.textContent = `◉ JETT AI: LIVE — ${d.chatModel} · ${d.robots?.length || 4} ROBOTS`;
    } catch {
      const badge = document.getElementById('ai-badge');
      if (badge) badge.textContent = '◉ FACILITY NETWORK ERROR — CHECK SERVER';
    }
  }

  select(id) {
    this.active = id;
    const r = ROBOTS[id];
    this.name.textContent = r.name;
    this.name.style.color = r.color;
    this.status.textContent = 'LINK ACTIVE';
    this.avatar.style.setProperty('--eye', r.eye);
    this.avatar.querySelector('.robot-face').style.borderColor = r.color;
    document.querySelectorAll('.robot-tab').forEach(b => b.classList.toggle('active', b.dataset.robot === id));
    this.render();
  }

  markHostile(id, hostile) {
    const b = document.querySelector(`.robot-tab[data-robot="${id}"]`);
    if (b) b.classList.toggle('hostile', hostile);
  }

  system(text) {
    this.histories[this.active].push({ role:'system', content:text });
    this.render();
  }

  render() {
    this.histEl.innerHTML = '';
    for (const m of this.histories[this.active]) {
      const div = document.createElement('div');
      div.className = `chat-msg ${m.role === 'user' ? 'player' : m.role === 'system' ? 'system' : 'robot'}`;
      div.style.setProperty('--msg-color', ROBOTS[this.active].color);
      const label = m.role === 'user' ? 'YOU' : m.role === 'system' ? '' : ROBOTS[this.active].name;
      div.innerHTML = `${label?`<div class="msg-name">${label}</div>`:''}<div class="msg-bubble"></div>`;
      div.querySelector('.msg-bubble').textContent = m.content;
      this.histEl.appendChild(div);
    }
    this.histEl.scrollTop = this.histEl.scrollHeight;
  }

  clearAll() {
    for (const id of ROBOT_IDS) this.histories[id] = [];
    this.system('All channels cleared. They will remember anyway.');
  }

  async send(textOverride) {
    if (this.busy) return;
    const text = (textOverride ?? this.input.value).trim();
    if (!text) return;
    this.input.value = '';
    this.state.onChat?.();
    const id = this.active;
    this.histories[id].push({ role:'user', content:text });
    this.render();

    this.busy = true;
    this.typing.classList.remove('hidden');
    this.avatar.classList.add('thinking');
    this.status.textContent = 'TRANSMITTING...';

    try {
      const res = await fetch('/api/chat', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({
          sessionId: this.state.sessionId,
          robot: id,
          night: this.state.night,
          personality: this.state.settings.personality,
          messages: this.histories[id].filter(m => m.role !== 'system'),
        }),
      });
      const data = await res.json();
      const reply = data.reply || data.error || '...signal lost. Try again.';
      this.histories[id].push({ role:'assistant', content:reply });
      this.render();
      this.status.textContent = data.reply ? 'LINK ACTIVE' : 'LINK ERROR';
      if (data.reply && this.autoSpeech && !this.muted) this.speak(reply, id);
    } catch {
      this.histories[id].push({ role:'assistant', content:'Connection interrupted. I am still here. Somewhere.' });
      this.render();
      this.status.textContent = 'LINK ERROR';
    } finally {
      this.busy = false;
      this.typing.classList.add('hidden');
      this.avatar.classList.remove('thinking');
    }
  }

  async speak(text, id) {
    const chunks = this.chunk(text, Math.min(200, this.state.settings.chunk || 180));
    this.speaking = true;
    this.avatar.classList.add('speaking');
    this.status.textContent = 'VOICE LINK ACTIVE';
    for (const chunkText of chunks) await this.playChunk(chunkText, id);
    this.speaking = false;
    this.avatar.classList.remove('speaking');
    this.status.textContent = 'LINK ACTIVE';
    this.subtitle.classList.add('hidden');
  }

  chunk(text, size) {
    const clean = text.replace(/[*#_]/g,'').replace(/\s+/g,' ').trim();
    const out = []; let cur = '';
    for (const w of clean.split(' ')) {
      if ((cur+' '+w).trim().length > size && cur) { out.push(cur.trim()); cur = w; }
      else cur = cur ? cur+' '+w : w;
    }
    if (cur) out.push(cur.trim());
    return out.length ? out : [clean.slice(0,size)];
  }

  async playChunk(text, id) {
    try {
      if (this.state.settings.captions) {
        this.subtitle.textContent = `${ROBOTS[id].name}: ${text}`;
        this.subtitle.classList.remove('hidden');
      }
      const res = await fetch('/api/speech', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ sessionId:this.state.sessionId, robot:id, text }),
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
      await new Promise(r => setTimeout(r, 350)); // never break the chat
    }
  }

  stopSpeech() {
    if (this.audio) { this.audio.pause(); this.audio = null; }
    this.speaking = false;
    this.avatar.classList.remove('speaking');
    this.subtitle.classList.add('hidden');
  }
}
