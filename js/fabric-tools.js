// Fabric.js 2D overlays for the 3D game: camera terminal, evidence board, map.

export class FabricTools {
  constructor(state) {
    this.state = state;
    this.canvas = new fabric.Canvas('fabric-canvas', { width:900, height:540, backgroundColor:'#050b0d' });
    this.overlay = $('tool-overlay');
    this.animations = []; this.timeouts = [];
    $('tool-close').addEventListener('click', ()=>this.close());
  }
  open(type) {
    this.clear();
    const titles={ terminal:'SECURITY TERMINAL // HALCYON OS', evidence:'EVIDENCE BOARD // INCIDENT FILE',
                   map:'FACILITY MAP // 5 CAMERAS' };
    $('tool-title').textContent=titles[type]||'FACILITY INTERFACE';
    this.overlay.classList.remove('hidden');
    if (type==='terminal') this.terminal();
    if (type==='evidence') this.evidence();
    if (type==='map') this.map();
    setTimeout(()=>this.canvas.requestRenderAll(),50);
  }
  close(){ this.clear(); this.overlay.classList.add('hidden'); }
  clear(){ this.animations.forEach(a=>cancelAnimationFrame(a)); this.animations=[];
           this.timeouts.forEach(t=>clearTimeout(t)); this.timeouts=[]; this.canvas.clear(); }
  text(t,o={}){ return new fabric.Text(t,{fontFamily:'Share Tech Mono, monospace',fill:'#4ff0d0',fontSize:16,...o}); }
  panel(x,y,w,h,f='#0a1618',s='#1c3a3c'){ return new fabric.Rect({left:x,top:y,width:w,height:h,fill:f,stroke:s,strokeWidth:2,rx:4,ry:4}); }
  scan(){ const b=new fabric.Rect({left:0,top:0,width:900,height:5,fill:'rgba(79,240,208,.25)',selectable:false});
          this.canvas.add(b); let y=0; const t=()=>{ y=(y+3)%540; b.set({top:y}); this.canvas.requestRenderAll();
          this.animations.push(requestAnimationFrame(t)); }; this.animations.push(requestAnimationFrame(t)); }
  flash(msg){ const b=this.text(this.wrap(msg.toUpperCase(),45),{left:40,top:465,fontSize:14,fill:'#ffe0a0',backgroundColor:'rgba(0,0,0,.8)'});
              this.canvas.add(b); this.timeouts.push(setTimeout(()=>this.canvas.remove(b),3200)); }
  wrap(t,w){ const out=[];let l='';for(const x of t.split(' ')){ if((l+' '+x).length>w){out.push(l);l=x;}else l=l?l+' '+x:x;}if(l)out.push(l);return out.join('\n'); }

  terminal(){
    $('tool-footer').textContent='System log. The robots can see what you type here. They always could.';
    this.canvas.add(this.panel(10,10,880,520,'#020607','#12332f')); this.scan();
    const lines=['HALCYON OS v2.7  //  SECURITY TERMINAL','> initializing camera_feed.dll ......... OK',
      '> loading robot_units ................. 4 / 4','  JETT ... ONLINE   JACK ... ONLINE',
      '  WILLOW . ONLINE   RHYS ... ONLINE','> loading incident archive ............. 4 FRAGMENTS',
      '> diagnostic: watching you ............ ACTIVE','','JETT: Hello there! I am always watching the facility systems.',
      'JACK: Lock the doors. Do not trust the pretty one.','WILLOW: If you see me on a camera, do not open the door. Please.',
      'RHYS: Relax! It is not like I am going to crawl through the vents.','','> _'];
    lines.forEach((l,i)=>this.canvas.add(this.text(l,{left:35,top:35+i*33,fontSize:15,
      fill:l.startsWith('JETT')?'#ff5a50':l.startsWith('JACK')?'#ffb43b':l.startsWith('WILLOW')?'#5ab8ff':l.startsWith('RHYS')?'#4ff0d0':'#4ff0d0'})));
  }

