import * as T from 'three';
import {bayRadius,randomSequence} from './roof-bay.js';

// Both shaders use the same rain cells, rotation and clock. A streak
// reaches its impact point just as the surface ripple starts expanding.
const cells=`
  uniform float lattice;
  const mat2 windGrid=mat2(.94,.342,-.342,.94);
  vec3 impactAt(vec2 cell,float t){
    vec3 seed=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
    seed+=dot(seed,seed.yzx+33.33);
    vec3 rand3=fract((seed.xxy+seed.yzz)*seed.zyx);
    float age=fract(t*(.77+rand3.x*.72)+rand3.z);
    return vec3(.5+(rand3.xy-.5)*.45,age);
  }`;
export const rainGLSL=`${cells}
  vec3 wetRing(vec2 p,float time){
    vec2 st=windGrid*p*(lattice/32.);
    vec3 hit=impactAt(floor(st),time);
    vec2 at=fract(st)-hit.xy;
    float age=hit.z;
    float r=length(at),width=.016+min(.08,fwidth(r));
    float outer=1.-smoothstep(.0,width,abs(r-.32*age));
    float inner=1.-smoothstep(.0,width,abs(r-.32*age+.065));
    float amp=(1.-age)*(1.-smoothstep(.18,.275,r))*(1.-smoothstep(.06,.15,width));
    return vec3(at/max(.025,r)*(outer-inner*.72),outer+inner*.48)*amp;
  }`;

