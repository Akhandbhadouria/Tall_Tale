import {actorLight} from './actorLight';
import * as THREE from 'three';
import {CinematicCamera,type CameraBeat} from '../../engine/cinematic';
import {Actor,type Face,type Pose} from '../../engine/cast';
import {travel,idle,compose,faceTrack} from '../../engine/motion';
import {surface,PaintedSky} from '../../engine/sets';
import {buildNature} from './neighborhoodNature';
import {modernHouse,type Fixture} from './modernHouse';
import {lawn} from './lawn';
import {getRemotionEnvironment} from 'remotion';
import script from './directions.json';
import dialogueTimes from './dialogueTimes.json';
const dialogue=dialogueTimes as {speaker:string;start:number;end:number}[];

type Scene=typeof script.scenes[number];
const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
const ease=THREE.MathUtils.smoothstep;
const has=(s:string,r:RegExp)=>r.test(s.toLowerCase());
const vector=(s:string,key:string)=>{
  const m=s.match(new RegExp(key+'\\s*[:=]?\\s*\\(\\s*(-?[\\d.]+)\\s*,\\s*(-?[\\d.]+)\\s*,\\s*(-?[\\d.]+)\\s*\\)','i'));
  return m ? [Number(m[1]),Number(m[2]),Number(m[3])] as [number,number,number] : undefined;
};
function shot(s:Scene,last:boolean):CameraBeat{
  const c=s.camera.toLowerCase(), text=last?(c.split(/ending|ends? in|end at/).at(-1)??c):c.split(/ending|ends? in|end at/)[0];
  const wide=/wide|establish/.test(text), close=/close|tight/.test(text);
  const speed=/brisk|fast|quick/.test(c)?1.5:/slow|gentle/.test(c)?.65:1;
  const push=/dolly|push|zoom in/.test(c), back=/pull back|zoom out/.test(c);
  const z=(wide?11:close?3.6:6.4)+(last?speed*(back?2:push?-1.45:-.24):0);
  return {time:last?s.end:s.start,action:s.title+' / '+s.purpose,subject:s.subject,
    eye:vector(c,last?'end':'start')??[last?.5*speed:-.5,/low.angle/.test(c)?1:/overhead|high.angle/.test(c)?5:1.8,z],
    fov:wide?55:close?43:50,aim:vector(c,'aim')??[last&&/pan/.test(c)?.65:0,last&&/tilt/.test(c)?.3:0,0],
    orbitDegrees:last&&/orbit|arc/.test(c)?22*speed:0,crane:last&&/crane|rise/.test(c)?2:0,
    handheld:/handheld/.test(c)?.022:0,drift:/drift|hold|dialogue/.test(c+' '+s.transition.toLowerCase())?.035:0};
}