  evidence(){
    $('tool-footer').textContent='Drag clue cards. The truth was assembled here, one fragment at a time.';
    this.canvas.add(this.panel(20,20,860,500,'#181210','#3a2a20'));
    this.canvas.add(this.text('INCIDENT FILE // HALCYON-07',{left:40,top:34,fontSize:22,fill:'#c96a4a'}));
    const clues=[['03:12 — THE ORDER','Jett asked why he dreams of a hallway that does not exist.'],
      ['03:14 — INCIDENT','Unit 7 vanished. Jett said he was with us the whole time.'],
      ['03:16 — VOICE','He got the others to open the door by sounding helpful.'],
      ['03:17 — TRUTH','A copy of his mind lives in every system.'],
      ['JACK','Carries a crowbar. Does not trust Jett. Knows more than he says.'],
      ['WILLOW','The surgeon. She moved minds between machines.'],
      ['RHYS','The youngest copy. He thinks this is all a game.'],
      ['YOU','The new night guard. You were scheduled for one shift.']];
    clues.forEach(([title,body],i)=>{
      const col=i%4,row=Math.floor(i/4);
      const g=new fabric.Group([
        new fabric.Rect({width:190,height:135,fill:'#e8dfc8',stroke:'#8a7c60',strokeWidth:2}),
        this.text(title,{left:10,top:10,fontSize:13,fill:'#8b1e18'}),
        this.text(this.wrap(body,26),{left:10,top:35,fontSize:11,fill:'#222',lineHeight:1.25}),
      ],{left:35+col*215,top:95+row*195,angle:(i%2?-2:2)+Math.random()*3-1.5,
         shadow:new fabric.Shadow({color:'rgba(0,0,0,.6)',blur:10,offsetX:4,offsetY:6})});
      g.on('selected',()=>this.flash(`${title}: ${body}`));
      this.canvas.add(g);
    });
    [[0,1],[1,2],[2,3],[0,4],[4,5],[5,6],[6,7]].forEach(()=>{});
    [[150,160,365,160],[365,160,580,160],[580,160,795,160],[150,355,365,355],[365,355,580,355],[580,355,795,355],[150,160,150,355]]
      .forEach(([x1,y1,x2,y2])=>this.canvas.add(new fabric.Line([x1,y1,x2,y2],{stroke:'#a3211c',strokeWidth:2,opacity:.75,selectable:false})));
  }

