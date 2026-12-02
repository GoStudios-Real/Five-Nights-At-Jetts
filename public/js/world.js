// Three.js 3D facility: rooms, robots, doors, cameras and AI movement.

import { CAMERAS, LINKS, ROBOTS } from './game-data.js';

const T = window.THREE;

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0x03070a);
    this.scene.fog = new T.FogExp2(0x0a1418, 0.018);

    this.camera = new T.PerspectiveCamera(70, 1, .1, 200);
    this.renderer = new T.WebGLRenderer({ canvas, antialias:true, powerPreference:'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;

    this.clock = new T.Clock();
    this.raycaster = new T.Raycaster();
    this.mouse = new T.Vector2();
    this.yaw = 0; this.pitch = 0;
    this.locked = false;
    this.activeCam = null;       // index into CAMERAS, null = office view
    this.robots = {};
    this.doors = { left:false, right:false };
    this.interactables = [];
    this.moveCallback = () => {};
    this.onKill = () => {};
    this.running = false;
    this.time = 0;

    this.buildLights();
    this.buildFacility();
    this.buildRobots();
    this.bindInput();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  // ---------- construction ----------
  buildLights() {
    this.ambient = new T.AmbientLight(0x9fc0c5, 1.9);
    this.scene.add(this.ambient);
    this.hemi = new T.HemisphereLight(0xa8d2d8, 0x142024, 1.4);
    this.scene.add(this.hemi);
    this.playerLight = new T.SpotLight(0xffe9c4, 1.6, 30, Math.PI/5, .6, 1);
    this.playerLight.position.set(5.5, 2.4, -10.2);
    this.playerLight.target.position.set(5.5, 1.8, -1);
    this.scene.add(this.playerLight, this.playerLight.target);
    this.flicker = new T.PointLight(0x4ff0d0, .7, 14, 2);
    this.flicker.position.set(0, 3.2, -2);
    this.scene.add(this.flicker);
  }

  mat(color, metal=.6, rough=.5, emissive=0x000000, ei=0) {
    return new T.MeshStandardMaterial({ color, metalness:metal, roughness:rough, emissive, emissiveIntensity:ei });
  }

  box(w,h,d,mat,x,y,z,parent=this.scene) {
    const m = new T.Mesh(new T.BoxGeometry(w,h,d), mat);
    m.position.set(x,y,z);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  buildFacility() {
    const floorMat = this.mat(0x33474a,.2,.9);
    const wallMat  = this.mat(0x40575a,.25,.85);
    const darkMat  = this.mat(0x24363a,.3,.8);
    const metalMat = this.mat(0x3d4d50,.85,.35);
    const glowMat  = this.mat(0x0a2e2e,.3,.4,0x4ff0d0,1.2);

    // main floor
    const floor = new T.Mesh(new T.PlaneGeometry(80,80), floorMat);
    floor.rotation.x = -Math.PI/2; floor.receiveShadow = true;
    this.scene.add(floor);

    // grid lines on floor
    const grid = new T.GridHelper(80, 40, 0x0f2e2f, 0x0b1f21);
    grid.position.y = .01;
    this.scene.add(grid);

    // perimeter walls
    this.box(80,9,.5,wallMat,0,4.5,-20);
    this.box(80,9,.5,wallMat,0,4.5,20);
    this.box(.5,9,40,wallMat,-20,4.5,0);
    this.box(.5,9,40,wallMat,20,4.5,0);

    // dividing walls creating rooms (gaps are doorways)
    this.box(12,5,.4,darkMat,-6,2.5,4.5);   // between reception & security lower
    this.box(10,5,.4,darkMat,5,2.5,4.5);    // gap in middle
    this.box(7,5,.4,darkMat,1.5,2.5,-4.5);   // left section
    this.box(7,5,.4,darkMat,10,2.5,-4.5);    // right section (central doorway at x≈5)
    this.box(.4,5,10,darkMat,-5,2.5,-5.5);
    this.box(.4,5,9,darkMat,5,2.5,13);

    // room furniture
    // reception desk
    this.box(4,1.2,1.6,metalMat,-6,.6,-2);
    this.box(4.2,.1,1.8,glowMat,-6,1.25,-2);
    // security desk
    this.box(5,1.1,1.4,metalMat,10,.55,-2);
    for (let i=0;i<3;i++) this.box(1.1,.8,.08,glowMat,8.5+i*1.5,1.7,-2.7);
    // lab benches
    this.box(6,1,1.4,metalMat,10,.5,7);
    this.box(2.2,.6,2.2,darkMat,14,.3,9);
    this.box(1.8,.1,1.8,glowMat,14,.65,9);
    // corridor lockers
    this.box(1.2,2.4,.8,metalMat,-8,1.2,8);
    this.box(1.2,2.4,.8,metalMat,-6.4,1.2,8);
    // vault plinth
    this.box(5,.6,5,this.mat(0x2a1012,.7,.5),5,.3,14);
    this.box(2,1.2,2,glowMat,5,1.2,14);
    // illuminated guide path from the office into the facility
    for (let i=0;i<10;i++) {
      const p = this.box(1.6,.04,.5,glowMat,5.5,.03,-7+i*2.2);
      p.castShadow=false; p.receiveShadow=false;
    }
    // ceiling light strips
    for (const [x,z] of [[0,-6],[0,-2],[-6,-2],[10,-2],[10,7],[-6,8],[5,14]]) {
      const l = this.box(3,.08,.5,glowMat,x,5.2,z);
      l.castShadow = false;
      const pl = new T.PointLight(0x4ff0d0,.5,12,2);
      pl.position.set(x,4.9,z); this.scene.add(pl);
    }

    // office (player spawn) — aligned with the doorway into the facility
    const ox = 5.5;
    this.box(7,4,.4,darkMat,ox,2,-11);
    this.box(.4,4,7,darkMat,ox-3.5,2,-8);
    this.box(.4,4,7,darkMat,ox+3.5,2,-8);
    this.box(6,.1,3,metalMat,ox,1,-10);
    // monitors on the back wall, facing the guard
    for (let i=0;i<3;i++) {
      const s = this.box(1.5,1,.1,this.mat(0x061518,.2,.3,0x4ff0d0,.5),ox-2+i*2,2.2,-10.7);
      s.castShadow = false;
    }

    // camera markers (visible in 3D)
    this.cameraMarkers = CAMERAS.map((c,i) => {
      const g = new T.Group();
      const dome = new T.Mesh(new T.SphereGeometry(.3,12,8), metalMat);
      const lens = new T.Mesh(new T.CylinderGeometry(.12,.12,.3,10), this.mat(0x000000,.9,.1,0xff3b30,2));
      lens.rotation.x = Math.PI/2; lens.position.z = .28;
      const led = new T.Mesh(new T.SphereGeometry(.06,8,6), new T.MeshBasicMaterial({color:0xff3b30}));
      led.position.set(.22,-.18,.08);
      g.add(dome,lens,led);
      // mount high at a corner, looking diagonally across the room
      const corners = [[-11,-11],[11,-11],[11,11],[-11,11],[11,19]];
      g.position.set(corners[i][0], 7.5, corners[i][1]);
      this.scene.add(g);
      return g;
    });

    // doors — physical panels near the office
    this.doorMeshes = {};
    for (const side of ['left','right']) {
      const x = side==='left' ? -3.5 : 3.5;
      const panel = this.box(.2,3.5,2.4,this.mat(0x39484a,.9,.3),x,1.75,-6.2);
      const bar = this.box(.25,.12,1.6,this.mat(0x8b1e18,.5,.5,0xff3b30,.8),x+(side==='left'?.15:-.15),1.6,-6.2);
      this.doorMeshes[side] = { panel, bar, x };
      this.interactables.push({ id:`door_${side}`, mesh:panel, label:`${side.toUpperCase()} DOOR` });
    }
  }

  buildRobots() {
    const positions = [[-5,-6],[5,4],[-5,3],[5,8]];
    Object.entries(ROBOTS).forEach(([id, data], i) => {
      const g = new T.Group();
      const bodyMat = this.mat(id==='willow'?0xdde8e8:id==='rhys'?0x11181b:0x394448, .85, id==='willow'?.4:.55);
      const trimMat = this.mat(id==='jett'?0x1a1e20:id==='jack'?0x5a4520:id==='willow'?0x2b8fa8:0x123b38,.7,.4);
      const eyeMat  = new T.MeshBasicMaterial({ color:data.eye });

      // torso
      const torso = new T.Mesh(new T.BoxGeometry(1.1,1.7,.65), bodyMat);
      torso.position.y = 2.15; torso.castShadow = true; g.add(torso);
      // chest screen (Jett's AI status)
      const screen = new T.Mesh(new T.PlaneGeometry(.7,.45), new T.MeshBasicMaterial({color:0x08201e}));
      screen.position.set(0,2.3,.34); g.add(screen);
      const screenLine = new T.Mesh(new T.PlaneGeometry(.5,.05), new T.MeshBasicMaterial({color:data.eye}));
      screenLine.position.set(0,2.3,.345); g.add(screenLine);

      // neck + head
      const neck = new T.Mesh(new T.CylinderGeometry(.18,.22,.25,10), trimMat);
      neck.position.y = 3.02; g.add(neck);
      const head = new T.Mesh(new T.BoxGeometry(.78,.7,.66), trimMat);
      head.position.y = 3.45; head.castShadow = true; g.add(head);
      // glowing visor band across the eyes
      const visor = new T.Mesh(new T.BoxGeometry(.66,.2,.05), new T.MeshBasicMaterial({color:data.eye,transparent:true,opacity:.22}));
      visor.position.set(0,3.5,.34); g.add(visor);
      const eyeL = new T.Mesh(new T.BoxGeometry(.18,.11,.06), eyeMat);
      const eyeR = eyeL.clone();
      eyeL.position.set(-.19,3.5,.35); eyeR.position.set(.19,3.5,.35);
      g.add(eyeL,eyeR);
      // shoulder pads give each robot a distinct silhouette
      const padGeo = new T.SphereGeometry(id==='jack'?.42:.3,10,8);
      [-1,1].forEach(s => { const pad=new T.Mesh(padGeo,trimMat); pad.position.set(s*.66,2.85,0); pad.castShadow=true; g.add(pad); });
      if (id==='jett') {
        // damage plate / missing face section with exposed wiring
        const plate = new T.Mesh(new T.BoxGeometry(.38,.22,.06), this.mat(0x080a0b,.9,.9));
        plate.position.set(.28,3.22,.35); plate.rotation.z = -.2; g.add(plate);
        for (let w=0;w<3;w++) {
          const wire=new T.Mesh(new T.CylinderGeometry(.015,.015,.18,6), new T.MeshBasicMaterial({color:0xff6a3b}));
          wire.position.set(.2+w*.07,3.27,.39); wire.rotation.z=.4+w*.3; g.add(wire);
        }
      }
      if (id==='willow') {
        const cross=new T.Mesh(new T.PlaneGeometry(.26,.08),new T.MeshBasicMaterial({color:0x5ab8ff}));
        cross.position.set(-.25,2.45,.36); g.add(cross);
        const cross2=new T.Mesh(new T.PlaneGeometry(.08,.26),new T.MeshBasicMaterial({color:0x5ab8ff}));
        cross2.position.set(-.25,2.45,.36); g.add(cross2);
      }
      if (id==='rhys') {
        const ant=new T.Mesh(new T.CylinderGeometry(.01,.02,.5,6),trimMat);
        ant.position.set(.22,3.9,0); g.add(ant);
        const tip=new T.Mesh(new T.SphereGeometry(.05,8,6),new T.MeshBasicMaterial({color:0x4ff0d0}));
        tip.position.set(.22,4.16,0); g.add(tip);
      }
      // mouth bar
      const mouth = new T.Mesh(new T.BoxGeometry(.36,.045,.04), new T.MeshBasicMaterial({color:data.eye}));
      mouth.position.set(0,3.18,.33); g.add(mouth);

      // arms
      const armL = new T.Mesh(new T.BoxGeometry(.28,1.5,.28), bodyMat);
      const armR = armL.clone();
      armL.position.set(-.72,2.15,0); armR.position.set(.72,2.15,0);
      armL.castShadow = true; armR.castShadow = true;
      g.add(armL,armR);
      // Jett / Jack weapon detail
      if (id==='jack') {
        const bar = new T.Mesh(new T.CylinderGeometry(.05,.05,1.5,8), this.mat(0x4a3a2a,.8,.6));
        bar.position.set(.85,1.6,.1); bar.rotation.z = .2; g.add(bar);
      }

      // legs
      const legL = new T.Mesh(new T.BoxGeometry(.34,1.5,.36), bodyMat);
      const legR = legL.clone();
      legL.position.set(-.28,.75,0); legR.position.set(.28,.75,0);
      legL.castShadow = true; legR.castShadow = true;
      g.add(legL,legR);

      // point light from eyes
      const glow = new T.PointLight(data.eye, .8, 5, 2);
      glow.position.set(0,3.4,.5); g.add(glow);

      g.position.set(positions[i][0], 0, positions[i][1]);
      g.userData = { id, eyeL, eyeR, mouth, glow, armL, armR, legL, legR, head };
      this.scene.add(g);
      this.robots[id] = {
        group:g, id, node:i, targetNode:i, progress:0, moveTimer:2+i,
        state:'idle', hostility:0, visible:true, lastSeen:0,
      };
    });
  }

  bindInput() {
    this.canvas.addEventListener('click', () => {
      if (!this.running) return;
      if (document.pointerLockElement !== this.canvas) this.canvas.requestPointerLock();
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      const hint = document.getElementById('look-hint');
      if (hint) hint.classList.toggle('hidden', this.locked || !this.running || this.activeCam !== null);
    });
    document.addEventListener('mousemove', e => {
      if (!this.locked || !this.running || this.activeCam !== null) return;
      this.yaw -= e.movementX * .0022;
      this.pitch = Math.max(-1, Math.min(1, this.pitch - e.movementY * .0022));
    });
  }

  // ---------- control ----------
  start(night) {
    this.running = true;
    this.night = night || this.night || 1;
    // later nights: place a hunter right outside the office
    if (this.night>=3) {
      const hunter = this.robots[this.night===5?'jett':'jack'];
      hunter.group.position.set(this.night===5?6.5:4.5, 0, -4.5);
      hunter.node = this.night===5?1:0;
      hunter.targetNode = hunter.node;
      hunter.hostility = .25;
    }
    this.clock.start(); this.loop();
  }
  stop() { this.running = false; if (document.pointerLockElement) document.exitPointerLock(); }
  resize() {
    const r = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(r.width)), h = Math.max(1, Math.floor(r.height));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w/h; this.camera.updateProjectionMatrix();
  }

  setCamera(index) {
    this.activeCam = index;
    this.cameraMarkers?.forEach((m,i) => { m.visible = i !== index; });
    // camera feeds have their own infrared-ish illumination
    if (!this.camLight) {
      this.camLight = new T.SpotLight(0xdff5ef, 3.2, 26, Math.PI/3, .7, 1.2);
      this.camLight.target = new T.Object3D();
      this.scene.add(this.camLight.target);
      this.scene.add(this.camLight);
    }
    if (index === null) this.camLight.intensity = 0;
    else {
      const c = CAMERAS[index];
      this.camLight.position.copy(this.cameraMarkers[index].position);
      this.camLight.target.position.set(c.pos[0]-5, 0, c.pos[1]-6+2);
      this.camLight.target.updateMatrixWorld();
      this.camLight.intensity = 5.0;
    }
    if (index === null) {
      this.camera.position.set(5.5,2.4,-10.2);
      this.camera.rotation.set(0,0,0);
      this.yaw = Math.PI; this.pitch = -.06;
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    } else {
      const c = CAMERAS[index];
      this.camera.position.copy(this.cameraMarkers[index].position);
      this.camera.lookAt(c.pos[0]-5, 1.4, c.pos[1]-6 + 2);
    }
    const hint = document.getElementById('look-hint');
    if (hint) hint.classList.toggle('hidden', index!==null || !this.locked);
  }

  setDoor(side, locked) {
    this.doors[side] = locked;
    const d = this.doorMeshes[side];
    d.panel.position.y = locked ? 1.75 : 4.6;
    d.bar.material.emissiveIntensity = locked ? 2 : .2;
  }

  // ---------- AI ----------
  updateRobots(dt, night, difficulty) {
    const speedScale = { easy:.65, normal:1, hard:1.35 }[difficulty] || 1;
    Object.values(this.robots).forEach(r => {
      const data = ROBOTS[r.id];
      if (r.state === 'idle') {
        r.moveTimer -= dt;
        if (r.moveTimer <= 0) {
          const neighbours = LINKS.filter(l => l.includes(r.node)).flat().filter(n => n !== r.node);
          // as hostility rises, prefer nodes closest to the office (cameras 0 & 1)
          const weighted = neighbours.map(n => ({ n, w: 1 + r.hostility * (n<=1 ? 5 : 0) }));
          const total = weighted.reduce((s,x)=>s+x.w,0);
          let roll = Math.random()*total;
          let chosen = neighbours[0];
          for (const x of weighted) { roll-=x.w; if (roll<=0) { chosen=x.n; break; } }
          r.node = chosen;
          r.targetNode = r.node;
          r.moveTimer = (3.2 - r.hostility*2) + Math.random()*3;
          this.moveCallback(r.id, r.node);
        }
      }
      // target: room centre, or the office door once hostility is high
      const c = CAMERAS[r.targetNode];
      let tx = c.pos[0]-5, tz = c.pos[1]-6+2;
      if (r.hostility > .55 && r.node <= 1) { tx = 5.5 + (r.id==='rhys'?1:0); tz = -4.5; }
      const p = r.group.position;
      const dx = tx-p.x, dz = tz-p.z, dist = Math.hypot(dx,dz);
      // classic rule: robots freeze while you watch their camera
      const watched = this.activeCam !== null && this.activeCam === r.node;
      if (dist > .15 && !watched) {
        const hunt = 1 + r.hostility*1.4;
        const sp = dt * data.speed * speedScale * 2.2 * hunt * (1 + (night-1)*.08);
        p.x += dx/dist*sp; p.z += dz/dist*sp;
        r.group.rotation.y = Math.atan2(dx,dz);
        const u = r.group.userData;
        const swing = Math.sin(this.time*7)*.45;
        u.armL.rotation.x = swing; u.armR.rotation.x = -swing;
        u.legL.rotation.x = -swing; u.legR.rotation.x = swing;
      } else {
        const u = r.group.userData;
        u.armL.rotation.x *= .9; u.armR.rotation.x *= .9;
        u.legL.rotation.x *= .9; u.legR.rotation.x *= .9;
        r.group.rotation.y += dt*.3;
      }
      // eye pulse / hostility
      const u = r.group.userData;
      const pulse = .6 + .4*Math.sin(this.time*2 + r.targetNode);
      u.glow.intensity = (watched ? .2 : .5 + r.hostility*2) * pulse;
      u.eyeL.scale.y = u.eyeR.scale.y = .8 + Math.sin(this.time*3+r.targetNode)*.2;
      u.mouth.scale.x = r.hostility > .5 ? .7+.3*Math.sin(this.time*9) : 1;

      // at the door: kills only if that door is open, with a short grace period
      const near = Math.hypot(p.x-5.5, p.z+5) < 3.2;
      const side = p.x < 5.5 ? 'left' : 'right';
      if (near && r.hostility > .3) {
        r.dwell = (r.dwell || 0) + dt;
        if (!this.doors[side] && r.dwell > 1.4) this.onKill(r.id);
      } else r.dwell = 0;
      r.visible = true;
    });
  }

  isRobotInCamera(camIndex, robot) {
    return robot.node === camIndex || Math.hypot(
      robot.group.position.x - (CAMERAS[camIndex].pos[0]-5),
      robot.group.position.z - (CAMERAS[camIndex].pos[1]-6)
    ) < 6;
  }

  loop() {
    if (!this.running) return;
    const dt = Math.min(.05, this.clock.getDelta());
    this.time += dt;

    if (this.activeCam !== null) {
      // keep the installed camera's fixed angle (with only the smallest jitter)
      const c = CAMERAS[this.activeCam];
      this.camera.lookAt(c.pos[0]-5, 1.4, c.pos[1]-6 + 2);
      this.camera.rotation.z += Math.sin(this.time*8)*.002;
    } else if (this.locked) {
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    } else {
      this.camera.rotation.set(0, this.yaw, 0, 'YXZ');
    }

    this.flicker.intensity = .5 + Math.random()*.25;
    this.playerLight.intensity = 1.4 + Math.sin(this.time*13)*.08;

    this.updateRobots(dt, this.night||1, this.difficulty||'normal');
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(() => this.loop());
  }
}
