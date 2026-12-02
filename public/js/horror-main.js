import { CAMERAS, ROBOTS, NIGHTS, CUTSCENES, POWER_CUT_LINES } from './game-data.js';
import { HorrorGame } from './horror.js';
import { Jumpscare3D, Menu3D } from './effects3d.js';
import { sfx } from './sound.js';
import { Cutscene3D } from './cutscene.js';

const $=id=>document.getElementById(id);
const SAVE='fnaj_horror_save_v1', SET='fnaj_horror_set_v1';
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch{return d}};
const store=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const settings={quality:'1',scanlines:true,noise:true,ui:100,sens:100,touch:true,diff:'normal',shake:true,vol:80,...load(SET,{})};

const state={sessionId:'s_'+Math.random().toString(36).slice(2),night:1,phase:'menu',settings,power:100,seconds:0};
const game=new HorrorGame($('scene'));
const jumpscare=new Jumpscare3D($('app'));
const menu3d=new Menu3D($('menu-3d'));
const cutscene=new Cutscene3D($('cutscene-3d'));


let cutTimers=[];
function playCutscene(n,done){
  const lines=CUTSCENES[n]||CUTSCENES[1];
  $('cut-night').textContent=`NIGHT ${n}`;
  $('cut-title').textContent=NIGHTS[n-1].name;
  $('cutscene').classList.remove('hidden');
  cutscene.start();
  state.phase='cutscene';
  const el=$('cut-line');el.textContent='';
  cutTimers=[];
  lines.forEach((line,i)=>{
    cutTimers.push(setTimeout(()=>{
      el.textContent=line.text;
      el.classList.toggle('robot',line.t!=='NARRATION');
      sfx.click();
    },i*3000));
  });
  cutTimers.push(setTimeout(()=>{endCutscene();done();},lines.length*3000+800));
}
function endCutscene(){
  cutTimers.forEach(t=>clearTimeout(t));cutTimers=[];
  cutscene.stop();$('cutscene').classList.add('hidden');
}
$('cut-skip').addEventListener('click',()=>{endCutscene();if(state.pendingNight)startNight(state.pendingNight,true);});

function show(id){['menu-screen','game-screen','morning-screen','settings-screen'].forEach(s=>$(s).classList.toggle('active',s===id));}
function applySettings(){
  document.body.classList.toggle('no-scanlines',!settings.scanlines);
  document.body.classList.toggle('no-noise',!settings.noise);
  document.documentElement.style.fontSize=`calc(clamp(11px,1vw + 4px,18px) * ${settings.ui/100})`;
  game.renderer.setPixelRatio(Math.min(devicePixelRatio||1,Number(settings.quality)));
}
const st=document.createElement('style');st.textContent='.no-scanlines .scanlines{display:none}.no-noise .noise{display:none}';document.head.appendChild(st);
applySettings();
document.body.classList.toggle('no-touch',!settings.touch);

// night picker
NIGHTS.forEach(n=>{const b=document.createElement('button');b.className='night-btn';b.textContent='NIGHT '+n.n;
  b.addEventListener('click',()=>startNight(n.n));$('night-picker').appendChild(b);});

// roster
Object.entries(ROBOTS).forEach(([id,r])=>{const d=document.createElement('div');d.className='roster-card';d.style.setProperty('--rc',r.color);
  d.innerHTML=`<div class="roster-face"></div><h3>${r.name}</h3><p>${r.desc}</p>`;$('roster-grid').appendChild(d);});
$('btn-roster').addEventListener('click',()=>$('roster-modal').classList.remove('hidden'));
$('roster-close').addEventListener('click',()=>$('roster-modal').classList.add('hidden'));

// status
(async()=>{
  const cfg=window.FNAJ_CONFIG||{};
  if(cfg.static){$('ai-badge').textContent='◉ GITHUB PAGES DEMO — LIVE AI IN WINDOWS APP';return;}
  try{const d=await(await fetch('/api/status')).json();$('ai-badge').textContent=`◉ LIVE AI — ${d.chatModel} · 4 ROBOTS`;}
  catch{$('ai-badge').textContent='◉ FACILITY NETWORK ERROR';}
})();

