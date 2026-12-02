import { ROBOTS, ROBOT_IDS, CAMERAS, NIGHTS, MORNING_LINES, DEATH_LINES } from './game-data.js';
import { World } from './world.js';
import { Comms } from './comms.js';
import { FabricTools } from './fabric-tools.js';
import { sfx } from './sound.js';
import { StoryPanel } from './story-panel.js';
import { Achievements, ACHIEVEMENTS } from './achievements.js';

const SAVE_KEY = 'fnaj_save_v1';
const SET_KEY  = 'fnaj_settings_v1';
const $ = id => document.getElementById(id);

function load(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; } }
function store(key, val) { localStorage.setItem(key, JSON.stringify(val)); }

const state = {
  sessionId: 'sess_' + Math.random().toString(36).slice(2),
  settings: { quality:'1', shadow:60, scanlines:true, noise:true, master:80, jettVol:70,
              ambience:50, captions:true, autoSpeech:true, difficulty:'normal',
              personality:'balanced', chunk:180, uiscale:100, ...load(SET_KEY,{}) },
  night: 1, power: 100, seconds: 0, phase: 'title', activeCam: null,
  doors: { left:false, right:false }, robots: ROBOTS, nights: NIGHTS,
};

const world = new World($('scene'));
const comms = new Comms(state);
const fabric = new FabricTools(state);
const story = new StoryPanel(state, (id,text)=>comms.speak(text,id));
const ach = new Achievements();

function toast(a) {
  if (!a) return;
  $('toast-name').textContent = a.name;
  const t=$('toast'); t.classList.remove('hidden');
  clearTimeout(toast.timer); toast.timer=setTimeout(()=>t.classList.add('hidden'),2600);
}
function unlock(id){ toast(ach.unlock(id)); }
function renderAch() {
  const g=$('ach-grid'); g.innerHTML='';
  Object.entries(ACHIEVEMENTS).forEach(([id,a])=>{
    const d=document.createElement('div');
    const got=ach.has(id);
    d.className='ach-card'+(got?' unlocked':'');
    d.innerHTML=`<div class="ach-name">${got?'★':'☆'} ${a.name}</div><div class="ach-desc">${a.desc}</div>${got?`<div class="ach-date">UNLOCKED</div>`:''}`;
    g.appendChild(d);
  });
  const s=ach.data.stats;
  $('ach-stats').innerHTML=`<div class="ach-stat">NIGHTS <b>${s.nights||0}</b></div><div class="ach-stat">DOORS <b>${s.doors||0}</b></div><div class="ach-stat">CAMS <b>${s.cams||0}</b></div><div class="ach-stat">CHATS <b>${s.chats||0}</b></div><div class="ach-stat">DEATHS <b>${s.deaths||0}</b></div><div class="ach-stat">CLUES <b>${story.clues.size}</b></div>`;
  $('ach-footer').textContent=`${Object.keys(ach.data.unlocked).length} / ${Object.keys(ACHIEVEMENTS).length} ACHIEVEMENTS UNLOCKED`;
}
state.onChat=()=>{ ach.stat('chats'); if ((ach.data.stats.chats||0)>=5) unlock('chatty'); };
state.onClue=n=>{ if (n>=6) unlock('detective'); };
$('btn-achievements').addEventListener('click',()=>{ renderAch(); $('achievements-overlay').classList.remove('hidden'); });
$('achievements-close').addEventListener('click',()=>$('achievements-overlay').classList.add('hidden'));

// ---------- screens ----------
const SCREENS = ['title-screen','game-screen','morning-screen','settings-screen'];
function show(id) { SCREENS.forEach(s => $(s).classList.toggle('active', s===id)); }

// night picker on title
NIGHTS.forEach(n => {
  const b = document.createElement('button');
  b.className = 'night-btn'; b.dataset.night = n.n;
  b.textContent = `NIGHT ${n.n}`;
  b.addEventListener('click', () => {
    document.querySelectorAll('.night-btn').forEach(x=>x.classList.remove('selected'));
    b.classList.add('selected');
    startNight(n.n);
  });
  $('night-picker').appendChild(b);
});