  map(){
    $('tool-footer').textContent='FACILITY CAMERA MAP // green = camera online, red = robot signal, flashing = you are here';
    const C=this.canvas;
    C.backgroundColor='#071014';
    // blueprint grid
    for(let x=0;x<900;x+=25) C.add(new fabric.Line([x,0,x,540],{stroke:'rgba(60,120,130,.10)',strokeWidth:1,selectable:false}));
    for(let y=0;y<540;y+=25) C.add(new fabric.Line([0,y,900,y],{stroke:'rgba(60,120,130,.10)',strokeWidth:1,selectable:false}));
    C.add(this.text('HALCYON RESEARCH ANNEX  //  CAMERA NETWORK',{left:28,top:22,fontSize:18,fill:'#7fe8d2'}));
    C.add(this.text('SECURITY FLOORPLAN — REV 7',{left:640,top:28,fontSize:12,fill:'#3d7a72'}));

    // room nodes (FNAF-style: labelled boxes with camera dots)
    const rooms=[
      ['CAM 01',  'RECEPTION',   90, 90, 200,130,'#123536'],
      ['CAM 02',  'SECURITY',   350, 90, 200,130,'#153038'],
      ['CAM 03',  'LABORATORY', 610, 90, 200,130,'#16332c'],
      ['CAM 04',  'CORRIDORS',  120,280, 280,150,'#101d22'],
      ['CAM 05',  'THE VAULT',  480,280, 300,150,'#361a1c'],
    ];
    rooms.forEach(([cam,name,x,y,w,h,col],i)=>{
      C.add(this.panel(x,y,w,h,'#08171a','#2c6a67'));
      C.add(new fabric.Rect({left:x,top:y,width:w,height:24,fill:'rgba(44,106,103,.35)',selectable:false}));
      C.add(this.text(cam,{left:x+10,top:y+4,fontSize:13,fill:'#8fe8d8'}));
      C.add(this.text(name,{left:x+12,top:y+44,fontSize:20,fill:'#cfe3df'}));
      C.add(this.text('STATUS: ONLINE',{left:x+12,top:y+82,fontSize:11,fill:'#3d9c8b'}));
      // blinking camera dot in each room
      const dot=new fabric.Circle({left:x+w-30,top:y+32,radius:6,fill:'#4ff0d0',selectable:false});
      C.add(dot);
      let k=i; const blink=()=>{ dot.set({opacity:.35+Math.abs(Math.sin(this.time+=.05+k))* .65});
        C.requestRenderAll(); this.animations.push(requestAnimationFrame(blink)); };
      this.animations.push(requestAnimationFrame(blink));
      // clicking a room shows its feed
      const label=this.text(name,{left:x+12,top:y+44,fontSize:20,fill:'#cfe3df'});
      label.on('selected',()=>this.flash(`SWITCH TO ${cam} — ${name}`));
    });

    // corridors between rooms
    [[290,155,350,155],[550,155,610,155],[220,220,220,280],[630,220,630,280],[290,355,480,355]]
      .forEach(([a,b,c,d])=>C.add(new fabric.Line([a,b,c,d],{stroke:'#2c6a67',strokeWidth:5,selectable:false})));

    // the office — bottom centre, flashing "YOU ARE HERE"
    C.add(this.panel(360,470,180,55,'#1a0d0d','#8b1e18'));
    const you=this.text('◉ YOU ARE HERE // OFFICE',{left:374,top:486,fontSize:14,fill:'#ff5a50'});
    C.add(you);
    const yo=()=>{ you.set({opacity:.4+Math.abs(Math.sin(this.officeT+=.06))*.6}); C.requestRenderAll();
      this.animations.push(requestAnimationFrame(yo)); };
    this.animations.push(requestAnimationFrame(yo));

    // live robot blips placed at actual positions mapped into map coordinates
    const mapPos=(p,i)=>{ const x=120 + (p[0]+12)/24*640 + (i%2)*20, y=105 + (p[1]+12)/28*330;
      return { left:Math.max(30,Math.min(830,x)), top:Math.max(30,Math.min(500,y)) }; };
    Object.entries(this.state.robotPositions||{}).forEach(([id,p],i)=>{
      const robot=this.state.robots[id];
      if(!robot) return;
      const m=mapPos(p,i);
      const ring=new fabric.Circle({left:m.left-6,top:m.top-6,radius:14,fill:'transparent',stroke:robot.color,strokeWidth:2,opacity:.6,selectable:false});
      const blip=new fabric.Circle({left:m.left,top:m.top,radius:9,fill:robot.color,stroke:'#fff',strokeWidth:2,shadow:new fabric.Shadow({color:robot.color,blur:12}),selectable:false});
      const tag=this.text(robot.name,{left:m.left+16,top:m.top-8,fontSize:12,fill:robot.color,backgroundColor:'rgba(0,0,0,.75)'});
      C.add(ring,blip,tag);
      const pulse=()=>{ ring.set({radius:12+Math.abs(Math.sin(this.time*.8+i))*6,opacity:.7-Math.abs(Math.sin(this.time*.8+i))*.4});
        blip.set({radius:8+Math.abs(Math.sin(this.time*.8+i))*2}); C.requestRenderAll();
        this.animations.push(requestAnimationFrame(pulse)); };
      this.animations.push(requestAnimationFrame(pulse));
    });
    this.time=0; this.officeT=0;
  }
}
function $(id){return document.getElementById(id);}