// Share the clipped mirror that the pool already renders. The camera sees
// crisp near silhouettes, a separate skyline and slightly softer wet stone.
export function terraceMaterial(surface,mirror){
  const {time,town,waves,tDiffuse,textureMatrix,detail,raining,daylight}=mirror;
  const material=new T.ShaderMaterial({
    name:'Champagne terrace · wet marble',
    uniforms:{time,town,waves,tDiffuse,textureMatrix,detail,raining,daylight,lattice:mirror.lattice,
      snow:{value:0},surface:{value:surface}},
    vertexShader:`
      uniform mat4 textureMatrix;
      varying vec3 pos;
      varying vec4 image;
      varying vec2 atlas;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        atlas=uv;
        pos=p.xyz;
        // Express the terrace point in the horizontal pool plane's basis.
        image=textureMatrix*vec4(p.x,-p.z-4.,.026,1.);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      uniform sampler2D surface,town,waves,tDiffuse;
      uniform float time,detail,raining,daylight,snow;
      varying vec3 pos;
      varying vec4 image;
      varying vec2 atlas;
      ${rainGLSL}
      void main(){
        vec3 base=texture2D(surface,atlas).rgb;
        vec3 color=mix(base,base*vec3(1.9,2.,1.76)+vec3(.08,.068,.055),daylight);
        vec2 p=pos.xz;
        if(raining>.5){
          vec3 ring=wetRing(p,time);
          vec3 grain=texture2D(waves,p*.124).rgb;
          vec3 drift=texture2D(waves,p*.356+time*vec2(.016,.079)).rgb;
          vec2 slope=(grain.xy-.5)*.38+(drift.xy-.5)*.3+ring.xy*.87;
          vec3 v=pos-cameraPosition;v.y=abs(v.y);
          v/=max(.01,length(v.xz));
          float depth=dot(v.xz,p);
          float reach=-depth+sqrt(depth*depth-dot(p,p)+${(bayRadius**2).toFixed(1)});
          vec3 hit=pos+v*reach;
          float grazing=1.-clamp(v.y*.89,0.,1.);
          vec2 lens=vec2(.5+atan(hit.x,-hit.z)/6.2831853,.34375+hit.y*.009645);
          vec3 city=texture2D(town,lens+slope*vec2(.004,.021)).rgb;
          vec2 uv=image.xy/max(.001,image.w)+slope*vec2(.009,.018);
          vec4 reflection=texture2D(tDiffuse,uv);
          if(detail>.5){
            vec2 blur=vec2(.001,.0015)+.003*slope;
            reflection=reflection*.6+.2*(texture2D(tDiffuse,uv-blur)+texture2D(tDiffuse,uv+blur));
          }
          vec2 border=smoothstep(vec2(0.),vec2(.023),min(uv,1.-uv));
          float puddle=smoothstep(.27,.69,grain.r*.48+grain.g*.42+drift.x*.1);
          float strength=(.49+.33*grazing)*(.72+.28*puddle);
          vec3 film=city*(.4+.45*grazing);
          film+=(reflection.rgb-film*reflection.a)*border.x*border.y;
          color=mix(color*.66,film,strength)+base*.24;
          color+=vec3(.42,.78,1.)*ring.z*(.235+.16*daylight);
        }else if(snow>.5){
          vec3 powder=texture2D(waves,p*.107).rgb;
          float dust=smoothstep(.24,.64,powder.r*.65+powder.g*.35);
          vec2 granules=texture2D(waves,p*.66).xy;
          float flecks=smoothstep(.77,.97,granules.x*.67+granules.y*.33);
          dust*=.85+granules.y*.26;
          float edge=min(15.-abs(p.x),13.5-abs(p.y-1.5));
          dust=clamp(dust*.53+flecks*.19+.42*(1.-smoothstep(.2,1.9,edge)),0.,.91);
          color=mix(color,vec3(.72,.86,1.)*(.61+.33*daylight+.12*powder.g),dust);
        }
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  // Make the shared atlas discoverable by the ordinary scene disposer.
  material.map=surface;
  return material;
}

// A single transparent draw. World-space rain falls into the water, while
// snow flutters sideways and pitches at varying rates. A camera-centred
// wrapping volume keeps near-field density stable without moving the storm.
export function precipitation(scene,mobile,mirror){
  const maxSide=mobile?40:64,seed=randomSequence(511);
  const g=new T.InstancedBufferGeometry();
  const particles=new Float32Array(maxSide*maxSide*4);
  for(let i=0;i<particles.length;i++)particles[i]=seed();
  g.setIndex([0,1,2,0,2,3]);
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  g.setAttribute('drop',new T.InstancedBufferAttribute(particles,4));
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{time:mirror.time,raining:mirror.raining,lattice:mirror.lattice,daylight:mirror.daylight},
    vertexShader:`
      attribute vec4 drop;
      uniform float time,raining;
      varying vec2 mark;
      varying float fade;
      ${cells}
      void main(){
        float t=time+drop.w*37.;
        float rain=raining;
        float y;
        vec2 p;
        if(rain>.5){
          float i=float(gl_InstanceID);
          vec2 cell=vec2(mod(i,lattice),floor(i/lattice))-.5*lattice;
          cell+=floor(windGrid*cameraPosition.xz*(lattice/32.));
          vec3 hit=impactAt(cell,time);
          y=(1.-hit.z)*8.4;
          p=transpose(windGrid)*(cell+hit.xy)*(32./lattice)-cameraPosition.xz;
          p-=vec2(.119,.008)*y;
        }else{
          float speed=.57+drop.z*.56;
          y=mod(drop.z*10.-speed*t,10.);
          vec2 wind=vec2(t*.31,t*.067)+vec2(.49*sin(t*1.43),.27*cos(t*.91));
          p=mod(drop.xy*32.+wind-cameraPosition.xz+16.,32.)-16.;
        }
        vec3 pos=vec3(p.x+cameraPosition.x,y,p.y+cameraPosition.z);
        vec4 view=viewMatrix*vec4(pos,1.);
        float d=length(p);
        float size=(.65+drop.w*.72);
        float span=(.018+.0014*d)*size;
        mark=position.xy;
        fade=smoothstep(.41,1.46,d)*(1.-smoothstep(13.,16.,d))*smoothstep(.0,.23,y);
        if(rain>.5){
          vec3 direction=mat3(viewMatrix)*vec3(-.119,1.,-.008);
          view.xyz+=direction*position.y*.151*size;
          view.x+=position.x*(.004+.00079*d);
        }else{
          float a=t*(.83+drop.x);
          mark=mat2(cos(a),sin(a),-sin(a),cos(a))*mark;
          view.xy+=position.xy*span;
          fade*=.57+.39*abs(cos(t*3.1));
        }
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying vec2 mark;
      varying float fade;
      uniform float raining,daylight;
      void main(){
        float alpha;
        vec3 tint;
        if(raining>.5){
          alpha=(1.-abs(mark.x))*(1.-abs(mark.y)*.89)*(.62+.22*daylight);
          tint=vec3(.72,.87,1.);
        }else{
          float r=length(mark);
          float petal=.5+.5*cos(6.*atan(mark.y,mark.x));
          alpha=1.-smoothstep(.24,.61+petal*.4,r);
          tint=vec3(.87,.96,1.);
        }
        gl_FragColor=vec4(tint,alpha*fade);
        #include <colorspace_fragment>
      }`
  });
  const field=new T.Mesh(g,material);
  field.name='Rooftop precipitation';
  field.userData.skipWater=true;
  field.frustumCulled=false;
  field.visible=false;field.renderOrder=6;
  scene.add(field);
  return {field,step(low){
    const side=low?40:maxSide;
    g.instanceCount=side*side;
    mirror.lattice.value=side;
  }};
}
