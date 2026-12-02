// 3D jumpscare + 3D animated main-menu backdrop.
const T=window.THREE;

export class Jumpscare3D {
  constructor(host){
    this.host=host;
    this.canvas=document.createElement('canvas');
    this.canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:200;display:none;background:#000';
    host.appendChild(this.canvas);
    this.renderer=new T.WebGLRenderer({canvas:this.canvas,antialias:true});
    this.scene=new T.Scene();this.scene.background=new T.Color(0x000000);
    this.camera=new T.PerspectiveCamera(60,1,.1,50);this.camera.position.z=5;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
    this.face=null;this.active=false;this.t=0;
    addEventListener('resize',()=>this.resize());
  }
  resize(){const r=this.host.getBoundingClientRect();this.renderer.setSize(r.width,r.height,false);this.camera.aspect=r.width/r.height;this.camera.updateProjectionMatrix();}
  play(color){
    this.clear();
    const c=new T.Color(color);
    const g=new T.Group();
    const headMat=new T.MeshStandardMaterial({color:0x2b3639,metalness:.7,roughness:.5,emissive:0x000000});
    const head=new T.Mesh(new T.SphereGeometry(1.9,32,24),headMat);head.scale.set(1,1.15,.7);g.add(head);
    const jaw=new T.Mesh(new T.BoxGeometry(1.9,.9,.5),headMat);jaw.position.set(0,-1.5,.9);g.add(jaw);
    const eyeMat=new T.MeshBasicMaterial({color:c});
    this.eyes=[];[-.65,.65].forEach(x=>{
      const socket=new T.Mesh(new T.SphereGeometry(.45,16,12),new T.MeshBasicMaterial({color:0x050607}));
      socket.position.set(x,.45,1.5);g.add(socket);
      const eye=new T.Mesh(new T.SphereGeometry(.3,16,12),eyeMat);eye.position.set(x,.45,1.75);g.add(eye);this.eyes.push(eye);
      const glow=new T.PointLight(c,4,10,2);glow.position.set(x,.45,2.2);g.add(glow);
    });
    // open mouth with teeth
    const mouth=new T.Mesh(new T.BoxGeometry(1.5,.9,.2),new T.MeshBasicMaterial({color:0x060405}));mouth.position.set(0,-1.1,1.7);g.add(mouth);
    this.teeth=[];for(let i=0;i<9;i++){
      const tooth=new T.Mesh(new T.ConeGeometry(.09,.4,4),new T.MeshBasicMaterial({color:0xd8d4c4}));
      tooth.position.set(-.7+i*.175,-.85,1.82);tooth.rotation.x=Math.PI;this.teeth.push(tooth);g.add(tooth);
    }
    this.scene.add(g);this.face=g;
    const p=new T.PointLight(0xffffff,1.2,20,2);p.position.set(0,3,4);this.scene.add(p);
    this.canvas.style.display='block';this.active=true;this.t=0;
    this.resize();this.loop();
  }
  clear(){if(this.active)return;if(this.face){this.scene.remove(this.face);this.face=null;}}
  loop(){
    if(!this.active)return;
    this.t+=.016;
    if(this.face){this.face.rotation.z=Math.sin(this.t*30)*.06;
      this.face.position.x=Math.sin(this.t*24)*.12;this.face.position.y=Math.cos(this.t*19)*.1;
      this.face.scale.setScalar(1+Math.sin(this.t*9)*.05);
      this.eyes?.forEach(e=>e.scale.setScalar(1+Math.sin(this.t*14)*.25));
      this.teeth?.forEach((t,i)=>t.position.y=-.85+Math.sin(this.t*12+i)*.06);
    }
    this.renderer.render(this.scene,this.camera);
    requestAnimationFrame(()=>this.loop());
  }
  stop(){this.active=false;this.canvas.style.display='none';if(this.face){this.scene.remove(this.face);this.face=null;}}
}

export class Menu3D {
  constructor(canvas){
    this.canvas=canvas;
    if(!canvas)return;
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
    this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(50,1,.1,100);this.camera.position.set(0,1.5,11);
    this.scene.add(new T.AmbientLight(0x3a5058,1.2));
    const red=new T.PointLight(0xff3b30,3,18,2);red.position.set(-4,3,4);this.scene.add(red);
    const cyan=new T.PointLight(0x4ff0d0,2,18,2);cyan.position.set(4,2,3);this.scene.add(cyan);
    const mat=new T.MeshStandardMaterial({color:0x2c3b3e,metalness:.8,roughness:.4});
    this.robots=[];
    [-4.5,0,4.5].forEach((x,i)=>{
      const g=new T.Group();
      const body=new T.Mesh(new T.BoxGeometry(1.4,2.2,.8),mat);body.position.y=1.7;g.add(body);
      const head=new T.Mesh(new T.BoxGeometry(1,1,.9),mat);head.position.y=3.3;g.add(head);
      const eyesMat=new T.MeshBasicMaterial({color:[0xffb43b,0xff3b30,0x5ab8ff][i]});
      [-.25,.25].forEach(ex=>{const e=new T.Mesh(new T.BoxGeometry(.2,.12,.06),eyesMat);e.position.set(ex,3.35,.48);g.add(e);});
      const mouth=new T.Mesh(new T.BoxGeometry(.5,.08,.06),eyesMat);mouth.position.set(0,3.08,.48);g.add(mouth);
      [-1,1].forEach(s=>{const a=new T.Mesh(new T.BoxGeometry(.35,1.8,.35),mat);a.position.set(s*.9,1.7,0);g.add(a);});
      g.position.x=x;g.scale.setScalar(i===1?1.25:1);
      this.scene.add(g);this.robots.push(g);
    });
    const floor=new T.Mesh(new T.PlaneGeometry(40,30),new T.MeshStandardMaterial({color:0x0d171a,metalness:.3,roughness:.9}));
    floor.rotation.x=-Math.PI/2;floor.position.y=-.1;this.scene.add(floor);
    this.t=0;this.resize();addEventListener('resize',()=>this.resize());this.loop();
  }
  resize(){const r=this.canvas.getBoundingClientRect();if(!r.width)return;this.renderer.setSize(r.width,r.height,false);this.camera.aspect=r.width/r.height;this.camera.updateProjectionMatrix();}
  loop(){this.t+=.016;
    this.robots?.forEach((g,i)=>{g.rotation.y=Math.sin(this.t*.5+i)*.15;g.position.y=Math.sin(this.t*1.2+i)*.06;
      g.children[2]?.scale.y.setScalar?.(1+Math.sin(this.t*3+i)*.2);});
    this.camera.position.x=Math.sin(this.t*.2)*.6;
    this.camera.lookAt(0,2,0);
    this.renderer?.render(this.scene,this.camera);
    requestAnimationFrame(()=>this.loop());
  }
}