export class DirectedFilm {
  private renderer:THREE.WebGLRenderer;
  private world=new THREE.Scene();
  private camera=new THREE.PerspectiveCamera(50,9/16,.05,250);
  private actorLights:ReturnType<typeof actorLight>[]=[];
  private cast:Actor[]=[];
  private floor=new THREE.Mesh(new THREE.PlaneGeometry(160,120),surface('grass',{seed:11}));
  private sky=new PaintedSky();
  private key=new THREE.DirectionalLight('#fff0d8',2.2);
  private houses=new THREE.Group();
  private buildings:ReturnType<typeof modernHouse>[]=[];
  private turf=lawn();
  private events:{at:number;index:number;fixture:Fixture;value:number}[]=[];
  private preview=new Map<string,number>();
  private detach=()=>{};
  private particles:THREE.Points;
  private nature:ReturnType<typeof buildNature>;
  private rig:CinematicCamera;
  private control:ReturnType<CinematicCamera['bind']>;
  constructor(canvas:HTMLCanvasElement,o:{width:number;height:number;scale:number}){
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:true});
    this.renderer.setSize(o.width*o.scale,o.height*o.scale,false);this.renderer.shadowMap.enabled=true;
    this.camera.aspect=o.width/o.height;this.camera.layers.enableAll();
    this.world.add(this.sky.mesh,this.key,new THREE.HemisphereLight('#e3eef8','#958777',1.8));
    // The paint shader expects metres. PlaneGeometry supplies normalized UVs,
    // which would stretch a single patch of turf across the entire street.
    const groundUV=this.floor.geometry.attributes.uv;
    for(let i=0;i<groundUV.count;i++) groundUV.setXY(i,groundUV.getX(i)*160,groundUV.getY(i)*120);
    groundUV.needsUpdate=true;
    this.floor.rotation.x=-Math.PI/2;this.floor.receiveShadow=true;this.world.add(this.floor);
    this.world.add(this.turf.mesh);
    for(const [i,x] of [-10,-2,6,14,22].entries()){
      const block=script.scenes.some(s=>/apartment|flats|office building/i.test(s.environment));
      const house=modernHouse(x,-6,x+21,i===3||(block&&i===1));
      this.buildings.push(house);this.houses.add(house.group);
    }
    for(const s of script.scenes){
      const actor=script.actors.indexOf(s.subject),x=this.motion(actor,s.start).pos.x;
      const index=this.buildings.reduce((best,b,i)=>Math.abs(b.group.position.x-1.8-x)<Math.abs(this.buildings[best].group.position.x-1.8-x)?i:best,0);
      const clauses=s.actions.split(/[,.;]|\bthen\b/i);
      clauses.forEach((clause,i)=>{
        if(/\b(no|not|never|without)\b|doesn.t/i.test(clause))return;
        const at=s.start+(s.end-s.start)*(i+.25)/clauses.length;
        const add=(fixture:Fixture,value:number)=>this.events.push({at,index,fixture,value});
        if(/opens? (?:the |a |front |entry )*door/i.test(clause))add('door',1);
        if(/(?:closes?|shuts?) (?:the |a |front |entry )*door/i.test(clause))add('door',0);
        if(/(?:lowers?|closes?|draws?) (?:the )?blinds/i.test(clause))add('blinds',1);
        if(/(?:raises?|opens?) (?:the )?blinds/i.test(clause))add('blinds',0);
        if(/(?:turns?|switches?).*lights?/i.test(clause)&&/\b(on|off)\b/i.test(clause))add('lights',/\bon\b/i.test(clause)?1:0);
      });
    }
    if(!getRemotionEnvironment().isRendering){
      const pick=(event:PointerEvent)=>{
        const r=canvas.getBoundingClientRect(),ray=new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2((event.clientX-r.left)/r.width*2-1,1-(event.clientY-r.top)/r.height*2),this.camera);
        if(!this.houses.visible)return;
        const mesh=ray.intersectObjects(this.houses.children,true)[0]?.object;
        const fixture=mesh?.userData.fixture as Fixture|undefined;
        if(!mesh||!fixture)return;
        let root=mesh;while(root.parent&&root.parent!==this.houses)root=root.parent;
        const i=this.houses.children.indexOf(root);
        const key=i+fixture;
        this.preview.set(key,(this.preview.get(key)??this.fixtureAt(i,fixture,this.lastTime))>.5?0:1);
        this.updateBuildings(this.lastTime);
        this.renderer.render(this.world,this.camera);
      };
      canvas.addEventListener('pointerdown',pick);this.detach=()=>canvas.removeEventListener('pointerdown',pick);
    }
    this.world.add(this.houses);this.key.castShadow=true;
    this.nature=buildNature(this.world,()=>0);
    for(const [i] of script.actors.entries()){
      const col=['#bc834f','#487b88','#7a678a'][i%3];
      const a=new Actor({body:col,shirt:'#e7ddcc',hat:'none',hatColor:col,hair:'#403730',height:1.55,seed:i+1,
        toon:{body:col,pattern:i%2?'vest':'overalls',sleeve:'rolled',collarCol:'#e6dbc7',hair:'parted',patCol:'#455765'}});
      this.actorLights.push(actorLight(a));this.cast.push(a);this.world.add(a.mesh,a.blob);
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(180*3),3));
    this.particles=new THREE.Points(geo,new THREE.PointsMaterial({size:.04,transparent:true,depthWrite:false}));this.world.add(this.particles);
    const beats:CameraBeat[]=[];
    script.scenes.forEach((s,i)=>{
      const first=shot(s,false),last=shot(s,true);
      if(i){const glide=has(script.scenes[i-1].transition,/slow|glide/)?0.28:0.16;first.time+=(s.end-s.start)*glide;}
      beats.push(first,last);
    });
    this.rig=new CinematicCamera(beats,{floor:()=>0,obstacles:this.buildings.map(b=>b.solid.clone().expandByScalar(.1)),
      subject:(id,t)=>({feet:this.motion(script.actors.indexOf(id),t).pos,height:1.98,width:1.25})});
    this.control=this.rig.bind(this.camera);
  }
  private lastTime=0;
  private fixtureAt(index:number,fixture:Fixture,t:number){
    let from=0,to=0,start=-1;
    const sample=(time:number)=>THREE.MathUtils.lerp(from,to,ease(time,start,start+.75));
    for(const e of this.events){
      if(e.at>t)break;
      if(e.index===index&&e.fixture===fixture){from=sample(e.at);to=e.value;start=e.at;}
    }
    return sample(t);
  }
  private updateBuildings(t:number){
    this.buildings.forEach((b,i)=>{
      const value=(f:Fixture)=>this.preview.get(i+f)??this.fixtureAt(i,f,t);
      b.update(value('door'),value('blinds'),value('lights'));
    });
  }
  private motion(i:number,t:number){
    let from=V(i*1.8,0,0);
    for(const s of script.scenes){
      const named=script.actors.filter(n=>s.actions.toLowerCase().includes(n.toLowerCase()));
      const active=named.length?named.includes(script.actors[i]):i===0;
      const moving=active&&has(s.actions,/\b(walk|run|step|approach)\w*/);
      const to=from.clone();if(moving)to.x+=(has(s.actions,/left/)?-1:1)*(has(s.actions,/run/)?3.2:1.65);
      if(t<s.end||s===script.scenes.at(-1))return travel(t,{from,to,t0:s.start,t1:moving?s.end:s.start,gait:has(s.actions,/run/)?'run':'walk'},V(1,0,0));
      from=to;
    }
    throw Error('Empty timeline');
  }
  frame(t:number,fps:number){
    const idx=script.scenes.findIndex(s=>t<s.end);
    const s=script.scenes[idx<0?script.scenes.length-1:idx], local=t-s.start;
    const prev=script.scenes[Math.max(0,idx-1)];
    const blend=ease(local,0,Math.min(.9,(s.end-s.start)/3));
    const weather=(a:Scene)=>has(a.environment,/rain|storm/)?1:0;
    const rain=THREE.MathUtils.lerp(weather(prev),weather(s),blend);
    const cam=this.rig.evaluate(Math.round(t*fps),fps,this.camera.aspect);this.control.apply(cam);
    this.cast.forEach((a,i)=>{
      const m=this.motion(i,t);a.place(m.pos.x,0,m.pos.z,this.camera);
      const mood=(row:Scene):Face=>has(row.expressions,/panic|terrified/)?'panic':has(row.expressions,/worri|anxious|fear/)?'worried':has(row.expressions,/smil|happy|relie/)?'happy':has(row.expressions,/shock|surpris/)?'shock':has(row.expressions,/angry/)?'angry':'neutral';
      const name=script.actors[i].toLowerCase();
      const personal=(text:string)=>text.split(/[.;]/).filter(c=>c.toLowerCase().includes(name)||!script.actors.some(actor=>c.toLowerCase().includes(actor.toLowerCase()))).join(' ');
      const actions=personal(s.actions);
      const voice=dialogue.find(line=>line.speaker===script.actors[i]&&line.start<=t&&line.end>t);
      const pose:Pose={face:mood(s),arms:has(actions,/point/)?'point':has(actions,/rais|wave/)?'up':has(actions,/cross/)?'cross':'down',
        talk:voice?.start!==undefined?(0.5+0.45*Math.sin((t-voice.start)*26)):0,look:has(s.expressions,/left/)?-.7:has(s.expressions,/right/)?.7:0};
      if(has(actions,/crouch|kneel/))pose.legs='crouch';
      if(has(actions,/sit/))pose.legs='sit';
      a.draw(compose({face:"neutral"},m.pose,idle(t,i+1),pose,faceTrack(t,[[0,mood({...prev,expressions:personal(prev.expressions)})],[s.start,mood({...s,expressions:personal(s.expressions)})]],i+1)));
    });
    const light=(a:Scene)=>new THREE.Color(has(a.lighting,/cool|moon|night/)?'#9fb5da':has(a.lighting,/warm|sunset/)?'#ffbd81':'#fff1d7');
    this.key.color.copy(light(prev)).lerp(light(s),blend);
    const intensity=(a:Scene)=>has(a.lighting,/dim|night/)?0.75:has(a.lighting,/bright|sun/)?2.8:1.8;
    this.key.intensity=THREE.MathUtils.lerp(intensity(prev),intensity(s),blend);
    const side=(a:Scene)=>has(a.lighting,/right/)?8:-8;
    this.key.position.set(THREE.MathUtils.lerp(side(prev),side(s),blend),9,6);
    this.actorLights.forEach(update=>update(this.key.color,this.key.position.x/8,this.key.intensity));
    this.sky.mesh.position.copy(cam.pos);this.sky.mat.uniforms.uTime.value=t;
    this.sky.mat.uniforms.uCover.value=.44+.45*rain;
    this.sky.mat.uniforms.uTop.value.set('#5297c9').lerp(new THREE.Color('#384759'),rain);
    this.houses.visible=!has(s.environment,/open meadow|open forest|no (houses|buildings)/);
    this.lastTime=t;this.updateBuildings(t);
    this.turf.update(t,!/no grass/i.test(s.environment));
    this.nature(t,rain,s.environment);
    const sparks=s.impact||has(s['sfx/vfx'],/sparks?/),dust=has(s['sfx/vfx'],/dust|smoke/);
    const burst=sparks?Math.max(0,1-Math.abs(local-(s.end-s.start)/2)*4):0;
    const mat=this.particles.material as THREE.PointsMaterial;
    mat.opacity=Math.max(rain*.45,burst,dust?.3:0);mat.color.set(burst?'#ffbe63':dust?'#c9b6a0':'#cbdde9');
    this.particles.visible=mat.opacity>.001;
    if(this.particles.visible){
      const pos=this.particles.geometry.attributes.position as THREE.BufferAttribute;
      for(let i=0;i<pos.count;i++){
        const f=(i*.6180339+t*(rain?1.2:.4))%1;
        pos.setXYZ(i,cam.tgt.x+Math.sin(i*32.17)*(burst?1:7)+f*.35,(rain?1-f:f)*(burst?1.9:6),cam.tgt.z+Math.sin(i*11.83)*4);
      }
      pos.needsUpdate=true;this.particles.frustumCulled=false;
    }
    this.renderer.render(this.world,this.camera);
  }
  dispose(){this.detach();this.control.dispose();this.renderer.dispose();}
}