// ---------- ambience ----------
let actx=null, drone=null;
function startAmbience() {
  try {
    actx = actx || new (window.AudioContext||window.webkitAudioContext)();
    if (drone) return;
    const o1=actx.createOscillator(), o2=actx.createOscillator();
    drone = actx.createGain();
    o1.type='sine'; o1.frequency.value=48;
    o2.type='sawtooth'; o2.frequency.value=48.6;
    drone.gain.value = state.settings.ambience/100*.018;
    const f=actx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=160;
    o1.connect(f); o2.connect(f); f.connect(drone); drone.connect(actx.destination);
    o1.start(); o2.start();
  } catch {}
}
function ambienceVol() { if (drone && actx) drone.gain.value = state.settings.ambience/100*.018; }

// ---------- night flow ----------
function startNight(n) {
  state.night = n;
  state.power = 100;
  state.lowWarned = false;
  state.seconds = 0;
  state.phase = 'game';
  state.doors = { left:false, right:false };
  show('game-screen');
  world.setDoor('left',false); world.setDoor('right',false);
  world.setCamera(null);
  state.activeCam = null;
  world.night = n; world.difficulty = state.settings.difficulty;
  updateCamButtons();
  updateHUD();
  setTimeout(() => { world.resize(); }, 60);
  world.start(n);
  startAmbience();
  $('death-screen').classList.add('hidden');
  $('pause-menu').classList.add('hidden');

  if (n===1 && !sessionStorage.getItem('fnaj_briefed')) {
    state.phase='briefing';
    $('briefing').classList.remove('hidden');
    world.stop();
  }

  story.load(n);
  comms.system(`NIGHT ${n} — ${NIGHTS[n-1].name}. ${NIGHTS[n-1].note}`);
  // automatic greetings are text-only so player-initiated chat keeps the voice quota
  const opener = n===1 ? ['jett','Hello there! I am Jett, your personal robotic assistant. Welcome to the facility!']
    : n===3 ? ['jett','I detected another signal. That is strange.']
    : n===5 ? ['rhys','You came back. I knew you would. Bad news: I am bored. Good news: I have ideas.']
    : null;
  if (opener) {
    comms.histories[opener[0]].push({role:'system',content:`${ROBOTS[opener[0]].name}: "${opener[1]}"`});
    if (comms.active===opener[0]) comms.render();
  }
  saveGame();
}

function updateHUD() {
  const elapsed = state.seconds;
  const cfg = NIGHTS[state.night-1];
  const progress = Math.min(1, elapsed/cfg.duration);
  const gameHour = 12 + progress*6; // midnight to 6 AM
  const hours = Math.floor(gameHour);
  const mins = Math.floor((gameHour-hours)*60);
  const h12 = hours%12 || 12;
  $('hud-night').textContent = state.night;
  $('hud-time').textContent = `${h12}:${String(mins).padStart(2,'0')} ${hours>=12?'AM':'PM'}`;
  $('hud-power').textContent = `${Math.max(0,Math.floor(state.power))}%`;
  const fill = $('power-fill');
  fill.style.width = `${Math.max(0,state.power)}%`;
  fill.classList.toggle('low', state.power<25);
  ['left','right'].forEach(side => {
    const el = $(side==='left'?'left-state':'right-state');
    el.textContent = state.doors[side] ? 'LOCKED' : 'OPEN';
    $(side==='left'?'door-left':'door-right').classList.toggle('locked', state.doors[side]);
  });
}

function setCamera(index) {
  if (index!==state.activeCam) { sfx.click(); ach.stat('cams'); if ((ach.data.stats.cams||0)>=25) unlock('watcher'); }
  state.activeCam = index;
  world.setCamera(index);
  updateCamButtons();
  if (index === null) {
    $('camera-view').classList.add('hidden');
  } else {
    $('camera-view').classList.remove('hidden');
    $('cam-name').textContent = CAMERAS[index].name;
    updateCamOccupants();
  }
  drain(2);
}
function updateCamButtons() {
  document.querySelectorAll('.cam-btn').forEach((b,i) => {
    b.classList.toggle('active', i===state.activeCam);
    const occupied = Object.values(world.robots).some(r => world.isRobotInCamera(i,r));
    b.classList.toggle('online', !occupied);
    b.classList.toggle('dead', occupied);
  });
}
function updateCamOccupants() {
  if (state.activeCam === null) return;
  const found = Object.values(world.robots).filter(r => world.isRobotInCamera(state.activeCam,r));
  $('cam-occupant').textContent = found.length
    ? found.map(r=>ROBOTS[r.id].name).join(' + ') + ' DETECTED'
    : 'NO SIGNALS';
  $('cam-status').textContent = Math.random()<.04 ? 'SIGNAL DEGRADED' : 'SIGNAL STABLE';
}

