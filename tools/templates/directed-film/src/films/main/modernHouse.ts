import * as THREE from 'three';
import {rng} from '../../anime/hillside/grass';
import {rbox,surface} from '../../engine/sets';

export type Fixture='door'|'blinds'|'lights';
export function modernHouse(x:number,z:number,seed:number,apartment=false){
  const g=new THREE.Group();g.position.set(x,0,z);
  const grain=new Uint8Array(128*128),random=rng(seed);
  for(let i=0;i<grain.length;i++)grain[i]=Math.round(176+random()*65);
  const finish=new THREE.DataTexture(grain,128,128,THREE.RedFormat);
  const tint=new Uint8Array(128*128*4);
  for(let i=0;i<grain.length;i++){
    const x=i%128,y=Math.floor(i/128);
    const tone=220+.20*(grain[i]-176)+5*Math.sin(2*Math.PI*x/128)*Math.cos(4*Math.PI*y/128);
    tint.set([tone,tone-1,tone-3,255],i*4);
  }
  const wash=new THREE.DataTexture(tint,128,128);
  wash.colorSpace=THREE.SRGBColorSpace;wash.wrapS=wash.wrapT=THREE.RepeatWrapping;wash.magFilter=THREE.LinearFilter;wash.needsUpdate=true;
  finish.wrapS=finish.wrapT=THREE.RepeatWrapping;finish.magFilter=THREE.LinearFilter;finish.needsUpdate=true;
  const wall=new THREE.MeshStandardMaterial({color:(apartment?['#afbeb5','#b5aa99']:['#c7ab91','#a3b6ad','#b2bec5','#dfc8a2','#c19883'])[Math.abs(seed)%(apartment?2:5)],map:wash,bumpMap:finish,bumpScale:.012,roughness:.88});
  const cedar=surface('wood',{base:['#936949','#805a40','#a87952'][Math.abs(seed)%3],seed,bump:.022});
  const stone=surface('slabs',{base:'#aca698',seed,bump:.018});
  const frame=new THREE.MeshStandardMaterial({color:'#38403d',metalness:.38,roughness:.42});
  const interior=new THREE.MeshStandardMaterial({color:'#ac9680',roughness:.9});
  const pane=new THREE.MeshPhysicalMaterial({color:'#abc9d1',transparent:true,opacity:.27,roughness:.12,metalness:.12,clearcoat:1,depthWrite:false});
  const lamp=new THREE.MeshStandardMaterial({color:'#ffeece',emissive:'#ffc686',emissiveIntensity:.08});
  const box=(w:number,h:number,d:number,m:THREE.Material,a:number,b:number,c:number,parent:THREE.Object3D=g)=>rbox(w,h,d,m,parent,a,b,c,.018);
  const doorPivot=new THREE.Group();doorPivot.position.set(-2.37,0,2.02);g.add(doorPivot);
  const door=box(1.14,2.18,.105,cedar,.57,1.09,0,doorPivot);
  box(.045,.42,.09,frame,1,1.06,.1,doorPivot);
  door.userData.fixture='door';
  const blindRails:THREE.Group[]=[];
  function windowBay(y:number,a:number,w:number){
    const c=2.03,h=1.42;
    box(w+.24,.12,.4,stone,a,y-h/2-.04,c);
    for(const side of [-1,1])box(.07,h,.15,frame,a+side*w/2,y,c);
    for(const side of [-1,1])box(w,.07,.15,frame,a,y+side*h/2,c);
    const glass=box(w-.07,h-.08,.025,pane,a,y,c+.016);glass.userData.fixture='blinds';
    box(.045,h,.11,frame,a+.14*w,y,c+.065);
    const blinds=new THREE.Group();blinds.position.set(a,y+h/2-.08,c-.17);g.add(blinds);blindRails.push(blinds);
    for(let i=0;i<9;i++)box(w-.13,.065,.055,cedar,0,-i*.143,0,blinds);
    box(w+.2,.18,.66,interior,a,y-.52,1.17);
    const curtain=new THREE.MeshStandardMaterial({color:'#d7cbb6',roughness:.98});
    for(const side of [-1,1])for(let fold=0;fold<4;fold++)
      box(.085,h-.12,.09,curtain,a+side*(w/2-.1-fold*.074),y,1.56+.038*Math.cos(fold*2));

  }
  const levels=apartment?3:2;
  for(let level=0;level<levels;level++){
    const y=level*2.75, w=level&&!apartment?4.9:6, left=-w/2,right=w/2;
    box(w,2.75,.18,interior,0,y+1.375,-1.88);
    for(const side of [-1,1])box(.18,2.75,4,wall,side*(w/2-.09),y+1.375,0);
    box(w+.24,.18,4.36,stone,0,y+2.7,0);
    const a=level?-.12:.92, ww=level?3.1:2.2, low=.75,high=2.17;
    const panel=(lo:number,hi:number,bottom:number,top:number)=>{
      if(hi>lo)box(hi-lo,top-bottom,.22,wall,(hi+lo)/2,y+(bottom+top)/2,1.9);
    };
    if(level===1&&!apartment){
      for(let i=0;i<9;i++)box(.055,2.54,.075,cedar,-2.34+i*.076,y+1.32,2.055);
    }
    if(level===0){
      panel(left,-2.37,0,2.65);panel(-1.23,a-ww/2,0,2.65);panel(-2.37,-1.23,2.18,2.65);
    }else panel(left,a-ww/2,0,2.65);
    panel(a+ww/2,right,0,2.65);panel(a-ww/2,a+ww/2,0,low);panel(a-ww/2,a+ww/2,high,2.65);
    windowBay(y+(low+high)/2,a,ww);
    if(level&&apartment){
      box(4,.13,1,stone,0,y+.07,2.41);
      for(let i=0;i<11;i++)box(.035,.92,.035,frame,-1.9+i*.38,y+.54,2.88);
      box(4,.055,.055,frame,0,y+1.02,2.88);
    }
  }
  box(1.85,.12,1.04,frame,-1.8,2.45,2.37);
  for(let i=0;i<6;i++)box(1.22,.07,.52,stone,-1.8,.038,2.35+i*.64);
  const fixture=box(.16,.27,.16,lamp,-.96,1.78,2.12);fixture.userData.fixture='lights';
  const light=new THREE.PointLight('#ffcc95',0,5);light.position.set(-1.05,1.87,2.65);g.add(light);
  for(let i=0;i<3;i++)box(.93,.08,1.8,frame,-1.02+i*1.05,levels*2.75+.15,-.2).rotation.x=-.15;
  const solid=new THREE.Box3(new THREE.Vector3(x-3.15,0,z-2.15),new THREE.Vector3(x+3.15,levels*2.75+.3,z+2.2));
  return {group:g,solid,update(door:number,blinds:number,lights:number){
    doorPivot.rotation.y=door*1.36;
    blindRails.forEach(b=>b.scale.y=.12+.88*blinds);
    light.intensity=4.2*lights;lamp.emissiveIntensity=.08+1.5*lights;
    interior.emissive.set('#f4c18d');interior.emissiveIntensity=.19*lights;
  }};
}
