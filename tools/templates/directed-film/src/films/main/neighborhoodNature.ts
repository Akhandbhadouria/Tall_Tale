import * as THREE from 'three';
import {drawPoles} from '../../anime/forest/meadowSet';
import {cloudDeck} from '../../anime/hillside/clouds';
import {drawBlades, makeBlades} from '../../anime/hillside/grass';
import {drawTree, plant} from '../../anime/hillside/trees';
import {wind} from '../../anime/hillside/wind';

export function buildNature(root: THREE.Object3D, ground: (x:number)=>number) {
  const painters: ((t:number)=>void)[] = [];
  const cards: THREE.MeshBasicMaterial[] = [];
  function animated(w:number,h:number,paint:(g:CanvasRenderingContext2D,t:number)=>void) {
    const c=document.createElement('canvas'); c.width=w; c.height=h;
    const g=c.getContext('2d')!;
    const map=new THREE.CanvasTexture(c);
    map.colorSpace=THREE.SRGBColorSpace;
    painters.push(t=>{g.clearRect(0,0,w,h);g.save();paint(g,t);g.restore();map.needsUpdate=true;});
    return map;
  }
  function place(map:THREE.CanvasTexture,x:number,z:number,w:number,h:number,y=ground(x)) {
    const mat=new THREE.MeshBasicMaterial({map,transparent:true,alphaTest:0.06,side:THREE.DoubleSide});
    const plane=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);
    plane.position.set(x,y+h/2,z);plane.layers.set(1);root.add(plane);cards.push(mat);
    return plane;
  }
  const look={filter:'saturate(0.78)',hz:0.08,hzCol:'#d1dad7',blur:0};
  const specimens=['birch','oak','shrub'].map((id,i)=>{
    const tree=plant(id,19+i,192,371,0.52,0,look,0.65);
    return animated(384,384,(g,t)=>drawTree(g,tree,t,0,0));
  });
  const blades=makeBlades({seed:18,w:320,y0:62,y1:70,n:220,size0:12,size1:25,par:()=>0,hz:0.1,clumps:17});
  const grass=animated(320,72,(g,t)=>drawBlades(g,blades,t,0,0));
  const poles=animated(560,380,(g,t)=>{
    g.scale(1.8,1.8);g.translate(-330,-310);drawPoles(g,0.5,t,x=>wind(x,t));
  });
  for(const [i,[x,z]] of [[-12,-2],[-8,-11],[-4,-16],[1.2,-7],[9.9,-5],[14,-8],[24,-5],[34,-6],[38,-8]].entries()){
    place(specimens[i%2],x,z,6.8,6.8);
    place(specimens[2],x-0.9,z+0.6,2.6,2.6);
    place(grass,x-0.8,z+1.1,3.3,0.63);
  }
  for(const [x,z] of [[3.85,-1.55],[8.8,-1.6],[-10.35,1.35],[26.85,-1.9],[32.25,-1.8]]){
    place(specimens[2],x,z,1.85,1.85);place(grass,x,z+0.26,1.85,0.39);
  }
  for(const x of [-12,2,16,30]) place(poles,x,-8.8,14,9.5);
  const deck=cloudDeck(1280,420,[[155,302,0.88,0.24,0.83],[532,242,0.7,0.35,0.82],[1000,344,1.17,0.16,1]],{x:50,y:20},17);
  const cloudMap=new THREE.CanvasTexture(deck);cloudMap.colorSpace=THREE.SRGBColorSpace;
  const clouds=[-54,0,54].map(x=>place(cloudMap,x,-48,54,17,5));
  return (t:number,rain:number,environment:string)=>{
    painters.forEach(paint=>paint(t));
    const light=0.94-0.52*rain;
    cards.forEach(m=>m.color.setRGB(light,light,light*(1+0.18*rain)));
    for(const material of cards){
      const kind=material.map===grass?'grass':material.map===poles?'poles':material.map===specimens[2]?'bushes':material.map===cloudMap?'clouds':'trees';
      material.visible=!environment.toLowerCase().includes('no '+kind);
    }
    clouds.forEach((c,i)=>{c.position.x=(i-1)*54+Math.sin(t*0.027)*3;c.material.opacity=0.63-0.25*rain;});
  };
}