function drain(amount) {
  if (state.phase!=='game') return;
  state.power = Math.max(0, state.power - amount);
  updateHUD();
  if (state.power<=0) kill('power');
}

function toggleDoor(side) {
  if (state.phase!=='game') return;
  state.doors[side] = !state.doors[side];
  world.setDoor(side, state.doors[side]);
  sfx.door();
  ach.stat('doors'); if ((ach.data.stats.doors||0)>=10) unlock('door_guard');
  drain(3);
  const who = side==='left' ? 'JACK' : 'WILLOW';
  if (state.doors[side] && Math.random()<.5) comms.poke(who.toLowerCase(), 'I heard that. The door is closed.');
}

function kill(cause) {
  if (state.phase!=='game') return;
  state.phase='dead';
  ach.stat('deaths'); unlock('terminated');
  sfx.death();
  world.stop();
  comms.stopSpeech();
  document.exitPointerLock?.();
  $('death-title').textContent = cause==='power' ? 'POWER FAILURE' : 'TERMINATED';
  $('death-line').textContent = cause==='power'
    ? 'The lights go out. Something walks the dark corridor in silence. JETT: "You should have watched the power meter."'
    : (DEATH_LINES[cause] || 'Something found you in the dark.');
  // No jumpscares — go straight to the death card.
  $('death-screen').classList.remove('hidden');
}

function morning() {
  state.phase='morning';
  sfx.morning();
  ach.stat('nights');
  unlock(state.night===1?'first_shift':null);
  if (state.night>=5) unlock('night_owl');
  if (state.power<10) unlock('survivor');
  world.stop();
  document.exitPointerLock?.();
  $('morning-title').textContent = `NIGHT ${state.night} COMPLETE`;
  $('morning-text').textContent = `06:00 AM. The facility powers down for the day. ${NIGHTS[state.night-1].note}`;
  $('morning-jett').textContent = MORNING_LINES[state.night];
  $('btn-next-night').textContent = state.night<5 ? `NIGHT ${state.night+1}` : 'PLAY AGAIN';
  show('morning-screen');
  store(SAVE_KEY, { night: Math.min(5,state.night+1), cleared: state.night });
}

function saveGame() { store(SAVE_KEY, { night:state.night, cleared:state.night-1, power:state.power }); }
function loadGame() { return load(SAVE_KEY, null); }

// ---------- input ----------
window.addEventListener('keydown', e => {
  if (e.target.tagName==='INPUT' && e.key!=='Escape') return;
  if (state.phase==='briefing') return;
  if (state.phase==='interface') {
    if (e.key==='Escape' || e.key==='m' || e.key==='t') {
      fabric.close(); state.phase='game'; world.start(state.night);
    }
    return;
  }
  const k = e.key.toLowerCase();
  if (k>='1' && k<='5') { setCamera(Number(k)-1); return; }
  if (k==='0' || k==='q') { setCamera(null); return; }
  if (k==='a') { toggleDoor('left'); return; }
  if (k==='d') { toggleDoor('right'); return; }
  if (k==='m' && state.phase==='game') { openInterface('map'); return; }
  if (k==='t' && state.phase==='game') { openInterface('terminal'); return; }
  if (k==='tab') { e.preventDefault(); $('comms-panel').classList.toggle('collapsed'); return; }
  if (k==='escape') {
    if (!$('tool-overlay').classList.contains('hidden')) { closeInterface(); return; }
    if (state.phase==='game') { pause(); } else if (!$('pause-menu').classList.contains('hidden')) resume();
  }
});

// camera buttons
CAMERAS.forEach((c,i) => {
  const b=document.createElement('button');
  b.className='cam-btn'; b.textContent=`${i+1} ${c.label}`;
  b.addEventListener('click',()=>setCamera(i));
  $('cam-buttons').appendChild(b);
});

function openInterface(type) {
  state.robotPositions = Object.fromEntries(Object.entries(world.robots).map(([id,r])=>[id,[r.group.position.x,r.group.position.z]]));
  state.phase='interface';
  world.stop();
  fabric.open(type);
}
function closeInterface() {
  fabric.close();
  if (state.phase==='interface') { state.phase='game'; world.start(state.night); }
}
function pause() { state.phase='paused'; world.stop(); $('pause-menu').classList.remove('hidden'); }
function resume() { state.phase='game'; $('pause-menu').classList.add('hidden'); world.start(); }

