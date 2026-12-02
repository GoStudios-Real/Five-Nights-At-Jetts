// Lightweight first-person 2.5D renderer on HTML canvas.
// Walls are rendered as vertical slices with perspective; objects are billboards.

export class GameEngine {
  constructor(canvas, state) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.state = state;
    this.keys = {};
    this.angle = Math.PI / 4;
    this.px = .5; this.py = .8;
    this.fov = Math.PI / 3;
    this.running = false;
    this.last = 0;
    this.onInteract = () => {};
    this.onSector = () => {};

    window.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT') return;
      this.keys[e.key.toLowerCase()] = true;
      if (e.key.toLowerCase() === 'e') this.onInteract(this.nearestObject());
    });
    window.addEventListener('keyup', e => { this.keys[e.key.toLowerCase()] = false; });
    canvas.addEventListener('mousemove', e => {
      if (document.pointerLockElement === canvas && this.running) {
        this.angle += e.movementX * .0025;
      }
    });
    canvas.addEventListener('click', () => {
      if (this.running && document.pointerLockElement !== canvas) canvas.requestPointerLock();
    });
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  resize() {
    const dpr = Number(this.state.settings.resolution) || 1;
    const r = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.max(1, Math.floor(r.width * Math.min(dpr, 2)));
    this.canvas.height = Math.max(1, Math.floor(r.height * Math.min(dpr, 2)));
  }

  get room() { return this.state.rooms[this.state.currentRoom]; }

  start() {
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(t => this.frame(t));
  }
  stop() { this.running = false; if (document.pointerLockElement) document.exitPointerLock(); }

  frame(now) {
    if (!this.running) return;
    const dt = Math.min(.05, (now - this.last) / 1000);
    this.last = now;
    this.update(dt);
    this.render();
    requestAnimationFrame(t => this.frame(t));
  }

  update(dt) {
    const speed = (this.keys['shift'] ? 1.3 : .8) * dt;
    let dx = 0, dy = 0;
    if (this.keys['w'] || this.keys['arrowup']) { dx += Math.cos(this.angle); dy += Math.sin(this.angle); }
    if (this.keys['s'] || this.keys['arrowdown']) { dx -= Math.cos(this.angle); dy -= Math.sin(this.angle); }
    if (this.keys['a']) { dx += Math.cos(this.angle + Math.PI/2); dy += Math.sin(this.angle + Math.PI/2); }
    if (this.keys['d']) { dx -= Math.cos(this.angle + Math.PI/2); dy -= Math.sin(this.angle + Math.PI/2); }
    if (dx || dy) {
      const len = Math.hypot(dx, dy) || 1;
      const nx = Math.min(.96, Math.max(.04, this.px + dx/len*speed));
      const ny = Math.min(.96, Math.max(.04, this.py + dy/len*speed));
      this.px = nx; this.py = ny;
    }
  }

  // angle from player to object centre
  objectAngle(o) {
    return Math.atan2((o.y + o.h/2) - this.py, (o.x + o.w/2) - this.px);
  }
  angleDiff(a, b) {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  nearestObject() {
    const room = this.room;
    if (!room) return null;
    let best = null, bestScore = Infinity;
    for (const o of room.objects) {
      const d = this.angleDiff(this.objectAngle(o), this.angle);
      const dist = Math.hypot((o.x+o.w/2)-this.px, (o.y+o.h/2)-this.py);
      if (Math.abs(d) < .25 && dist < .7 && dist < bestScore) { best = o; bestScore = dist; }
    }
    return best;
  }

  render() {
    const { ctx, canvas } = this;
    const W = canvas.width, H = canvas.height;
    const room = this.room;
    if (!room) return;

    // floor / ceiling gradient
    const ceil = ctx.createLinearGradient(0, 0, 0, H);
    ceil.addColorStop(0, '#020405');
    ceil.addColorStop(.5, this.state.settings.flashlight ? '#0d1617' : '#080d0e');
    ceil.addColorStop(1, room.floor);
    ctx.fillStyle = ceil;
    ctx.fillRect(0, 0, W, H);

    // floor grid lines (perspective)
    ctx.strokeStyle = 'rgba(80,120,115,.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 9; i++) {
      const y = H/2 + (i*i*H/130);
      if (y < H) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    }

    // far wall panels
    const wallGrad = ctx.createLinearGradient(0, H*.18, 0, H*.82);
    wallGrad.addColorStop(0, '#0a1113');
    wallGrad.addColorStop(.5, room.walls);
    wallGrad.addColorStop(1, '#070b0c');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, H*.16, W, H*.68);

    // vertical wall seams
    ctx.strokeStyle = 'rgba(0,0,0,.5)';
    for (let i = 0; i <= 12; i++) {
      const x = i * W / 12;
      ctx.beginPath(); ctx.moveTo(x, H*.16); ctx.lineTo(x, H*.84); ctx.stroke();
    }

    // light strips
    ctx.fillStyle = 'rgba(90,160,155,.15)';
    for (const fx of [.25,.75]) {
      const x = fx * W - 40 + Math.sin(this.angle*2 + fx*10)*30;
      ctx.fillRect(x, H*.19, 80, 4);
      const g = ctx.createRadialGradient(x+40, H*.21, 2, x+40, H*.21, 180);
      g.addColorStop(0, 'rgba(120,200,190,.07)');
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g; ctx.fillRect(x-140, H*.1, 360, H*.5);
      ctx.fillStyle = 'rgba(90,160,155,.15)';
    }

    // objects sorted farthest first
    const objs = room.objects.map(o => {
      const dist = Math.hypot((o.x+o.w/2)-this.px, (o.y+o.h/2)-this.py);
      return { o, dist, diff: this.angleDiff(this.objectAngle(o), this.angle) };
    }).sort((a,b) => b.dist - a.dist);

    const promptTarget = this.nearestObject();

    for (const { o, dist, diff } of objs) {
      if (Math.abs(diff) > this.fov * .8) continue;
      const scale = Math.max(.05, .55 / (dist + .25));
      const screenX = W/2 + (diff / this.fov) * (W/2);
      const objW = o.w * W * scale * 1.6;
      const objH = o.h * H * scale * 2.2;
      const x = screenX - objW/2;
      const y = H*.84 - objH;

      // shadow
      ctx.fillStyle = 'rgba(0,0,0,.5)';
      ctx.fillRect(x+5, H*.84-4, objW, 8);

      // body
      ctx.fillStyle = o.color;
      ctx.fillRect(x, y, objW, objH);
      ctx.strokeStyle = 'rgba(0,0,0,.8)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, objW, objH);

      // detail patches
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.fillRect(x+objW*.1, y+objH*.12, objW*.8, objH*.1);
      if (o.type === 'fabric' || o.type === 'door') {
        ctx.fillStyle = 'rgba(79,240,208,.25)';
        ctx.fillRect(x+objW*.2, y+objH*.25, objW*.6, objH*.22);
        ctx.fillStyle = 'rgba(255,59,48,.5)';
        ctx.fillRect(x+objW*.75, y+objH*.3, objW*.12, objH*.06);
      }
      if (o.type === 'recording') {
        ctx.fillStyle = '#c9a35a';
        ctx.fillRect(x+objW*.2, y+objH*.3, objW*.6, objH*.4);
      }

      // small floating label above the object
      if (dist < .85 && Math.abs(diff) < .4) {
        ctx.font = `${Math.max(9, Math.floor(11 * scale * 3))}px "Share Tech Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = promptTarget === o ? 'rgba(79,240,208,.9)' : 'rgba(150,180,175,.45)';
        ctx.fillText(o.label.toUpperCase(), screenX, y - 6);
      }

      // highlight if target
      if (promptTarget === o) {
        ctx.strokeStyle = '#4ff0d0';
        ctx.lineWidth = 3;
        ctx.strokeRect(x-2, y-2, objW+4, objH+4);
        ctx.fillStyle = 'rgba(79,240,208,.06)';
        ctx.fillRect(x, y, objW, objH);
      }
    }

    // flashlight cone
    if (this.state.settings.flashlight) {
      const g = ctx.createRadialGradient(W/2, H*.6, 20, W/2, H*.6, H*.7);
      g.addColorStop(0, 'rgba(255,245,220,.10)');
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }

    // darkness overlay based on difficulty (kept mild so clues stay visible)
    const darkness = this.state.settings.difficulty === 'horror' ? .5 :
                     this.state.settings.difficulty === 'story' ? .18 : .32;
    ctx.fillStyle = `rgba(0,0,0,${darkness * (1 - (this.state.settings.shadow/100)*.4)})`;
    ctx.fillRect(0, 0, W, H);

    // occasional glitch
    if (Math.random() < .008 && this.state.settings.difficulty !== 'story') {
      ctx.fillStyle = 'rgba(255,59,48,.06)';
      ctx.fillRect(0, Math.random()*H, W, 10 + Math.random()*40);
    }

    this.onSector(promptTarget);
  }
}