function startNight(n,skipCut){
  state.night=n;state.power=100;state.seconds=0;state.powerCut=false;
  $('death-modal').classList.add('hidden');$('pause-modal').classList.add('hidden');
  $('hud-night').textContent=n;
  store(SAVE,{night:n});
  if(skipCut){beginNight(n);return;}
  state.pendingNight=n;
  playCutscene(n,()=>beginNight(n));
}
function beginNight(n){
  state.pendingNight=null;
  state.phase='game';
  show('game-screen');
  setTimeout(()=>{game.resize();game.start(n);},50);
  sfx.click();
}
function resetNight(){ jumpscare.stop();state.powerCut=false;startNight(state.night,true); }

// death with 3D jumpscare then reset
game.onCatch=id=>{
  if(state.phase!=='game')return;
  state.phase='dead';game.stop();sfx.death();
  $('death-title').textContent='TERMINATED';
  $('death-line').textContent=`${ROBOTS[id].name} found you. The shift restarts from the office.`;
  jumpscare.play(ROBOTS[id].eye);
  setTimeout(()=>{jumpscare.stop();resetNight();},2200);
};
game.onInteract=msg=>{
  const e=$('interact');
  if(msg){$('interact-label').textContent=msg;e.classList.remove('hidden');setTimeout(()=>e.classList.add('hidden'),1500);}
  const camOn=game.camMode!==null;
  if(camOn)$('interact').classList.add('hidden');
  $('cam-ui').classList.toggle('hidden',!camOn);
  if(camOn)$('cam-name').textContent=`CAM 0${game.camMode+1} — ${CAMERAS[game.camMode].label}`;
};
// wire world interaction prompt
const origUpdate=game.update.bind(game);
game.update=dt=>{
  origUpdate(dt);
  const el=$('interact');
  if(game.near&&game.camMode===null){el.classList.remove('hidden');$('interact-label').textContent=game.near.label;}
  else if(!game.onInteractMsg)el.classList.add('hidden');
  // warning
  const danger=Object.values(game.robots).some(r=>r.group.position.distanceTo(game.pos)<4);
  $('warning').classList.toggle('hidden',!danger);
  // camera UI
  const cam=game.camMode!==null;
  $('cam-ui').classList.toggle('hidden',!cam);
  if(cam)$('cam-name').textContent=`CAM 0${game.camMode+1} — ${CAMERAS[game.camMode].label}`;
};