const ROSTER_INFO = {
  jett:   ['THE ADMINISTRATOR','Damaged face. Glowing red eyes. A screen on his chest that says "ONLINE". He helped build this place — or so he says.'],
  jack:   ['SECURITY UNIT','Heavy industrial frame, amber optics, crowbar in hand. He was the first to notice that Jett was not alone.'],
  willow: ['SURGEON UNIT','White-and-teal chassis, soft blue eyes. She performed the procedures that kept the staff "safe". Ask her about them.'],
  rhys:   ['ENTERTAINMENT UNIT','Sleek black shell, cyan eyes. He thinks the night shift is a game. He might be right.'],
};
Object.entries(ROBOTS).forEach(([id,r]) => {
  const card=document.createElement('div');
  card.className='roster-card'; card.style.setProperty('--rc',r.color);
  card.innerHTML=`<div class="roster-portrait"></div><h3>${r.name}</h3>
    <div class="role">${ROSTER_INFO[id][0]}</div><p>${ROSTER_INFO[id][1]}</p>`;
  $('roster-grid').appendChild(card);
});
$('btn-roster').addEventListener('click',()=>$('roster-overlay').classList.remove('hidden'));
$('roster-close').addEventListener('click',()=>$('roster-overlay').classList.add('hidden'));
$('tool-close').addEventListener('click',closeInterface);
$('btn-briefing-close').addEventListener('click',()=>{
  $('briefing').classList.add('hidden');
  sessionStorage.setItem('fnaj_briefed','1');
  state.phase='game'; world.start(state.night);
});
$('btn-map').addEventListener('click',()=>{ if (state.phase==='game') openInterface('map'); });
$('btn-terminal').addEventListener('click',()=>{ if (state.phase==='game') openInterface('terminal'); });
$('btn-new').addEventListener('click',()=>startNight(1));
$('btn-continue').addEventListener('click',()=>{ const s=loadGame(); if(s) startNight(s.night||1); else comms.system('No save data found. Start a new shift.'); });
$('btn-resume').addEventListener('click',resume);
$('btn-save').addEventListener('click',saveGame);
$('btn-quit').addEventListener('click',()=>{ world.stop(); state.phase='title'; show('title-screen'); });
$('btn-retry').addEventListener('click',()=>startNight(state.night));
$('btn-death-title').addEventListener('click',()=>{ state.phase='title'; show('title-screen'); });
$('btn-next-night').addEventListener('click',()=>startNight(state.night<5?state.night+1:1));
$('btn-morning-title').addEventListener('click',()=>{ state.phase='title'; show('title-screen'); });

// ---------- world callbacks ----------
world.onKill = id => kill(id);
world.moveCallback = (id,node) => {
  updateCamButtons();
  if (state.activeCam!==null) updateCamOccupants();
  // robots occasionally radio in
  if (Math.random()<.14 && !comms.busy) {
    const lines = {
      jett:['I am always watching the facility systems.','Do not worry — I am sure it is nothing. Probably.','...I detected another signal. That is strange.'],
      jack:['Lock the door. Now.','I heard servos in the east hall.','Do not trust the pretty one.'],
      willow:['Your pulse is elevated. That is understandable.','The procedure was... incomplete.','If you see me on a camera, do not open the door. Please.'],
      rhys:['Relax! It is not like I am going to crawl through the vents.','You should see your face right now.','Bad news: I am bored. Good news: I have ideas.'],
    };
    const arr=lines[id]; const line=arr[Math.floor(Math.random()*arr.length)];
    // radio chatter is text-only — no TTS call, so it cannot drain the voice quota
    sfx.robot();
    comms.histories[id].push({role:'system',content:`${ROBOTS[id].name}: "${line}"`});
    if (id===comms.active) comms.render();
    comms.markHostile(id,true);
  }
};

