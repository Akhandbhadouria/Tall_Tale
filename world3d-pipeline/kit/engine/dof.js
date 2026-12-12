// Depth of field (thin lens): a half-resolution depth pass + a gather blur that only lets a sample spread onto a
// pixel if that sample's own blur circle reaches it (no halos of sharp subjects onto a soft background).
//   aperture = the blur radius (fraction of frame height) of a point at infinity, set per frame from the lens:
//   CoC_inf = f^2 / (N (s - f)) on a 30 mm sensor.  Transparent / additive things (light shafts, sprites) don't
//   write depth, so they never become a false focus plane.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export class DofPass extends Pass {
  constructor(scene, camera, W, H) {
    super();
    this.scene = scene; this.camera = camera;
    this.rt = new THREE.WebGLRenderTarget(Math.ceil(W / 2), Math.ceil(H / 2), { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, blending: THREE.NoBlending });
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tColor: { value: null }, tDepth: { value: null }, uFocus: { value: 4 }, uAperture: { value: 0 }, uMax: { value: 0.02 }, uAspect: { value: W / H }, uNear: { value: 0.05 }, uFar: { value: 6000 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `#include <packing>
        uniform sampler2D tColor, tDepth; uniform float uFocus, uAperture, uMax, uAspect, uNear, uFar; varying vec2 vUv;
        float dist(vec2 uv){ float d = unpackRGBAToDepth(texture2D(tDepth, uv)); return -perspectiveDepthToViewZ(d, uNear, uFar); }
        float coc(float z){ return min(uMax, uAperture * abs(1.0 - uFocus / max(z, 0.01))); }
        void main(){
          vec4 c0 = texture2D(tColor, vUv); float r0 = coc(dist(vUv));
          if (uAperture <= 0.0 || r0 < 0.0006) { gl_FragColor = c0; return; }
          vec3 acc = c0.rgb; float wsum = 1.0;
          for (int i = 0; i < 40; i++) {
            float a = float(i) * 2.39996, rr = sqrt((float(i) + 0.5) / 40.0) * r0;
            vec2 o = vec2(cos(a) / uAspect, sin(a)) * rr; vec2 uv = vUv + o;
            float rs = coc(dist(uv));
            float w = smoothstep(rr * 0.6, rr * 1.05 + 1e-4, rs) ;   // the sample's own circle must reach us
            acc += texture2D(tColor, uv).rgb * w; wsum += w;
          }
          gl_FragColor = vec4(acc / wsum, c0.a); }`,
    });
    this.quad = new FullScreenQuad(this.mat);
    this.focus = 4; this.aperture = 0;
  }
  setSize(w, h) { this.rt.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); this.mat.uniforms.uAspect.value = w / h; }
  render(renderer, writeBuffer, readBuffer) {
    const U = this.mat.uniforms;
    U.uFocus.value = this.focus; U.uAperture.value = this.aperture; U.uNear.value = this.camera.near; U.uFar.value = this.camera.far;
    U.tColor.value = readBuffer.texture;
    if (this.aperture > 0) {
      const hidden = [];
      this.scene.traverseVisible((o) => { const m = o.material; if (!m || Array.isArray(m)) return;
        if (o.isSprite || o.isPoints || o.isLine || (m.transparent && !m.depthWrite) || m.blending === THREE.AdditiveBlending || o.userData.noDepth) hidden.push(o); });
      hidden.forEach((o) => { o.visible = false; });
      const bg = this.scene.background, ov = this.scene.overrideMaterial, cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
      this.scene.background = null; this.scene.overrideMaterial = this.depthMat;
      renderer.setRenderTarget(this.rt); renderer.setClearColor(0xffffff, 1); renderer.clear(); renderer.render(this.scene, this.camera);
      this.scene.overrideMaterial = ov; this.scene.background = bg; renderer.setClearColor(cc, ca);
      hidden.forEach((o) => { o.visible = true; });
    }
    U.tDepth.value = this.rt.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.quad.render(renderer);
  }
}
