// Procedural horror sound effects (no external assets).
let ctx=null;
function ac(){try{ctx=ctx||new(window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume();return ctx}catch{return null}}
function tone(freq,dur,type='square',vol=.06,slideTo=null,delay=0){
  const c=ac();if(!c)return;
  const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(freq,c.currentTime+delay);
  if(slideTo)o.frequency.exponentialRampToValueAtTime(slideTo,c.currentTime+delay+dur);
  g.gain.setValueAtTime(0,c.currentTime+delay);
  g.gain.linearRampToValueAtTime(vol,c.currentTime+delay+.01);
  g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+delay+dur);
  o.connect(g);g.connect(c.destination);o.start(c.currentTime+delay);o.stop(c.currentTime+delay+dur+.02);
}
function noise(dur=.2,vol=.05,cut=1400,type='lowpass'){
  const c=ac();if(!c)return;
  const buf=c.createBuffer(1,Math.floor(c.sampleRate*dur),c.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length);
  const s=c.createBufferSource(),g=c.createGain(),f=c.createBiquadFilter();
  s.buffer=buf;f.type=type;f.frequency.value=cut;g.gain.value=vol;
  s.connect(f);f.connect(g);g.connect(c.destination);s.start();
}
export const sfx={
  click(){tone(880,.05,'square',.03)},
  door(){noise(.3,.09,900);tone(110,.35,'sawtooth',.06,55)},
  camera(){tone(1200,.04,'square',.025);noise(.08,.02,3000,'highpass')},
  heartbeat(){tone(62,.13,'sine',.11,40);tone(58,.13,'sine',.09,36,.18)},
  footstep(){noise(.14,.08,420);tone(70,.12,'sine',.05,45)},
  whisper(){noise(.9,.035,600,'bandpass')},
  static(){noise(.25,.05,2600,'highpass')},
  alert(){tone(740,.1,'square',.05);tone(740,.1,'square',.05,null,.16)},
  lowPower(){tone(330,.2,'sine',.05,180)},
  death(){tone(160,1.3,'sawtooth',.11,32);noise(1.1,.09);tone(80,1.5,'square',.06,25,.1)},
  morning(){tone(523,.25,'sine',.05);tone(659,.25,'sine',.05,null,.15);tone(784,.4,'sine',.05,null,.3)},
  robot(){tone(90,.5,'sawtooth',.03,50);noise(.3,.03,300)},
};
