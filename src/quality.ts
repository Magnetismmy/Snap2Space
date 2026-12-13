import * as T from 'three'

// Camera-space, metre-based ambient occlusion and a single diffuse bounce.
// Only the irradiance pass runs at reduced resolution. Never use the preview
// canvas as input, so editor overlays are excluded and export uses full size.
const vertexShader = `
varying vec2 st;
void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`
const common = `
varying vec2 st;
uniform sampler2D source,depth;
uniform mat4 inverseP;
uniform vec2 stepUV;
vec3 point(vec2 q){
 vec4 p=inverseP*vec4(q*2.-1.,texture2D(depth,q).x*2.-1.,1.);
 return p.xyz/p.w;
}`
const gather =
  common +
  `
vec3 tangentAt(vec3 p,vec2 stepDir){
 vec3 a=point(st+stepDir)-p,b=p-point(st-stepDir);
 return dot(a,a)<dot(b,b)?a:b;
}
void main(){
 if(texture2D(depth,st).x>=1.){gl_FragColor=vec4(0.);return;}
 vec3 p=point(st);
 vec3 dx=tangentAt(p,vec2(stepUV.x,0.)),dy=tangentAt(p,vec2(0.,stepUV.y));
 vec3 n=normalize(cross(dx,dy));
 float occlusion=0.;vec3 bounce=vec3(0.);
 float pitch=max(.0001,min(length(dx),length(dy)));
 float radius=clamp(.96/pitch,5.,180.);
 float a=6.283*fract(dot(floor(gl_FragCoord.xy),vec2(.75487766,.56984029)));
 vec2 dir=vec2(cos(a),sin(a));
 for(int i=0;i<24;i++){
  dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
  float t=(float(i)+.5)/24.;
  vec2 q=st+dir*stepUV*(1.5+t*t*radius);
  if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.))))continue;
  vec3 delta=point(q)-p;
  float d=length(delta);
  float cosA=max(dot(delta,n)-.0015,0.)/max(d,.001);
  float horizon=max(0.,cosA-.065)*(1.-smoothstep(.06,1.05,d));
  occlusion+=horizon*(1.+.48*exp(-d*14.));
  bounce+=min(texture2D(source,q).rgb,vec3(2.))*horizon;
 }
 gl_FragColor=vec4(bounce/24.,min(.74,occlusion*.14));
}`
const composite =
  common +
  `
uniform sampler2D lightMap;
uniform vec2 lightStep;
void main(){
 vec4 c=texture2D(source,st);
 if(texture2D(depth,st).x<1.){
  float z=point(st).z;
  vec4 light=vec4(0.);float weights=0.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
   vec2 q=st+vec2(float(x),float(y))*lightStep;
   float weight=1./(1.+abs(point(q).z-z)*72.+float(x*x+y*y)*.42);
   light+=texture2D(lightMap,q)*weight;
   weights+=weight;
  }
  light/=weights;
  c.rgb=c.rgb*(1.-light.a)+light.rgb*(.18+.25*sqrt(max(vec3(0.),c.rgb)));
 }
 gl_FragColor=c;
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
export class QualityPass {
  private target = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    samples: 2,
  })
  private indirect = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthBuffer: false,
  })
  private uniforms = {
    source: { value: this.target.texture },
    depth: { value: this.target.depthTexture },
    inverseP: { value: new T.Matrix4() },
    stepUV: { value: new T.Vector2() },
    lightMap: { value: this.indirect.texture },
    lightStep: { value: new T.Vector2() },
  }
  private first = new T.ShaderMaterial({
    vertexShader,
    fragmentShader: gather,
    uniforms: this.uniforms,
    depthTest: false,
    depthWrite: false,
  })
  private last = new T.ShaderMaterial({
    vertexShader,
    fragmentShader: composite,
    uniforms: this.uniforms,
    depthTest: false,
    depthWrite: false,
  })
  private quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.first)
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  constructor() {
    this.quad.frustumCulled = false
  }
  draw(r: T.WebGLRenderer, scene: T.Scene, camera: T.Camera) {
    const { width: w, height: h } = r.domElement,
      ratio = Math.min(0.65, 920 / Math.max(w, h))
    const x = Math.max(1, Math.ceil(w * ratio)),
      y = Math.max(1, Math.ceil(h * ratio))
    this.target.samples =
      w * h < 2400000 ? Math.min(2, r.capabilities.maxSamples) : 0
    this.target.setSize(w, h)
    this.indirect.setSize(x, y)
    this.uniforms.inverseP.value.copy(camera.projectionMatrixInverse)
    this.uniforms.stepUV.value.set(1 / w, 1 / h)
    this.uniforms.lightStep.value.set(1 / x, 1 / y)
    try {
      r.setRenderTarget(this.target)
      r.render(scene, camera)
      this.quad.material = this.first
      r.setRenderTarget(this.indirect)
      r.render(this.quad, this.camera)
      this.quad.material = this.last
      r.setRenderTarget(null)
      r.render(this.quad, this.camera)
    } finally {
      r.setRenderTarget(null)
    }
  }
  dispose() {
    this.target.dispose()
    this.indirect.dispose()
    this.first.dispose()
    this.last.dispose()
    this.quad.geometry.dispose()
  }
}
