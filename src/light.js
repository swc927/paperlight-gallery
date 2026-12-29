import * as T from 'three';

// One shadow map follows the artist in focus. A close orthographic crop
// preserves fine hair shadows without needing a gallery-sized texture.
export const visibilityGLSL=`
  uniform sampler2D artistDepth;
  uniform mat4 lightMatrix;
  uniform bool closeView;
  uniform vec3 keyDir;
  float contact(vec3 w,vec3 n){
    if(!closeView)return 1.;
    float normalLight=clamp(dot(n,keyDir),0.,1.);
    vec4 point=lightMatrix*vec4(w+n*.0014,1.);
    vec3 projected=point.xyz*.5+.5;
    float shade=0.;
    float bias=.0008+.0017*(1.-normalLight);
    for(int i=0;i<16;i++){
      float index=float(i)+.5,angle=index*2.39996;
      vec2 disk=vec2(cos(angle),sin(angle))*sqrt(index/16.);
      float z=texture2D(artistDepth,projected.xy+disk*.0041).x;
      shade+=smoothstep(.0,.004,projected.z-z-bias);
    }
    float bound=max(abs(point.x),abs(point.y));
    return 1.-shade*.0625*(1.-smoothstep(.88,1.,bound))*smoothstep(-.35,.12,dot(n,keyDir));
  }`;

export function makeKey(renderer){
  const light=new T.OrthographicCamera(-.47,.47,.47,-.47,.1,2.1);
  const depth=new T.WebGLRenderTarget(768,768);
  depth.depthTexture=new T.DepthTexture(768,768);
  const scene=new T.Scene(), cache=new WeakMap();
  const uniform={
    artistDepth:{value:depth.depthTexture},lightMatrix:{value:new T.Matrix4()},
    closeView:{value:false},keyDir:{value:new T.Vector3()}
  };
  const sun=new T.Vector3(.17,.355,-1).normalize();
  function cast(subject,eye){
    const surface=subject.children.find(m=>m.isMesh&&m.material.side===T.FrontSide);
    let caster=cache.get(surface);
    if(!caster){
      const {uniforms,vertexShader}=surface.material;
      caster=new T.Mesh(surface.geometry,new T.ShaderMaterial({
        uniforms:{pose:uniforms.pose,stride:uniforms.stride},vertexShader,
        fragmentShader:'void main(){gl_FragColor=vec4(1.);}',colorWrite:false
      }));
      caster.matrixAutoUpdate=false;
      cache.set(surface,caster);
    }
    surface.updateWorldMatrix(true,false);
    caster.matrix.copy(surface.matrixWorld);caster.matrixWorldNeedsUpdate=true;
    const dir=uniform.keyDir.value;
    const yaw=subject.rotation.y;
    if(Math.sin(yaw)*sun.x+Math.cos(yaw)*sun.z>.12)dir.copy(sun);
    else dir.set(eye.x<0?-2.94:2.94,5.27,eye.z+.5).sub(eye).normalize();
    light.position.copy(eye).addScaledVector(dir,1.1);
    light.lookAt(eye);light.updateMatrixWorld();
    uniform.lightMatrix.value.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse);
    scene.add(caster);
    renderer.setRenderTarget(depth);renderer.render(scene,light);
    scene.remove(caster);uniform.closeView.value=true;
  }
  return {uniform,cast};
}
