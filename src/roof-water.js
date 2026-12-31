import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {poolWakes} from './pool-wakes.js';
import {rainGLSL} from './roof-weather.js';
import {bayRadius} from './roof-bay.js';

function rippleField(){
  const pixels=new Uint8Array(256*256*4);
  const {sin,cos}=Math;
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const s=x*Math.PI/128,t=y*Math.PI/128,i=(y*256+x)*4;
    const a=sin(3*s+4*t+.4*cos(3*t))+.48*cos(5*s-9*t+.9*sin(2*s))+.29*sin(10*s+11*t);
    const b=cos(5*t+2*s+.96*sin(2*s-4*t))+.54*sin(9*t-3*s)+.28*sin(15*t+9*s);
    pixels[i]=128+a*68;
    pixels[i+1]=128+b*67;
    pixels[i+2]=255*Math.pow(.5+.5*cos(12*t+2*sin(6*s+3*t)+1.4*sin(4*s-9*t)),9);
    pixels[i+3]=255;
  }
  const texture=new T.DataTexture(pixels,256,256);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.generateMipmaps=true;texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;texture.needsUpdate=true;
  return texture;
}

export function infinityWater(scene,city,mobile){
  const waves=rippleField(),wakes=poolWakes(scene,mobile);
  // Preserve the cylindrical panorama at its native resolution. Only nearby
  // geometry goes through the small planar mirror, clipped at the waterline.
  const shader={
    name:'Infinity water',
    uniforms:{...Reflector.ReflectorShader.uniforms,town:{value:null},waves:{value:null},
      wake:{value:null},time:{value:0},detail:{value:1},raining:{value:0},daylight:{value:0},lattice:{value:40}},
    vertexShader:`
      uniform mat4 textureMatrix;
      uniform sampler2D wake;
      uniform float time;
      varying vec4 image;
      varying vec3 place;
      varying vec3 horizon;
      varying float slope;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        image=textureMatrix*vec4(position,1.);
        vec2 st=(p.xz+vec2(9.,10.))/vec2(18.,12.);
        vec3 current=texture2D(wake,st).rgb;
        float edge=min(9.-abs(p.x),6.-abs(p.z+4.));
        p.y+=(.008*sin(p.x*2.1+p.z*1.4+time*1.8)+.006*sin(p.z*2.4-time*2.6)
          +.033*current.b+.033*(current.x-current.y))*smoothstep(.0,.35,edge);
        place=p.xyz;
        vec3 v=p.xyz-cameraPosition;
        v.y=abs(v.y);
        vec3 ray=v/max(.04,length(v.xz));
        float proj=dot(ray.xz,p.xz);
        float R=${bayRadius.toFixed(1)};
        float t=-proj+sqrt(proj*proj-dot(p.xz,p.xz)+R*R);
        horizon=p.xyz+ray*t;
        slope=ray.y;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      uniform sampler2D town,waves,wake,tDiffuse;
      varying vec4 image;
      uniform float time,detail,raining,daylight;
      ${rainGLSL}
      varying vec3 place;
      varying vec3 horizon;
      varying float slope;
      void main(){
        vec2 p=place.xz;
        vec2 tide=vec2(time*.014,-time*.018);
        vec3 n=texture2D(waves,p*vec2(.092,.145)+tide).rgb;
        vec3 m=texture2D(waves,p*vec2(.157,.236)-tide*vec2(.64,1.2)).rgb;
        vec4 motion=texture2D(wake,(p+vec2(9.,10.))/vec2(18.,12.));
        vec2 push=motion.xy-vec2(128./255.);
        vec2 ripple=n.xy-.5+(m.xy-.5)*.7+push*1.9;
        vec3 impact=vec3(0.);
        if(raining>.5){
          impact=wetRing(p,time);
          ripple+=impact.xy*.72;
        }
        float coast=min(9.-abs(p.x),6.-abs(p.y+4.));
        vec2 proj=vec2(.5+atan(horizon.x,-horizon.z)/6.2831853,.34375+horizon.y*.009645);
        vec2 lens=proj+ripple*vec2(.008,.045);
        vec3 sky=texture2D(town,lens).rgb;
        if(detail>.5)sky=.58*sky+.21*(texture2D(town,lens+vec2(.00042,.0013)).rgb+
          texture2D(town,lens-vec2(.00042,.0013)).rgb);
        float sparkle=dot(sky,vec3(.25,.56,.19));
        vec3 colour=vec3(.0015,.17,.227);
        float wash=clamp(1.-slope*1.3,0.,1.);
        float edge=exp(-coast*1.6);
        float lamp=max(0.,1.-length(vec2((fract(p.x/3.)-.5)*1.45,coast*.58)));
        vec2 tile=fract((p+ripple*.048)*4.5);
        float mortar=1.-smoothstep(0.,.12,min(tile.x,tile.y));
        colour*=.89-mortar*.11+.15*ripple.y;
        colour+=vec3(.0,.16,.14)*(n.z*.58+m.z*.3)*(.42+edge);
        colour+=vec3(.03,.48,.4)*edge+vec3(.16,.55,.42)*lamp*lamp*edge;
        colour=mix(colour,sky*vec3(.87,1.14,1.23),.26+.50*wash);
        colour+=vec3(.006,.049,.10)+vec3(.002,.19,.22)*edge;
        colour+=sky*min(2.,sparkle*4.)*(.8+.58*ripple.x)*wash*(1.-daylight*.9);
        colour+=vec3(.0,.09,.12)*daylight;
        colour+=impact.z*vec3(.18,.35,.42);
        colour+=vec3(.6,1.,1.)*smoothstep(.77,1.1,ripple.y)*(.58+.52*edge);
        // Distort the mirrored silhouettes with the same local slopes as the
        // skyline, preserving contact at the body and softening distant edges.
        vec2 uv=image.xy/max(.001,image.w);
        vec2 bend=(ripple*.36+push)*vec2(.015,.031)*(1.-.74*motion.w);
        vec2 sampleAt=uv+bend;
        vec4 reflected=texture2D(tDiffuse,sampleAt);
        if(detail>.5){
          vec2 blur=vec2(.0012,.0025)+.17*bend;
          reflected=reflected*.56+.22*(texture2D(tDiffuse,sampleAt-blur)
            +texture2D(tDiffuse,sampleAt+blur));
        }
        vec2 border=smoothstep(vec2(.0),vec2(.028),min(sampleAt,1.-sampleAt));
        float fresnel=.33+.5*wash*wash;
        float weight=border.x*border.y*fresnel;
        colour=colour*(1.-reflected.a*weight)+reflected.rgb*weight*vec3(.96,1.12,1.22);
        colour*=1.-motion.w*.56;
        float crest=length(push);
        colour+=vec3(.08,.56,.71)*smoothstep(.06,.43,crest);
        // Lit rolls, white froth and breaking bubble edges along each wake.
        float glint=smoothstep(.28,.78,abs(1.63*push.y+push.x+.23*ripple.y));
        float grain=texture2D(waves,p*1.23-tide*2.).x;
        float froth=smoothstep(.21,.92,motion.z*(.49+grain+.52*n.z)+.19*crest);
        colour=mix(colour,vec3(.62,.97,1.),.87*froth);
        colour+=vec3(.65,.93,.98)*(glint*.74+froth*m.z*.67);
        gl_FragColor=vec4(colour,1.);
        #include <colorspace_fragment>
      }`
  };
  const pool=new Reflector(new T.PlaneGeometry(18,12,mobile?64:96,mobile?44:64),{
    textureWidth:320,textureHeight:180,clipBias:0,multisample:0,shader
  });
  pool.name='Infinity pool';
  const uniforms=pool.material.uniforms,target=pool.getRenderTarget();
  target.texture.type=T.UnsignedByteType;
  uniforms.town.value=city;uniforms.waves.value=waves;uniforms.wake.value=wakes.map;
  const render=pool.onBeforeRender;
  const clear=new T.Color(),eye=new T.Vector3(),orientation=new T.Quaternion(),skip=[];
  let low=mobile,painted=-Infinity;
  pool.onBeforeRender=function(renderer,world,camera){
    if(renderer.getRenderTarget()||camera.position.y<.01)return;
    const t=uniforms.time.value;
    const small=low||mobile,portrait=camera.aspect<1;
    const w=small?352:640,h=small?208:368;
    const width=portrait?h:w,height=portrait?w:h;
    if(target.width!==width||target.height!==height){
      target.setSize(width,height);painted=-Infinity;
    }
    // The saved projection matrix reprojects the last pass between refreshes.
    // Immediately refresh after a cut so no ghost silhouettes span views.
    if(t>=painted&&t-painted<(small?.059:.029)&&eye.distanceToSquared(camera.position)<.09&&
      Math.abs(orientation.dot(camera.quaternion))>.995)return;
    painted=t;eye.copy(camera.position);orientation.copy(camera.quaternion);
    const background=world.background,alpha=renderer.getClearAlpha();
    renderer.getClearColor(clear);
    for(const o of world.children){
      if(o.visible&&(o.material?.map===city||o.isPoints||o.userData.splash||o.userData.skipWater)){
        o.visible=false;skip.push(o);
      }
    }
    world.background=null;
    renderer.setClearColor(0,0);
    try{render.call(this,renderer,world,camera)}
    finally{
      world.background=background;renderer.setClearColor(clear,alpha);
      for(const o of skip)o.visible=true;
      skip.length=0;
    }
  };
  // The deck samples this pass in rain. Render it first even when the pool
  // itself is offscreen so a view back towards the lift stays reflective.
  pool.renderOrder=-4;
  pool.rotation.x=-Math.PI/2;
  pool.position.set(0,-.026,-4);
  scene.add(pool);
  return {
    uniforms,
    weather(rain,day){
      uniforms.raining.value=rain?1:0;
      uniforms.daylight.value=day?1:0;
      pool.frustumCulled=!rain;
      painted=-Infinity;
    },
    step(t,reduced,camera,swimmers=[]){
      low=reduced;
      uniforms.time.value=t;uniforms.detail.value=mobile||low?0:1;
      wakes.step(t,low,swimmers);
    },
    dispose(){waves.dispose();wakes.map.dispose();target.dispose()}
  };
}
