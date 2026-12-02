// Simple cinematic 3D renderer for opening cutscenes.
const T=window.THREE;

export class Cutscene3D {
  constructor(canvas){
    this.canvas=canvas;
    this.renderer=new T.WebGLRenderer({canvas,antialias:true});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
    this.scene=new T.Scene();this.scene.background=new T.Color(0x020506);
    this.scene.fog=new T.FogExp2(0x020506,.035);
    this.camera=new T.PerspectiveCamera(55,1,.1,80);
    this.scene.add(new T.AmbientLight(0x6a8a90,.7));
    const red=new T.PointLight(0xff3b30,3,20,2);red.position.set(-5,3,2);this.scene.add(red);
    const cyan=new T.PointLight(0x4ff0d0,2,20,2);cyan.position.set(5,2,1);this.scene.add(cyan);
    // floor + wall suggestion
    const floor=new T.Mesh(new T.PlaneGeometry(40,40),new T.MeshStandardMaterial({color:0x0d171a,roughness:.9}));
    floor.rotation.x=-Math.PI/2;this.scene.add(floor);
    // three robot silhouettes
    const mat=new T.MeshStandardMaterial({color:0x263234,metalness:.7,roughness:.5});
    this.figures=[];
    [-5,0,5].forEach((x,i)=>{
      const g=new T.Group();
      const body=new T.Mesh(new T.BoxGeometry(1.2,2,.7),mat);body.position.y=1.6;g.add(body);
      const head=new T.Mesh(new T.BoxGeometry(.9,.8,.8),mat);head.position.y=3.1;g.add(head);
      const eyeMat=new T.MeshBasicMaterial({color:[0xffb43b,0xff3b30,0x5ab8ff][i]});
      [-.22,.22].forEach(ex=>{const e=new T.Mesh(new T.BoxGeometry(.18,.1,.05),eyeMat);e.position.set(ex,3.15,.42);g.add(e);});
      g.position.set(x,0,-4-Math.abs(i-1));g.scale.setScalar(i===1?1.2:1);
      this.scene.add(g);this.figures.push(g);
    });
    this.t=0;this.active=false;this.resize();addEventListener('resize',()=>this.resize());
  }
  resize(){const r=this.canvas.getBoundingClientRect();if(!r.width)return;this.renderer.setSize(r.width,r.height,false);this.camera.aspect=r.width/r.height;this.camera.updateProjectionMatrix();}
  start(){this.active=true;this.t=0;this.resize();this.loop();}
  stop(){this.active=false;}
  loop(){if(!this.active)return;this.t+=.016;
    this.camera.position.set(Math.sin(this.t*.25)*1.5,2,7-this.t*.25);
    this.camera.lookAt(0,2,-4);
    this.figures.forEach((g,i)=>{g.rotation.y=Math.sin(this.t*.4+i)*.12;g.position.y=Math.sin(this.t+i)*.04;});
    this.renderer.render(this.scene,this.camera);
    requestAnimationFrame(()=>this.loop());
  }
}
