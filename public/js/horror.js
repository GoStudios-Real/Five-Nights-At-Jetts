// Free-roam 3D horror core: first-person movement, doors, cameras, jumpscares.

import { CAMERAS, ROBOTS } from './game-data.js';
const T = window.THREE;

export class HorrorGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0x020405);
    this.scene.fog = new T.FogExp2(0x020405, .06);
    this.camera = new T.PerspectiveCamera(75, 1, .1, 120);
    this.renderer = new T.WebGLRenderer({ canvas, antialias:true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio||1, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;

    this.pos = new T.Vector3(5.5, 1.7, -7.6);
    this.yaw = Math.PI; this.pitch = -.05; // face down the facility — W walks forward
    this.keys = {};
    this.gamepad = null;
    this.touch = { move:{x:0,y:0}, look:{x:0,y:0} };
    this.running = false;
    this.doors = { left:false, right:false };
    this.interactables = [];
    this.robots = {};
    this.night = 1;
    this.hostility = 0;
    this.time = 0;
    this.onCatch = () => {};
    this.onInteract = () => {};
    this.near = null;

    this.buildWorld();
    this.bindInput();
    this.resize();
    addEventListener('resize',()=>this.resize());
  }

  mat(c,m=.6,r=.6,e=0,i=0){ return new T.MeshStandardMaterial({color:c,metalness:m,roughness:r,emissive:e,emissiveIntensity:i}); }
  box(w,h,d,m,x,y,z,p=this.scene){ const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;p.add(o);return o; }

  buildWorld() {
    this.scene.add(new T.AmbientLight(0x7fa0a8,1.05));
    this.scene.add(new T.HemisphereLight(0x8ab6bd,0x0a1418,.9));
    this.flash = new T.SpotLight(0xffe6c0,2.6,26,Math.PI/5,.7,1.2);
    this.flash.position.copy(this.pos);
    this.flash.target.position.set(0,1.5,-2);
    this.scene.add(this.flash,this.flash.target);
    this.flicker = new T.PointLight(0x4ff0d0,.6,10,2);
    this.flicker.position.set(5.5,4,-6); this.scene.add(this.flicker);

    const floor=this.mat(0x263437,.3,.9), wall=this.mat(0x354549,.3,.9), dark=this.mat(0x142025,.4,.8);
    const metal=this.mat(0x46585c,.85,.35), glow=this.mat(0x0b2524,.3,.4,0x4ff0d0,1.4);
    this.box(50,.2,50,floor,0,-.1,0);
    const grid=new T.GridHelper(50,25,0x15383a,0x0c2426);grid.position.y=.01;this.scene.add(grid);
    // outer walls
    this.box(50,6,.4,wall,0,3,-15);this.box(50,6,.4,wall,0,3,15);
    this.box(.4,6,30,wall,-15,3,0);this.box(.4,6,30,wall,15,3,0);
    // interior partitions forming rooms with gaps
    this.box(12,4,.4,dark,-8,2,4);this.box(8,4,.4,dark,8,2,4);
    this.box(9,4,.4,dark,0,2,-3);this.box(9,4,.4,dark,10,2,-3);
    this.box(.4,4,9,dark,-5,2,-7);this.box(.4,4,9,dark,6,2,8);
    // props
    this.box(4,1,1.5,metal,-7,.5,-2);this.box(5,1,1.4,metal,10,.5,-2);
    this.box(6,1,1.4,metal,10,.5,8);this.box(1.2,2.4,.8,metal,-9,1.2,9);
    this.box(4,.6,4,this.mat(0x2f1214,.7,.5),5,.3,12);
    for(const [x,z] of [[0,-6],[0,-2],[-6,-2],[10,-2],[10,8],[-6,9],[5,12]]){
      this.box(2.5,.08,.4,glow,x,4.6,z);
      const l=new T.PointLight(0x6fd8c8,.5,12,2);l.position.set(x,4.3,z);this.scene.add(l);
    }
    // guide lights
    for(let i=0;i<8;i++){const p=this.box(1.2,.04,.4,glow,5.5,.02,-7+i*2.2);p.castShadow=false;}

    // ===== SECURITY OFFICE (player start at x=5.5,z=-8, facing +z) =====
    const officeWall=this.mat(0x2a383c,.4,.85), deskMat=this.mat(0x4a3a2a,.6,.7);
    // back wall with a doorway frame
    this.box(7,4,.3,officeWall,5.5,2,-12);
    this.box(.3,4,7,officeWall,2,2,-8.5);
    this.box(.3,4,7,officeWall,9,2,-8.5);
    // the desk against the back wall
    this.box(5,1.05,1.6,deskMat,5.5,.53,-10.5);
    this.box(5.2,.1,1.8,metal,5.5,1.1,-10.5);
    // monitor bank on the desk — three glowing screens
    this.monitors=[];
    for(let i=0;i<3;i++){
      const frame=this.box(1.4,1.05,.12,this.mat(0x0a0f11,.3,.6),4.3+i*1.25,1.7,-10.9);
      const screen=this.box(1.15,.78,.02,new T.MeshBasicMaterial({color:0x0b2e2c}),4.3+i*1.25,1.7,-10.82);
      this.monitors.push(screen);
      this.box(.12,.4,.12,deskMat,4.3+i*1.25,1.2,-10.9);
    }
    // scrolling scanline on each monitor
    this.scanBars=[];
    for(let i=0;i<3;i++){
      const bar=this.box(1.15,.04,.03,new T.MeshBasicMaterial({color:0x4ff0d0,transparent:true,opacity:.5}),4.3+i*1.25,1.5,-10.8);
      this.scanBars.push(bar);
    }
    // office chair
    const chair=new T.Group();
    this.box(.9,.12,.9,this.mat(0x1a2225,.5,.8),0,.55,0,chair);
    this.box(.9,1,.12,this.mat(0x1a2225,.5,.8),0,1.05,.42,chair);
    this.box(.12,.5,.12,metal,0,.25,0,chair);
    chair.position.set(5.5,0,-9.3);this.scene.add(chair);
    // flickering ceiling strip + point light
    const strip=this.box(3,.08,.5,glow,5.5,3.7,-9);
    this.officeLight=new T.PointLight(0xffe6c0,1.3,12,2);
    this.officeLight.position.set(5.5,3.4,-9);this.scene.add(this.officeLight);
    // warning poster on the wall
    const poster=this.box(1.6,1.1,.05,new T.MeshBasicMaterial({color:0x8b1e18}),7.8,2.2,-11.83);
    poster.rotation.z=.02;
    this.box(1.1,.08,.06,new T.MeshBasicMaterial({color:0xffd0a0}),7.8,2.45,-11.79);
    this.box(.7,.06,.06,new T.MeshBasicMaterial({color:0xffd0a0}),7.8,2.2,-11.79);
    this.box(.9,.06,.06,new T.MeshBasicMaterial({color:0xffd0a0}),7.8,1.95,-11.79);

    // doors (interactable)
    this.doorMesh={};
    [['left',-3.5],['right',3.5]].forEach(([side,x])=>{
      const panel=this.box(.25,3.4,2.6,metal,x,1.7,-6.2);
      const bar=this.box(.3,.12,1.8,this.mat(0x8b1e18,.5,.5,0xff3b30,1.2),x+(side==='left'?.2:-.2),1.7,-6.2);
      this.doorMesh[side]={panel,bar};
      this.interactables.push({id:`door_${side}`,mesh:panel,label:`${side.toUpperCase()} DOOR`,action:()=>this.toggleDoor(side)});
    });
    // camera workstations — mounted on walls inside each room
    const mounts=[[-8,-6],[12,-6],[12,8],[-8,8],[11,12]];
    this.camMounts=mounts;
    CAMERAS.forEach((c,i)=>{
      const screen=this.box(1.3,.9,.12,glow,mounts[i][0],2.2,mounts[i][1]);
      this.interactables.push({id:`cam${i}`,mesh:screen,label:`CAM ${i+1} — ${c.label}`,action:()=>this.viewCamera(i)});
    });

    // robots start inside their rooms
    const starts=[[-4,-2],[8,-2],[8,6],[-3,6]];
    Object.entries(ROBOTS).forEach(([id,d],i)=>{
      const g=new T.Group();
      const body=this.mat(id==='willow'?0xcfe0e0:id==='rhys'?0x101719:id==='jack'?0x4a3a20:0x334044,.8,.5);
      const trim=this.mat(id==='jett'?0x161b1d:0x2b3b3e,.8,.5);
      const eye=new T.MeshBasicMaterial({color:d.eye});
      const torso=new T.Mesh(new T.BoxGeometry(1.1,1.7,.65),body);torso.position.y=2.1;g.add(torso);
      const head=new T.Mesh(new T.BoxGeometry(.8,.72,.68),trim);head.position.y=3.4;g.add(head);
      const visor=new T.Mesh(new T.BoxGeometry(.68,.2,.06),new T.MeshBasicMaterial({color:d.eye,transparent:true,opacity:.3}));visor.position.set(0,3.48,.36);g.add(visor);
      const eL=new T.Mesh(new T.BoxGeometry(.19,.12,.07),eye),eR=eL.clone();eL.position.set(-.2,3.48,.38);eR.position.set(.2,3.48,.38);g.add(eL,eR);
      const mouth=new T.Mesh(new T.BoxGeometry(.38,.06,.05),eye);mouth.position.set(0,3.16,.38);g.add(mouth);
      const arms=[],legs=[];
      [-1,1].forEach(s=>{const a=new T.Mesh(new T.BoxGeometry(.28,1.5,.28),body);a.position.set(s*.72,2.1,0);g.add(a);arms.push(a);
        const l=new T.Mesh(new T.BoxGeometry(.34,1.5,.36),body);l.position.set(s*.28,.75,0);g.add(l);legs.push(l);});
      const glowL=new T.PointLight(d.eye,.9,6,2);glowL.position.set(0,3.4,.6);g.add(glowL);
      g.position.set(starts[i][0],0,starts[i][1]);
      this.scene.add(g);
      this.robots[id]={group:g,id,arms,legs,glowL,mouth,node:i,target:i,timer:2+i,state:'idle',dwell:0,active:true};
    });
  }

  bindInput(){
    addEventListener('keydown',e=>{this.keys[e.key.toLowerCase()]=true;
      if(e.key.toLowerCase()==='e'&&this.near&&this.running&&!this.camMode) this.near.action();
      if(e.key==='Escape'&&this.camMode) this.exitCamera();
    });
    addEventListener('keyup',e=>{this.keys[e.key.toLowerCase()]=false;});
    document.addEventListener('mousemove',e=>{
      if(document.pointerLockElement===this.canvas&&this.running&&!this.camMode){
        this.yaw-=e.movementX*.0022;this.pitch=Math.max(-1.2,Math.min(1.2,this.pitch-e.movementY*.0022));
      }
    });
    this.canvas.addEventListener('click',()=>{if(this.running&&document.pointerLockElement!==this.canvas&&!this.camMode)this.canvas.requestPointerLock();});
    // touch look
    let last=null;
    this.canvas.addEventListener('touchstart',e=>{if(e.touches.length===1)last={x:e.touches[0].clientX,y:e.touches[0].clientY};},{passive:true});
    this.canvas.addEventListener('touchmove',e=>{if(last&&e.touches.length===1&&!this.camMode){
      const t=e.touches[0];this.yaw-=(t.clientX-last.x)*.005;this.pitch=Math.max(-1.2,Math.min(1.2,this.pitch-(t.clientY-last.y)*.005));
      last={x:t.clientX,y:t.clientY};}},{passive:true});
    this.canvas.addEventListener('touchend',()=>{last=null;},{passive:true});
  }

  blocked(x,z){
    // interior partitions with openings; doors at x≈±3.5,z=-6.2
    const walls=[
      [-15,-14.6,-15,15], [14.6,15,-15,15], [-15,15,-15,-14.6], [-15,15,14.6,15], // outer
      [-14,-2,3.8,4.2], [4,14,3.8,4.2],       // horizontal divider z=4 with centre gap
      [-4.5,-4.1,-7.5,2], [5.9,6.3,3.5,12.5], // vertical dividers
      [-4.5,4.5,-3.2,-2.8], [5.5,14.5,-3.2,-2.8], // z=-3 divider
    ];
    for(const [x1,x2,z1,z2] of walls){
      if(x>x1-.35&&x<x2+.35&&z>z1-.35&&z<z2+.35)return true;
    }
    // locked doors block passage
    if(this.doors.left&&Math.abs(x+3.5)<1.4&&Math.abs(z+6.2)<1.4)return true;
    if(this.doors.right&&Math.abs(x-3.5)<1.4&&Math.abs(z+6.2)<1.4)return true;
    return false;
  }

  resize(){const r=this.canvas.getBoundingClientRect();const w=Math.max(1,r.width),h=Math.max(1,r.height);
    this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}

  start(night){
    this.night=night||1;this.running=true;this.hostility=0;this.camMode=null;this.scene.fog.density=.06;
    this.pos.set(5.5,1.7,-7.6);this.yaw=Math.PI;this.pitch=-.05;this.velX=0;this.velZ=0;
    this.timer=new T.Clock();
    // guard against multiple loop chains from repeated starts
    if(this._loopId){cancelAnimationFrame(this._loopId);this._loopId=null;}
    if(this._heartbeat){clearInterval(this._heartbeat);}
    this._heartbeat=setInterval(()=>{
      if(this.running&&this.time===this._lastTime){
        // RAF stalled (e.g. background tab); kick it again
        cancelAnimationFrame(this._loopId);this._loopId=null;this.loop();
      }
      this._lastTime=this.time;
    },500);
    this.loop();
  }
  stop(){this.running=false;if(this._loopId){cancelAnimationFrame(this._loopId);this._loopId=null;}
    if(this._heartbeat){clearInterval(this._heartbeat);this._heartbeat=null;}
    if(document.pointerLockElement)document.exitPointerLock();}

  toggleDoor(side){this.doors[side]=!this.doors[side];
    const d=this.doorMesh[side];d.panel.position.y=this.doors[side]?1.7:4.9;
    d.bar.material.emissiveIntensity=this.doors[side]?2:.2;
    this.onInteract(`DOOR ${side.toUpperCase()} ${this.doors[side]?'LOCKED':'OPEN'}`);
  }

  viewCamera(i){this.camMode=i;
    this.scene.fog.density=.025;
    const m=this.camMounts[i],c=CAMERAS[i];
    this.camera.position.set(m[0],5,m[1]);
    this.camera.lookAt(c.pos[0],1.6,c.pos[1]);
    if(!this.camLight){this.camLight=new T.SpotLight(0xe8fff8,9,30,Math.PI/2.5,.5,1);this.scene.add(this.camLight);}
    this.camLight.position.copy(this.camera.position);
    this.camLight.target.position.set(c.pos[0],1,c.pos[1]);
    this.camLight.target.updateMatrixWorld();
    this.onInteract(`CAM ${i+1} — ${c.label}`);
  }
  exitCamera(){this.camMode=null;this.scene.fog.density=.06;this.onInteract('BACK TO OFFICE');}

  update(dt){
    // forward = W / stick up; strafe = D(right) / A(left)
    let forward=0, strafe=0;
    if(this.keys['w']||this.keys['arrowup'])forward+=1;
    if(this.keys['s']||this.keys['arrowdown'])forward-=1;
    if(this.keys['d']||this.keys['arrowright'])strafe+=1;
    if(this.keys['a']||this.keys['arrowleft'])strafe-=1;

    const dz=v=>Math.abs(v)<.15?0:(v-Math.sign(v)*.15)/.85; // dead zone
    const gp=navigator.getGamepads?.()[0];
    if(gp){
      forward+=dz(-gp.axes[1]||0); strafe+=dz(gp.axes[0]||0);
      const lx=dz(gp.axes[2]||0),ly=dz(gp.axes[3]||0);
      this.yaw-=lx*dt*2.5; this.pitch=Math.max(-1.2,Math.min(1.2,this.pitch-ly*dt*2));
      if(gp.buttons[0]?.pressed&&this.near&&!this.camMode&&!this._gpA){this.near.action();this._gpA=true;}
      if(!gp.buttons[0]?.pressed)this._gpA=false;
      if(gp.buttons[1]?.pressed&&this.camMode&&!this._gpB){this.exitCamera();this._gpB=true;}
      if(!gp.buttons[1]?.pressed)this._gpB=false;
    }
    forward+=dz(this.touch.move.y); strafe+=dz(this.touch.move.x);

    // smooth acceleration toward target velocity
    const maxSpeed=(this.keys['shift']?6.2:4.0);
    forward=Math.max(-1,Math.min(1,forward)); strafe=Math.max(-1,Math.min(1,strafe));
    const targetX=(Math.sin(this.yaw)*forward+Math.cos(this.yaw)*strafe)*maxSpeed;
    const targetZ=(-Math.cos(this.yaw)*forward+Math.sin(this.yaw)*strafe)*maxSpeed;
    const ease=Math.min(1,dt*7);
    this.velX=(this.velX||0)+(targetX-(this.velX||0))*ease;
    this.velZ=(this.velZ||0)+(targetZ-(this.velZ||0))*ease;
    if(Math.abs(this.velX)<.03)this.velX=0;
    if(Math.abs(this.velZ)<.03)this.velZ=0;
    const nx=this.pos.x+this.velX*dt, nz=this.pos.z+this.velZ*dt;
    if(Math.abs(nx)<14.4&&!this.blocked(nx,this.pos.z))this.pos.x=nx; else this.velX=0;
    if(Math.abs(nz)<14.4&&!this.blocked(this.pos.x,nz))this.pos.z=nz; else this.velZ=0;
    // flashlight follows camera
    this.flash.position.copy(this.pos);
    this.flash.target.position.set(this.pos.x-Math.sin(this.yaw)*8,this.pos.y-.2,this.pos.z-Math.cos(this.yaw)*8);
    this.flash.target.updateMatrixWorld();

    // find nearest interactable
    this.near=null;let best=2.6;
    this.interactables.forEach(o=>{const d=o.mesh.position.distanceTo(this.pos);if(d<best){best=d;this.near=o;}});

    // robots AI
    this.hostility=Math.min(1,this.hostility+dt*.012*(this.night/5));
    Object.values(this.robots).forEach(r=>{
      if(!r.active)return;
      r.timer-=dt;
      if(r.timer<=0){const ns=[0,1,2,3,4].filter(n=>n!==r.node);r.target=ns[Math.floor(Math.random()*ns.length)];r.timer=3+Math.random()*4;}
      const c=CAMERAS[r.target];
      let tx=c.pos[0],tz=c.pos[1];
      // only hunt the office once hostility is high
      if(this.hostility>.55){tx=this.pos.x;tz=this.pos.z;}
      const p=r.group.position,dx=tx-p.x,dz=tz-p.z,d=Math.hypot(dx,dz);
      if(d>.2){const sp=dt*(1+this.hostility*2.5)*(1+(this.night-1)*.08);
        p.x+=dx/d*sp;p.z+=dz/d*sp;r.group.rotation.y=Math.atan2(dx,dz);
        const sw=Math.sin(this.time*7)*.45;r.arms[0].rotation.x=sw;r.arms[1].rotation.x=-sw;r.legs[0].rotation.x=-sw;r.legs[1].rotation.x=sw;
      }
      r.glowL.intensity=(.5+this.hostility*2)*(.6+.4*Math.sin(this.time*3));
      r.mouth.scale.x=this.hostility>.6?.6+.4*Math.sin(this.time*10):1;
      // catch player
      const dist=p.distanceTo(this.pos);
      if(dist<1.5&&this.hostility>.25){r.dwell+=dt;if(r.dwell>.4){this.onCatch(r.id);}}
      else r.dwell=0;
    });
  }

  loop(){
    if(!this.running)return;
    const dt=Math.min(.05,this.timer.getDelta());this.time+=dt;
    if(this.camMode===null){
      this.update(dt);
      this.camera.position.copy(this.pos);
      this.camera.rotation.set(this.pitch,this.yaw,0,'YXZ');
    }
    this.flicker.intensity=.4+Math.random()*.3;
    if(this.officeLight)this.officeLight.intensity=1.1+Math.sin(this.time*11)*.12+(Math.random()<.02?-.7:0);
    if(this.scanBars)this.scanBars.forEach((b,i)=>{b.position.y=1.35+((this.time*.4+i*.3)%1)*.7;});
    this.renderer.render(this.scene,this.camera);
    this._loopId=requestAnimationFrame(()=>this.loop());
  }
}