// ---------- game loop ----------
let last=performance.now();
function tick(now) {
  const dt=Math.min(.05,(now-last)/1000); last=now;
  if (state.phase==='game') {
    state.seconds += dt;
    const cfg=NIGHTS[state.night-1];
    state.power -= dt * 100/(cfg.duration*1.35) * (state.settings.difficulty==='hard'?1.2:state.settings.difficulty==='easy'?.75:1);
    // robot hostility grows through the night, faster on later nights
    Object.values(world.robots).forEach(r => {
      r.hostility = Math.min(1, r.hostility + dt*cfg.rate*(r.id==='jack'?1.2:1));
    });
    if (state.seconds>=cfg.duration) morning();
    updateHUD();
    // proximity warning
    const threat = Object.values(world.robots).find(r =>
      Math.hypot(r.group.position.x-5.5, r.group.position.z+5) < 5.5 && r.hostility>.28);
    const warn = $('threat-warning');
    if (threat) {
      warn.classList.remove('hidden');
      $('threat-text').textContent = `${ROBOTS[threat.id].name} IS OUTSIDE — ${threat.group.position.x<5.5?'LEFT':'RIGHT'} DOOR ${state.doors[threat.group.position.x<5.5?'left':'right']?'LOCKED':'OPEN'}`;
      if (state.activeCam===null && !state.warnBeep) { state.warnBeep=true; sfx.alert(); }
    } else { warn.classList.add('hidden'); state.warnBeep=false; }

    if (state.power<20 && !state.lowWarned) { state.lowWarned=true; sfx.lowPower(); }
    if (state.power>30) state.lowWarned=false;
    if (state.activeCam!==null && Math.floor(now/700)!==Math.floor((now-dt*1000)/700)) updateCamOccupants();
    if (state.power<20 && Math.random()<.002) $('camera-view').classList.add('glitch');
    else $('camera-view').classList.remove('glitch');
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

// ---------- settings ----------
function openSettings() {
  const s=state.settings;
  $('set-quality').value=s.quality; $('set-shadow').value=s.shadow;
  $('set-scanlines').checked=s.scanlines; $('set-noise').checked=s.noise;
  $('set-uiscale').value=s.uiscale||100;
  $('set-master').value=s.master; $('set-jett-vol').value=s.jettVol;
  $('set-ambience').value=s.ambience; $('set-captions').checked=s.captions;
  $('set-auto-speech').checked=s.autoSpeech; $('set-difficulty').value=s.difficulty;
  $('set-personality').value=s.personality; $('set-chunk').value=s.chunk;
  show('settings-screen');
}
$('btn-settings').addEventListener('click',openSettings);
$('btn-pause-settings').addEventListener('click',openSettings);
$('settings-close').addEventListener('click',()=>show(state.phase==='paused'?'game-screen':'title-screen'));
$('settings-save').addEventListener('click',()=>{
  const s=state.settings;
  s.quality=$('set-quality').value; s.shadow=Number($('set-shadow').value);
  s.scanlines=$('set-scanlines').checked; s.noise=$('set-noise').checked;
  s.uiscale=Number($('set-uiscale').value);
  s.master=Number($('set-master').value); s.jettVol=Number($('set-jett-vol').value);
  s.ambience=Number($('set-ambience').value); s.captions=$('set-captions').checked;
  s.autoSpeech=$('set-auto-speech').checked; s.difficulty=$('set-difficulty').value;
  s.personality=$('set-personality').value; s.chunk=Number($('set-chunk').value);
  store(SET_KEY,s);
  comms.autoSpeech=s.autoSpeech; comms.volume=s.jettVol/100;
  $('volume-slider').value=s.jettVol; $('auto-speech').checked=s.autoSpeech;
  ambienceVol();
  world.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, Number(s.quality)||1));
  world.resize();
  applyVisual();
  show(state.phase==='paused'?'game-screen':'title-screen');
});
$('btn-clear-history').addEventListener('click',()=>comms.clearAll());

function applyVisual() {
  document.body.classList.toggle('no-scanlines',!state.settings.scanlines);
  document.body.classList.toggle('no-noise',!state.settings.noise);
  document.documentElement.style.fontSize = `calc(clamp(11px,1.05vw + 3px,17px) * ${(state.settings.uiscale||100)/100})`;
  world.resize();
}
const st=document.createElement('style');
st.textContent='.no-scanlines .scanlines{display:none}.no-noise .noise{display:none}#camera-view.glitch{filter:invert(.08) hue-rotate(15deg)}';
document.head.appendChild(st);
applyVisual();
comms.volume=state.settings.jettVol/100;
$('volume-slider').value=state.settings.jettVol;
comms.autoSpeech=state.settings.autoSpeech;
$('auto-speech').checked=state.settings.autoSpeech;

world.setCamera(null);
story.load('prologue');
window.JETT_GAME = { state, world, comms, fabric, story, setCamera, toggleDoor, startNight, kill };
