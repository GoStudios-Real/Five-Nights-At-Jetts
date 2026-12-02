// Story panel: chapter narrative, attributed dialogue, collectible journal clues.

import { CHAPTERS, JOURNAL_TOTAL } from './story.js';
import { ROBOTS } from './game-data.js';

export class StoryPanel {
  constructor(state, say) {
    this.state = state;
    this.say = say; // function(robotId, text) -> speaks with TTS if enabled
    this.log = document.getElementById('story-log');
    this.chapterEl = document.getElementById('story-chapter');
    this.titleEl = document.getElementById('story-title');
    this.subEl = document.getElementById('story-sub');
    this.journal = document.getElementById('journal-list');
    this.count = document.getElementById('journal-count');
    this.clues = new Map();
    this.queue = [];
    this.playing = false;
    document.getElementById('mode-story').addEventListener('click',()=>this.show());
    document.getElementById('mode-comms').addEventListener('click',()=>this.hide());
  }

  show() {
    document.getElementById('story-view').classList.remove('hidden');
    document.getElementById('comms-view').classList.add('hidden');
    document.querySelectorAll('.mode-tab').forEach((b,i)=>b.classList.toggle('active',i===0));
    document.querySelector('.comms-title').textContent='THE STORY';
  }
  hide() {
    document.getElementById('story-view').classList.add('hidden');
    document.getElementById('comms-view').classList.remove('hidden');
    document.querySelectorAll('.mode-tab').forEach((b,i)=>b.classList.toggle('active',i===1));
    document.querySelector('.comms-title').textContent='TALK TO ROBOTS';
  }

  load(key) {
    const ch = CHAPTERS[key];
    if (!ch) return;
    this.queue = [...ch.entries];
    this.chapterEl.textContent = ch.chapter;
    this.titleEl.textContent = ch.title;
    this.subEl.textContent = ch.sub;
    this.log.innerHTML = '';
    this.spokeOnce = false;
    this.playNext();
  }

  async playNext() {
    if (this.playing || !this.queue.length) return;
    this.playing = true;
    const e = this.queue.shift();
    const div = document.createElement('div');
    div.className = `story-entry entry-${e.t.toLowerCase()}`;
    const label = e.t === 'JETT' || e.t === 'JACK' || e.t === 'WILLOW' || e.t === 'RHYS'
      ? ROBOTS[e.t.toLowerCase()].name : e.t;
    const color = ROBOTS[e.t.toLowerCase()]?.color || '';
    div.style.setProperty('--entry-color', color);
    div.innerHTML = `<div class="entry-label">${label}</div><div class="entry-text"></div>`;
    const textEl = div.querySelector('.entry-text');
    this.log.appendChild(div);
    this.log.scrollTop = this.log.scrollHeight;

    if (e.t === 'CLUE') { this.addClue(e.id, e.text); }

    // typewriter effect
    for (let i=1;i<=e.text.length;i++) {
      textEl.textContent = e.text.slice(0,i);
      if (i%3===0) this.log.scrollTop = this.log.scrollHeight;
      await new Promise(r=>setTimeout(r, 9));
    }
    this.log.scrollTop = this.log.scrollHeight;

    // Story is read silently. Spoken dialogue lives in "Talk to Robots" so the
    // daily TTS quota is reserved for the player's own questions.
    this.playing = false;
    this.playNext();
  }

  addClue(id, text) {
    if (!id || this.clues.has(id)) return;
    this.clues.set(id, text);
    const d = document.createElement('div');
    d.className = 'journal-item';
    d.innerHTML = `<span class="ji-icon">▣</span><span class="ji-text"></span>`;
    d.querySelector('.ji-text').textContent = text;
    this.journal.appendChild(d);
    this.count.textContent = `${this.clues.size} / ${JOURNAL_TOTAL}`;
    this.state.onClue?.(this.clues.size);
    this.journal.scrollTop = this.journal.scrollHeight;
  }
}
