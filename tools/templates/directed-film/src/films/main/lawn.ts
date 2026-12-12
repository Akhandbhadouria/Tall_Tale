import * as THREE from 'three';
import {rng} from '../../anime/hillside/grass';

// One indexed mesh for the close lawn. Blade width, colour and lean vary by tuft.
export function lawn() {
  const random=rng(641), positions:number[]=[], colors:number[]=[], indices:number[]=[];
  const root=new THREE.Color('#365330'), tip=new THREE.Color();
  for(let tuft=0;tuft<22000;tuft++){
    const x=-17+random()*49,z=-3.8+random()*15;
    // Leave room for the footpath leading to each porch.
    if(z<.4 && Math.abs(((x+7.8+80)%8)-4)<.72)continue;
    const h=.055+.09*random(),phase=random()*Math.PI*2;
    tip.setHSL(.20+random()*.045,.33+random()*.19,.29+random()*.17,THREE.SRGBColorSpace);
    for(let b=0;b<7;b++){
      const a=phase+2.4*b,dx=Math.cos(a),dz=Math.sin(a);
      const px=x+dx*.038,pz=z+dz*.038,w=.006+random()*.007;
      const n=positions.length/3;
      positions.push(px-w*dz,0,pz+w*dx,px+w*dz,0,pz-w*dx,px+dx*.07,h*(.7+random()*.5),pz+dz*.07);
      colors.push(root.r,root.g,root.b, root.r,root.g,root.b, tip.r,tip.g,tip.b);
      indices.push(n,n+1,n+2);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);
  const time={value:0};
  const mat=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.lawnTime=time;
    shader.vertexShader='uniform float lawnTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n transformed.x+=position.y*(0.19*sin(position.x*.9+position.z*.65+lawnTime*1.6)+0.07*sin(position.z*2.1+lawnTime*2.8));');
  };
  const mesh=new THREE.Mesh(geo,mat);
  return {mesh,update(t:number,visible:boolean){time.value=t;mesh.visible=visible;}};
}
