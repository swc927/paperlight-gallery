import * as T from 'three';
import {makeKey} from './light.js';
import {clamp,names} from './world.js';

// Capture the room without actors. The direction sampled on each curved
// surface changes every frame, but the room only needs recapturing on cuts.
export function makeStudio(scene,room,renderer,startZ=-2.9){
  const shadows=makeKey(renderer);
  const cube=new T.WebGLCubeRenderTarget(256);
  const probe=new T.CubeCamera(.04,85,cube);
  const stage=new T.Scene(), back=new T.WebGLRenderTarget(512,320);
  const key=new T.DirectionalLight(0xfff1de,1.58);
  key.position.set(-3,5,4);stage.add(key,new T.HemisphereLight(0xf9f9ff,0xd9b7be,1.7));
  const size=new T.Vector2();
  const blur=new T.ShaderMaterial({
    depthWrite:false,depthTest:false,
    uniforms:{photo:{value:back.texture},radius:{value:new T.Vector2()}},
    vertexShader:`varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform sampler2D photo;
      uniform vec2 radius;
      varying vec2 vUv;
      void main(){
        vec3 sum=vec3(0.);
        // Aperture samples distributed along a golden angle spiral.
        for(int i=0;i<21;i++){
          float index=float(i)+.5;
          float angle=index*2.399963;
          vec2 dp=vec2(cos(angle),sin(angle))*sqrt(index/21.)*radius;
          sum+=texture2D(photo,vUv+dp).rgb;
        }
        gl_FragColor=vec4(sum/21.,1.);
        #include <colorspace_fragment>
      }`
  });
  const wall=new T.Mesh(new T.PlaneGeometry(2,2),blur);
  wall.frustumCulled=false;wall.renderOrder=-100;stage.add(wall);
  // In portrait mode the live scene is blurred behind the separate
  // subject. Place a contact shadow on the subject's own floor plane.
  const contact=new T.Mesh(new T.PlaneGeometry(1.16,.86),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 xy;
      void main(){xy=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 xy;
      void main(){
        vec2 feet=vec2(abs(xy.x)-.235,xy.y);
        float shade=.38*exp(-dot(xy,xy)*3.9)+.48*exp(-dot(feet,feet)*10.);
        gl_FragColor=vec4(.05,.016,.038,shade);
      }`
  }));
  contact.rotation.set(-Math.PI/2,0,0,'YXZ');stage.add(contact);
  const last=new T.Vector3(0,0,0);
  function capture(point){
    if(last.distanceToSquared(point)<.065)return;
    last.copy(point);
    room.setReflections(false);
    try{
      probe.position.copy(point);probe.update(renderer,scene);
    }finally{room.setReflections(true)}
  }
  capture(new T.Vector3(0,1.5,startZ));

  function shoot(camera,actor,amount,partner){
    const subject=actor.root;
    const eye=actor.headPoint();
    const at=renderer.getRenderTarget();
    contact.visible=!!subject.userData.bear&&!partner;
    contact.position.copy(subject.position);contact.rotation.y=subject.rotation.y;
    stage.add(subject);
    if(partner)stage.add(partner.root);
    try{
      capture(eye);
      renderer.getDrawingBufferSize(size);
      const factor=Math.min(.4,630/Math.max(size.x,size.y));
      back.setSize(Math.ceil(size.x*factor),Math.ceil(size.y*factor));
      const radius=.010+.012*amount;
      blur.uniforms.radius.value.set(radius/camera.aspect,radius);
      room.setReflections(false);
      renderer.setRenderTarget(back);renderer.render(scene,camera);
      if(!partner&&!subject.userData.bear)shadows.cast(subject,eye);
      renderer.setRenderTarget(at);renderer.render(stage,camera);
    }finally{
      renderer.setRenderTarget(at);room.setReflections(true);
      shadows.uniform.closeView.value=false;
      scene.add(subject);
      if(partner)scene.add(partner.root);
    }
  }
  function useRoom(nextScene,nextRoom,z){
    scene=nextScene;room=nextRoom;last.z=Infinity;
    capture(new T.Vector3(0,1.5,z));
  }
  return {shoot,useRoom,probe:cube.texture,shade:shadows.uniform};
}

export function portraitControls(closeButton,svg){
  return closeButton+
    '<div class="studioName"><small>PORTRAIT</small><h2 id="modelName"></h2><div>Drag to orbit</div></div>'+
    '<div class="strip">'+
    '<button class="round" aria-label="Previous artist" data-cmd="prev">'+svg('arrow')+'</button>'+
    '<button class="round" aria-label="Next artist" data-cmd="next">'+svg('arrow')+'</button>'+
    '<label>Zoom<input id="lens" aria-label="Portrait zoom" type="range" min="0" max="100" value="22"></label>'+
    '<button data-cmd="light"></button><button data-cmd="outfit"></button>'+
    '<button class="primary" data-cmd="save" aria-label="Save portrait">'+svg('camera')+'<span>Save</span></button></div>';
}

export function compose(camera,actor,pose){
  const {theta,tilt,lit,z=-2.9}=pose;
  const lens=pose.zoom/100;
  const a=lit||pose.bears?Math.PI-.55:.38;
  actor.root.position.set(-.39,0,z);actor.root.rotation.y=a;
  if(pose.bears){
    // Keep the lens in place while the model shows its reverse.
    if(!lit)actor.root.rotation.y+=Math.PI;
    const center=new T.Vector3(-.39,.836+.413*lens,z);
    const radius=3.12;
    // Follow the carrying side around the figure on narrow screens.
    // Gradually return to the face as the visitor zooms in.
    const matched=actor.root.userData.collection;
    if(matched){
      const shift=.229*(1-lens)*clamp((1.25-camera.aspect)*1.7,0,1);
      center.x+=shift*Math.cos(actor.root.rotation.y);
      center.z-=shift*Math.sin(actor.root.rotation.y);
    }
    const width=matched?2.20-1.13*lens:1.53-.64*lens;
    const span=Math.max(2.70-1.81*lens,width/camera.aspect);
    camera.position.set(Math.sin(a+theta)*radius*Math.cos(tilt),radius*Math.sin(tilt),Math.cos(a+theta)*radius*Math.cos(tilt)).add(center);
    camera.lookAt(center);
    return 360/Math.PI*Math.atan(span/(radius*2));
  }
  const scale=actor.height/1.735;
  // Keep the focal point on the face as the lens moves closer.
  const target=actor.headPoint();
  const centre=new T.Vector3(-.39,1.424*scale,z);
  centre.lerp(target,.25+.75*lens);
  const radius=scale*1.07;
  const viewHeight=scale*Math.max(.86*.129**lens,.55*.33**lens/camera.aspect);
  const distance=radius*Math.cos(tilt);
  camera.position.set(Math.sin(a+theta)*distance,Math.sin(tilt)*radius,Math.cos(a+theta)*distance).add(centre);
  camera.lookAt(centre);
  return 360/Math.PI*Math.atan(viewHeight/(2*radius));
}

export function syncStudio(overlay,pose,spring){
  document.getElementById('modelName').textContent=pose.bears?.[pose.id]??names[pose.id];
  const light=overlay.querySelector('[data-cmd="light"]'), outfit=overlay.querySelector('[data-cmd="outfit"]');
  light.textContent=pose.lit?'Backlight':'Face window';
  light.setAttribute('aria-pressed',String(!pose.lit));
  if(pose.bears){
    document.getElementById('lens').value=String(pose.zoom);
    light.textContent=pose.lit?'Turn around':'Face camera';
  }
  outfit.hidden=!!pose.bears||pose.id!==4;
  outfit.textContent=spring?'Original look':'Spring look';
  outfit.setAttribute('aria-pressed',String(spring));
}
export function orbit(pose,drag,e){
  pose.theta=drag.theta-(e.clientX-drag.x)*.005;
  pose.tilt=clamp(drag.tilt-(e.clientY-drag.y)*.0035,-.51,.6);
}
