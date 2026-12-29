import * as T from 'three';
import {colours} from './world.js';

// A local, single-use paper burst. Stars are instanced meshes in the room.
// The canvas begins in graphite tones and a wave of pigment follows the moving artist.
export function releasePortrait(scene,frame,i){
  const root=new T.Group();
  root.position.copy(frame.point);root.position.y=1.72;
  root.rotation.y=Math.atan2(frame.normal.x,frame.normal.z);
  scene.add(root);
  const saved=frame.mesh.material;
  const wash=new T.ShaderMaterial({
    uniforms:{painting:{value:saved.map},clock:{value:0}},
    vertexShader:`
      varying vec2 at;
      void main(){
        at=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D painting;
      uniform float clock;
      varying vec2 at;
      void main(){
        vec3 rgb=texture2D(painting,at).rgb;
        float graph=dot(rgb,vec3(.22,.67,.11));
        vec3 paper=mix(vec3(.17,.14,.16),vec3(1.,.95,.83),sqrt(graph));
        vec2 p=(at-vec2(.5,.38))*vec2(1.,1.5);
        float d=length(p)+sin(45.*p.x+14.*p.y)*.018+sin(72.*p.y)*.01;
        float front=clock*1.88-.17;
        float gleam=1.-smoothstep(.01,.11,abs(front-d));
        vec3 col=mix(paper,rgb,1.-smoothstep(front-.11,front+.02,d));
        gl_FragColor=vec4(col+gleam*vec3(.86,.6,.35),1.);
        #include <colorspace_fragment>
      }`
  });
  frame.mesh.material=wash;
  const shape=new T.Shape();
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4,r=j%2?.23:1;
    shape[j?'lineTo':'moveTo'](Math.cos(a)*r*.7,Math.sin(a)*r);
  }
  shape.closePath();
  const stars=new T.InstancedMesh(new T.ShapeGeometry(shape),new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,depthWrite:false}),105);
  const dummy=new T.Object3D();
  for(let j=0;j<stars.count;j++)stars.setColorAt(j,new T.Color(['#fffad3','#ffc454',colours[i]][j%3]));
  stars.frustumCulled=false;root.add(stars);
  function tick(t){
    wash.uniforms.clock.value=t;
    for(let j=0;j<stars.count;j++){
      const k=Math.max(0,(t-.09-(j%8)*.035)*.98);
      const theta=j*2.39996+.54*k;
      const radius=(1-Math.exp(-k*3))*(.56+(j*31%29)*.054);
      dummy.position.set(Math.cos(theta)*radius,Math.sin(theta)*radius+.12-k*k*.48,.08+(.38+(j*7%11)*.17)*k);
      dummy.rotation.z=theta+k*2;
      dummy.scale.setScalar(.097*(.48+.46*Math.sin(j+19*t))*Math.sin(Math.min(1,k)*Math.PI));
      dummy.updateMatrix();stars.setMatrixAt(j,dummy.matrix);
    }
    stars.instanceMatrix.needsUpdate=true;
    if(t>=1.29) {
      frame.mesh.material=saved;
      scene.remove(root);stars.geometry.dispose();stars.material.dispose();stars.dispose();wash.dispose();
    }
  }
  return tick;
}
