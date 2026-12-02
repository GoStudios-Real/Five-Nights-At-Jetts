// Achievements & session stats — persisted in localStorage.

const KEY_FNAJ = 'fnaj_achievements_v1';

export const ACHIEVEMENTS = {
  first_shift:  { name:'FIRST SHIFT',      desc:'Survive Night 1.' },
  night_owl:    { name:'NIGHT OWL',        desc:'Survive all five nights.' },
  door_guard:   { name:'DOOR GUARD',       desc:'Lock a door 10 times.' },
  watcher:      { name:'THE WATCHER',      desc:'Switch cameras 25 times.' },
  detective:    { name:'DETECTIVE',        desc:'Collect 6 case file clues.' },
  chatty:       { name:'CHATTY',           desc:'Talk to the robots 5 times.' },
  survivor:     { name:'SURVIVOR',         desc:'Survive a night with under 10% power.' },
  terminated:   { name:'TERMINATED',       desc:'Get caught by a robot.' },
};

export class Achievements {
  constructor() {
    this.data = this.load();
  }
  load() {
    try { return Object.assign({ unlocked:{}, stats:{ doors:0, cams:0, chats:0, nights:0, deaths:0 } }, JSON.parse(localStorage.getItem(KEY_FNAJ)||{})); }
    catch { return { unlocked:{}, stats:{ doors:0, cams:0, chats:0, nights:0, deaths:0 } }; }
  }
  save() { localStorage.setItem(KEY_FNAJ, JSON.stringify(this.data)); }
  has(id) { return !!this.data.unlocked[id]; }
  unlock(id) {
    if (this.has(id) || !ACHIEVEMENTS[id]) return null;
    this.data.unlocked[id] = Date.now();
    this.save();
    return ACHIEVEMENTS[id];
  }
  stat(k, n=1) { this.data.stats[k] = (this.data.stats[k]||0) + n; this.save(); }
}
