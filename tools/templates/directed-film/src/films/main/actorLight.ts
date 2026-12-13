import * as THREE from 'three';
import type {Actor} from '../../engine/cast';

// Reconstruct a curved cloth highlight across the painted torso. Keep ink and
// the white face intact; ground bounce and sky fill follow the shot's palette.
export function actorLight(actor:Actor){
  const m=actor.colorMat;
  const light={value:new THREE.Color()},direction={value:new THREE.Vector2()},fill={value:.8};
  m.uniforms.clothLight=light;m.uniforms.clothDirection=direction;m.uniforms.clothFill=fill;
  m.fragmentShader='uniform vec3 clothLight; uniform vec2 clothDirection; uniform float clothFill;\n'+m.fragmentShader.replace('gl_FragColor = vec4(',`
    vec2 q=(vUv-vec2(.5,.43))*vec2(3.1,2.3);
    vec3 n=normalize(vec3(q.x,q.y,sqrt(max(.08,1.-dot(q,q)))));
    vec3 L=normalize(vec3(clothDirection,.65));
    float cloth=smoothstep(.012,.095,max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)));
    float gloss=pow(max(dot(n,normalize(L+vec3(0,0,1))),0.),12.);
    c.rgb*=mix(vec3(1.),vec3(clothFill)+clothLight*(.18+.32*max(dot(n,L),0.)),cloth);
    c.rgb+=cloth*clothLight*gloss*.082;
    gl_FragColor = vec4(`);
  return (color:THREE.Color,side:number,intensity:number)=>{
    light.value.copy(color).multiplyScalar(Math.min(1.5,intensity*.52));
    direction.value.set(side,.64);fill.value=.65+.12*Math.min(intensity,2.8);
  };
}