// HUD loop
let last=performance.now();
function tick(now){const dt=Math.min(.05,(now-last)/1000);last=now;
  if(state.phase==='game'){
    state.seconds+=dt;
    const cfg=NIGHTS[state.night-1];
    state.power-=dt*100/(cfg.duration*1.5)*(settings.diff==='hard'?1.3:settings.diff==='easy'?.7:1);
    state.power=Math.max(0,state.power);
    const progress=Math.min(1,state.seconds/cfg.duration),h=12+progress*6;
    const hh=Math.floor(h)||12,mm=Math.floor((h-Math.floor(h))*60);
    $('hud-time').textContent=`${hh%12||12}:${String(mm).padStart(2,'0')} ${hh>=12?'AM':'PM'}`;
    $('hud-power').textContent=Math.floor(state.power)+'%';
    const f=$('power-fill');f.style.width=state.power+'%';f.classList.toggle('low',state.power<20);
    game.hostility=Math.min(1,game.hostility+dt*cfg.rate*.16);
    if(state.power<=0&&!state.powerCut)powerCutScene();
    // horror audio: heartbeat, footsteps, whispers, static
    const nearest=Math.min(...Object.values(game.robots).map(r=>r.group.position.distanceTo(game.pos)));
    if(nearest<6&&state.phase==='game'&&(!state.nextBeat||now>state.nextBeat)){
      sfx.heartbeat();state.nextBeat=now+Math.max(350,900-nearest*100);
      if(!state.warnShown){sfx.whisper();state.warnShown=true;}
    }
    if(nearest>=7)state.warnShown=false;
    if(Math.random()<dt*.012)sfx.whisper();
    if(Math.random()<dt*.02)sfx.static();
    if(Math.random()<dt*.05)sfx.footstep();

    if(state.seconds>=cfg.duration&&!state.powerCut)morning(false);
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

function powerCutScene(){
  state.powerCut=true;
  state.phase='powercut';
  game.stop();
  // show the blackout lines, then a robot reaches you
  const warn=$('warning');
  warn.textContent='POWER FAILURE — THEY ARE COMING';warn.classList.remove('hidden');
  let i=0;
  const step=()=>{
    if(i<POWER_CUT_LINES.length){
      $('death-line').textContent=POWER_CUT_LINES[i];
      $('death-title').textContent='BLACKOUT';
      i++;setTimeout(step,900);
    } else {
      warn.classList.add('hidden');
      const victim=Object.keys(ROBOTS)[Math.floor(Math.random()*4)];
      state.powerCut=false;
      state.phase='game';
      game.onCatch(victim);
    }
  };
  step();
}

function morning(failed){
  state.phase='morning';game.stop();jumpscare.stop();
  $('morning-title').textContent=failed?'POWER FAILURE':'NIGHT '+state.night+' COMPLETE';
  $('morning-text').textContent=failed?'The lights went out. You barely made it back to the office.':'06:00 AM. The facility powers down for the day. '+NIGHTS[state.night-1].note;
  $('btn-next').textContent=state.night<5?'NIGHT '+(state.night+1):'PLAY AGAIN';
  show('morning-screen');sfx.morning();
  store(SAVE,{night:Math.min(5,state.night+1)});
}

// inputs
addEventListener('keydown',e=>{
  if(state.phase!=='game')return;
  const k=e.key.toLowerCase();
  if(k==='f'){game.flash.visible=!game.flash.visible;game.onInteract(game.flash.visible?'FLASHLIGHT ON':'FLASHLIGHT OFF');}
  if(k==='t')openTool('terminal');
  if(k==='m')openTool('map');
  if(k==='escape'){if(game.camMode!==null)game.exitCamera();else if(!$('tool-modal').classList.contains('hidden'))closeTool();else pause();}
});
function pause(){state.phase='paused';game.stop();$('pause-modal').classList.remove('hidden');}
function resume(){state.phase='game';$('pause-modal').classList.add('hidden');game.start(state.night);}
$('btn-resume').addEventListener('click',resume);
$('btn-save').addEventListener('click',()=>{store(SAVE,{night:state.night});sfx.click();});
$('btn-quit').addEventListener('click',()=>{game.stop();state.phase='menu';$('pause-modal').classList.add('hidden');show('menu-screen');});
$('btn-pause').addEventListener('click',pause);
$('btn-new').addEventListener('click',()=>startNight(1));
$('btn-continue').addEventListener('click',()=>{const s=load(SAVE,null);startNight(s?.night||1);});
$('btn-retry').addEventListener('click',resetNight);
$('btn-death-menu').addEventListener('click',()=>{jumpscare.stop();state.phase='menu';show('menu-screen');});
$('btn-next').addEventListener('click',()=>startNight(state.night<5?state.night+1:1));
$('btn-morning-menu').addEventListener('click',()=>{state.phase='menu';show('menu-screen');});

// 3D-styled tools using Fabric (works on desktop & touch)
const fabricCanvas=new fabric.Canvas('fabric-canvas',{width:900,height:540,backgroundColor:'#050b0d'});
let anims=[];
function clearTool(){anims.forEach(a=>cancelAnimationFrame(a));anims=[];fabricCanvas.clear();}
function fitCanvas(){
  const c=$('fabric-canvas'),frame=$('tool-modal').querySelector('.tool-frame');
  const availW=frame.clientWidth-2,availH=Math.max(200,frame.clientHeight-90);
  const s=Math.min(availW/900,availH/540,1);
  c.style.width=(900*s)+'px';c.style.height=(540*s)+'px';
}
function openTool(type){
  if(state.phase!=='game')return;
  state.phase='tool';game.stop();clearTool();
  $('tool-title').textContent=type==='terminal'?'SECURITY TERMINAL // HALCYON OS':'FACILITY CAMERA MAP';
  $('tool-modal').classList.remove('hidden');
  if(type==='terminal')buildTerminal();else buildMap();
  setTimeout(()=>{fitCanvas();fabricCanvas.requestRenderAll();},50);
}
addEventListener('resize',()=>{if(!$('tool-modal').classList.contains('hidden'))fitCanvas();});
function closeTool(){clearTool();$('tool-modal').classList.add('hidden');if(state.phase==='tool'){state.phase='game';game.start(state.night);}}
const originalViewCamera=game.viewCamera.bind(game);
game.viewCamera=i=>{sfx.camera();originalViewCamera(i);};
const originalExitCamera=game.exitCamera.bind(game);
game.exitCamera=()=>{sfx.click();originalExitCamera();};
$('tool-close').addEventListener('click',closeTool);
$('btn-terminal').addEventListener('click',()=>openTool('terminal'));
$('btn-map').addEventListener('click',()=>openTool('map'));

function txt(t,o={}){return new fabric.Text(t,{fontFamily:'Share Tech Mono, monospace',fill:'#4ff0d0',fontSize:16,...o});}
function panel(x,y,w,h,f='#08171a',s='#2c6a67'){return new fabric.Rect({left:x,top:y,width:w,height:h,fill:f,stroke:s,strokeWidth:2,rx:3,ry:3});}
function buildTerminal(){
  $('tool-foot').textContent='"Every system in this facility is watching you. Including me." — Jett';
  fabricCanvas.add(panel(10,10,880,520,'#020607','#12332f'));
  ['HALCYON OS v2.7 // SECURITY TERMINAL','> camera_feed.dll ......... OK','> robot_units ............. 4 / 4',
   '  JETT ONLINE  JACK ONLINE  WILLOW ONLINE  RHYS ONLINE','> loading incident archive . 3 FRAGMENTS','',
   'JETT: Hello there! I am always watching the facility systems.',
   'JACK: Lock the doors. Do not trust the pretty one.',
   'WILLOW: If you see me on a camera, do not open the door. Please.',
   'RHYS: Relax! It is not like I am going to crawl through the vents.','','> _'].forEach((l,i)=>
    fabricCanvas.add(txt(l,{left:35,top:35+i*36,fontSize:15,fill:l.startsWith('JETT')?'#ff5a50':l.startsWith('JACK')?'#ffb43b':l.startsWith('WILLOW')?'#5ab8ff':l.startsWith('RHYS')?'#4ff0d0':'#4ff0d0'})));
  const beam=new fabric.Rect({left:0,top:0,width:900,height:5,fill:'rgba(79,240,208,.25)',selectable:false});fabricCanvas.add(beam);
  let y=0;const f=()=>{y=(y+3)%540;beam.set({top:y});fabricCanvas.requestRenderAll();anims.push(requestAnimationFrame(f));};anims.push(requestAnimationFrame(f));
}
function buildMap(){
  $('tool-foot').textContent='Blueprint map — click a room to switch to that camera';
  fabricCanvas.backgroundColor='#071014';
  for(let x=0;x<900;x+=25)fabricCanvas.add(new fabric.Line([x,0,x,540],{stroke:'rgba(60,120,130,.1)',strokeWidth:1,selectable:false}));
  for(let y=0;y<540;y+=25)fabricCanvas.add(new fabric.Line([0,y,900,y],{stroke:'rgba(60,120,130,.1)',strokeWidth:1,selectable:false}));
  fabricCanvas.add(txt('HALCYON RESEARCH ANNEX // CAMERA NETWORK',{left:28,top:20,fontSize:17,fill:'#7fe8d2'}));
  const rooms=[['CAM 01','RECEPTION',90,90,200,130],['CAM 02','SECURITY',350,90,200,130],['CAM 03','LABORATORY',610,90,200,130],['CAM 04','CORRIDORS',120,280,280,150],['CAM 05','THE VAULT',480,280,300,150]];
  rooms.forEach(([cam,name,x,y,w,h],i)=>{
    fabricCanvas.add(panel(x,y,w,h));
    fabricCanvas.add(new fabric.Rect({left:x,top:y,width:w,height:24,fill:'rgba(44,106,103,.35)',selectable:false}));
    fabricCanvas.add(txt(cam,{left:x+10,top:y+4,fontSize:13,fill:'#8fe8d8'}));
    const l=txt(name,{left:x+12,top:y+44,fontSize:20,fill:'#cfe3df'});
    l.on('selected',()=>{closeTool();game.viewCamera(i);});fabricCanvas.add(l);
    fabricCanvas.add(txt('STATUS: ONLINE',{left:x+12,top:y+82,fontSize:11,fill:'#3d9c8b'}));
  });
  [[290,155,350,155],[550,155,610,155],[220,220,220,280],[630,220,630,280]].forEach(([a,b,c,d])=>
    fabricCanvas.add(new fabric.Line([a,b,c,d],{stroke:'#2c6a67',strokeWidth:5,selectable:false})));
  fabricCanvas.add(panel(360,470,180,55,'#1a0d0d','#8b1e18'));
  const you=txt('◉ YOU ARE HERE // OFFICE',{left:374,top:486,fontSize:14,fill:'#ff5a50'});fabricCanvas.add(you);
  let ot=0;const yo=()=>{you.set({opacity:.4+Math.abs(Math.sin(ot+=.06))*.6});fabricCanvas.requestRenderAll();anims.push(requestAnimationFrame(yo));};anims.push(requestAnimationFrame(yo));
}

// ===== virtual joystick — works with touch AND mouse =====
$('touch-interact').addEventListener('pointerdown',e=>{e.preventDefault();if(game.near&&state.phase==='game')game.near.action();});
$('touch-run').addEventListener('pointerdown',e=>{e.preventDefault();game.keys['shift']=true;});
['pointerup','pointercancel','pointerleave'].forEach(ev=>$('touch-run').addEventListener(ev,()=>{game.keys['shift']=false;}));

const pad=$('touch-pad'),stick=$('stick');
let padPointer=null;
function moveStick(clientX,clientY){
  const r=pad.getBoundingClientRect();
  let x=(clientX-r.left-r.width/2)/(r.width/2),y=(clientY-r.top-r.height/2)/(r.height/2);
  const d=Math.hypot(x,y);if(d>1){x/=d;y/=d;}
  game.touch.move.x=x;game.touch.move.y=-y; // up = forward
  stick.style.left=`${50+x*38}%`;stick.style.top=`${50+y*38}%`;
}
function resetStick(){padPointer=null;game.touch.move.x=0;game.touch.move.y=0;stick.style.left='50%';stick.style.top='50%';}
pad.addEventListener('pointerdown',e=>{e.preventDefault();padPointer=e.pointerId;pad.setPointerCapture(e.pointerId);moveStick(e.clientX,e.clientY);});
pad.addEventListener('pointermove',e=>{if(e.pointerId===padPointer){e.preventDefault();moveStick(e.clientX,e.clientY);}});
['pointerup','pointercancel'].forEach(ev=>pad.addEventListener(ev,e=>{if(e.pointerId===padPointer)resetStick();}));

// right-side look pad: drag to turn the camera
let lookPointer=null,lookLast=null;
const lookPad=$('look-pad');
lookPad.addEventListener('pointerdown',e=>{e.preventDefault();lookPointer=e.pointerId;lookLast={x:e.clientX,y:e.clientY};lookPad.setPointerCapture(e.pointerId);});
lookPad.addEventListener('pointermove',e=>{
  if(e.pointerId!==lookPointer||!lookLast||state.phase!=='game')return;
  e.preventDefault();
  game.yaw-=(e.clientX-lookLast.x)*.006;
  game.pitch=Math.max(-1.2,Math.min(1.2,game.pitch-(e.clientY-lookLast.y)*.006));
  lookLast={x:e.clientX,y:e.clientY};
});
['pointerup','pointercancel'].forEach(ev=>lookPad.addEventListener(ev,e=>{if(e.pointerId===lookPointer){lookPointer=null;lookLast=null;}}));

// settings
$('btn-settings').addEventListener('click',()=>{
  $('set-quality').value=settings.quality;$('set-scanlines').checked=settings.scanlines;$('set-noise').checked=settings.noise;
  $('set-ui').value=settings.ui;$('set-sens').value=settings.sens;$('set-touch').checked=settings.touch;
  $('set-diff').value=settings.diff;$('set-shake').checked=settings.shake;$('set-vol').value=settings.vol;
  show('settings-screen');
});
$('settings-close').addEventListener('click',()=>show(state.phase==='paused'?'game-screen':'menu-screen'));
$('settings-save').addEventListener('click',()=>{
  settings.quality=$('set-quality').value;settings.scanlines=$('set-scanlines').checked;settings.noise=$('set-noise').checked;
  settings.ui=+$('set-ui').value;settings.sens=+$('set-sens').value;settings.touch=$('set-touch').checked;
  settings.diff=$('set-diff').value;settings.shake=$('set-shake').checked;settings.vol=+$('set-vol').value;
  store(SET,settings);applySettings();
  document.body.classList.toggle('no-touch',!settings.touch);
  show(state.phase==='paused'?'game-screen':'menu-screen');
});

window.FNAJ={state,game,jumpscare,startNight,resetNight,openTool};
