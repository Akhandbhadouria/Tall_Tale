import * as THREE from 'three';
import CameraControls from 'camera-controls';
import {gsap} from 'gsap';

CameraControls.install({THREE});
type XYZ = [number, number, number];
export interface CameraBeat {
  time: number;
  action: string;
  subject: string;
  // Eye offset from the moving subject's feet. Changing x/z tracks or dollies.
  eye: XYZ;
  // Pan and tilt offsets in world metres relative to the framing centre.
  aim?: XYZ;
  orbitDegrees?: number;
  crane?: number;
  handheld?: number;
  drift?: number;
  fov: number;
}
export interface Subject {feet: THREE.Vector3; height: number; width: number}
export interface Stage {
  subject(id:string, time:number):Subject;
  floor(x:number,z:number):number;
  obstacles:THREE.Box3[];
}
const ease=gsap.parseEase('sine.inOut');
const up=new THREE.Vector3(0,1,0);

// A stateless, seekable timeline. evaluate() also works without a DOM or renderer.
export class CinematicCamera {
  private rail:THREE.CatmullRomCurve3;
  constructor(private beats:CameraBeat[], private stage:Stage) {
    if(beats.length<2 || beats.some((b,i)=>i>0 && b.time<=beats[i-1].time)) throw Error('Camera beats require increasing times');
    this.rail=new THREE.CatmullRomCurve3(beats.map(b=>new THREE.Vector3(...b.eye)),false,'centripetal');
  }
  evaluate(frame:number,fps:number,aspect:number) {
    const t=THREE.MathUtils.clamp(frame/fps,this.beats[0].time,this.beats.at(-1)!.time);
    const indexAt=(s:number)=>{
      const next=this.beats.findIndex(b=>b.time>s);
      const i=next<0?this.beats.length-2:Math.max(0,next-1);
      return i+THREE.MathUtils.clamp((s-this.beats[i].time)/(this.beats[i+1].time-this.beats[i].time),0,1);
    };
    const phase=indexAt(t), i=Math.min(Math.floor(phase),this.beats.length-2);
    const a=this.beats[i], b=this.beats[i+1], k=ease(phase-i);
    const mix=(a:number,b:number)=>THREE.MathUtils.lerp(a,b,k);
    const sa=this.stage.subject(a.subject,t), sb=this.stage.subject(b.subject,t);
    const feet=sa.feet.clone().lerp(sb.feet,k), height=mix(sa.height,sb.height),width=mix(sa.width,sb.width);
    const target=feet.clone().addScaledVector(up,height*.53);
    const aim=new THREE.Vector3(...(a.aim??[0,0,0])).lerp(new THREE.Vector3(...(b.aim??[0,0,0])),k);
    const tgt=target.clone().add(aim);
    // A symmetric temporal filter carries rail velocity through unevenly timed knots.
    const offset=new THREE.Vector3();
    for(const [dt,w] of [[-.18,.25],[0,.5],[.18,.25]]) offset.addScaledVector(this.rail.getPoint(indexAt(t+dt)/(this.beats.length-1)),w);
    offset.applyAxisAngle(up,THREE.MathUtils.degToRad(mix(a.orbitDegrees??0,b.orbitDegrees??0)));
    offset.y+=mix(a.crane??0,b.crane??0);
    const drift=mix(a.drift??0,b.drift??0), shake=mix(a.handheld??0,b.handheld??0);
    offset.x+=drift*Math.sin(.83*t)+shake*Math.sin(7.1*t);
    offset.y+=drift*.4*Math.cos(.59*t)+shake*.65*Math.sin(5.7*t);
    const pos=feet.clone().add(offset);
    pos.y=Math.max(pos.y,this.stage.floor(pos.x,pos.z)+.4);
    const fov=THREE.MathUtils.clamp(mix(a.fov,b.fov),36,65);
    // Solve distance for the subject envelope against a safe portrait frustum.
    const back=pos.clone().sub(tgt).normalize(), right=up.clone().cross(back).normalize();
    const vertical=back.clone().cross(right), tan=Math.tan(THREE.MathUtils.degToRad(fov/2));
    let minimumDistance=0.35;
    for(const y of [0,height]) for(const side of [-1,1]){
      const corner=feet.clone().addScaledVector(up,y).addScaledVector(right,side*width/2).sub(tgt);
      minimumDistance=Math.max(minimumDistance,corner.dot(back)+Math.max(Math.abs(corner.dot(right))/(aspect*tan*.81),Math.abs(corner.dot(vertical))/(tan*.78)));
    }
    let distance=Math.max(minimumDistance,pos.distanceTo(tgt));
    pos.copy(tgt).addScaledVector(back,distance);
    // Ray swept against clearance-expanded proxies. Reject conflicting framing
    // and collision constraints so an invalid beat cannot silently render.
    const ray=new THREE.Ray(tgt,back);
    for(const box of this.stage.obstacles){
      const hit=ray.intersectBox(box,new THREE.Vector3());
      if(hit && hit.distanceTo(tgt)<distance) {
        const limit=hit.distanceTo(tgt)-.16;
        if(limit<minimumDistance || box.containsPoint(tgt)) throw Error('Obstructed camera beat: '+a.action);
        distance=limit;pos.copy(tgt).addScaledVector(back,distance);
      }
    }
    if(pos.y<this.stage.floor(pos.x,pos.z)+0.15) throw Error('Insufficient ground clearance: '+a.action);
    return {pos,tgt,fov};
  }
  bind(camera:THREE.PerspectiveCamera){
    const controls=new CameraControls(camera);
    return {apply:(view:ReturnType<CinematicCamera['evaluate']>)=>{
      camera.fov=view.fov;camera.updateProjectionMatrix();
      controls.setLookAt(view.pos.x,view.pos.y,view.pos.z,view.tgt.x,view.tgt.y,view.tgt.z,false);
      controls.update(0);camera.updateMatrixWorld();
    },dispose:()=>controls.dispose()};
  }
}
