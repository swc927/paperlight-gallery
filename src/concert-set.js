// Extra staging shares the recital's show clock. It can also be inspected
// with the lighting frozen. No audio nodes or external textures are needed.
import * as T from 'three';

const smooth=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
const silk=0x7c1945,lacquer=0x321528,brass=0xd09954,gilt=0xffce8f;

// These reuse existing batches for the side galleries. Rails run along
// the aisle, with an opening behind each pair of velvet seats.
function boxes(kit){
  const cushion=new T.SphereGeometry(1,14,9);
  for(const s of [-1,1])for(const z of [-1.5,1.5,4.5,7.5]){
    const out=s*5.03;
    kit.box(lacquer,s*5.48,4.83,z,1.12,.16,2.91);
    kit.lamp(brass,out,4.77,z,.22,.024,2.93);
    kit.box(silk,s*5.53,4.92,z,1.12,.032,2.91);
    kit.box(lacquer,out,5.4,z,.11,.088,2.91);
    kit.lamp(gilt,out-s*.057,5.397,z,.019,.019,2.93);
    for(let i=-5;i<=5;i++){
      const u=z+.278*i;
      kit.post(brass,out,5.12,u,.017,.53);
      kit.gem(gilt,out,5.13,u,.04,.067);
    }
    for(const n of (z===-1.5?[.4,1.21]:[-.94,0,.94])){
      const x=5.46*s,p=z+n;
      kit.post(brass,x,5.15,p,.083,.42);
      kit.post(lacquer,x,4.964,p,.23,.056);
      kit.box(lacquer,x,5.304,p,.59,.165,.58);
      kit.add(cushion,silk,x,5.394,p,.343,.109,.364);
      kit.box(lacquer,x,5.594,p+.279,.59,.714,.105);
      kit.add(cushion,silk,x,5.689,p+.221,.307,.403,.093);
      for(const a of [-1,1]){
        kit.post(brass,x+a*.299,5.44,p,.032,.23);
        kit.box(lacquer,x+a*.299,5.55,p,.087,.055,.482);
        kit.box(brass,x+a*.299,5.558,p,.084,.009,.49);
      }
    }
  }
}

// Front traveller, with the gold fringe following a folded bottom edge.
// Width changes gather fabric into the wings, preserving the pleat count.
function traveller(scene){
  const openness={value:0};
  const material=new T.ShaderMaterial({uniforms:{openness},side:T.DoubleSide,
    vertexShader:`
      uniform float openness;
      varying vec2 drape;
      varying vec3 gloss;
      void main(){
        drape=uv;
        float side=position.z;
        float u=uv.x,v=uv.y;
        float slide=smoothstep(.0,1.,openness-(1.-v)*.092*sin(openness*3.14159));
        float inner=mix(-.024,6.18,slide);
        float phase=6.283185*(14.*u+.045*sin(8.*v+7.*u)+.17*v);
        float ridge=sin(phase)+.24*sin(phase*2.+.31);
        float x=side*mix(6.81,inner,u);
        float y=.199+8.79*v+.074*ridge+.023*sin(29.*u);
        float z=-8.73-.48*smoothstep(6.55,7.36,y)+(.159-.085*slide)*cos(phase)+.056*sin(4.*v+7.*u);
        gloss=vec3(.36+ridge*.24+.17*sin(phase*.5+.8),sin(v*3.14159),cos(phase));
        gl_Position=projectionMatrix*viewMatrix*vec4(x,y,z,1.);
      }`,
    fragmentShader:`
      varying vec2 drape;
      varying vec3 gloss;
      void main(){
        float u=drape.x,v=drape.y;
        float l=.12+max(0.,gloss.x)*(.46+.78*gloss.y);
        float shade=.63+.37*cos(2.4*u+8.*v);
        vec3 base=mix(vec3(.124,.004,.033),vec3(.61,.019,.062),shade)*l;
        base+=vec3(.153,.047,.039)*max(0.,gloss.z)*l*l;
        vec2 med=vec2((u-.971)*35.,fract(v*29.)-.5);
        float braid=min(abs(u-.954),abs(u-.99));
        float edge=min(min(abs(v-.058),abs(v-.082)),braid);
        float lace=abs(abs(med.x)+abs(med.y)-.363);
        float thread=max(1.-smoothstep(.002,.003+fwidth(edge),edge),
          1.-smoothstep(.035,.035+fwidth(lace),lace));
        float fringe=step(v,.034)*(.68+.31*cos(1160.*u));
        vec3 gold=vec3(1.,.60,.21)*(.24+.93*l);
        gl_FragColor=vec4(mix(base,gold,max(fringe,thread)),1.);
        #include <colorspace_fragment>
      }`});
  const mesh=new T.Mesh(new T.PlaneGeometry(1,1,126,18),material);
  // One draw for both halves, distinguished by a constant per-vertex sign.
  const g=mesh.geometry,n=g.attributes.position.count;
  const pos=new Float32Array(n*6),uv=new Float32Array(n*4);
  for(let j=0;j<2;j++){
    for(let i=0;i<n;i++)pos[3*(i+n*j)+2]=j?1:-1;
    uv.set(g.attributes.uv.array,n*2*j);
  }
  const idx=Array.from(g.index.array);
  g.setIndex(idx.concat(idx.map(i=>i+n)));
  g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));
  g.deleteAttribute('normal');
  mesh.name='Velvet traveller';mesh.frustumCulled=false;scene.add(mesh);
  return value=>{mesh.visible=value<.998;openness.value=value};
}

// Twin banks of LED tiles shine through the existing hand-painted skyline.
// Dissolve the individual diodes into a continuous wash in distant shots.
function ribbons(scene,kit){
  const clock={value:0},tint={value:new T.Color()},gain={value:0};
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{clock,tint,gain},vertexShader:`
      varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 st;
      uniform vec3 tint;
      uniform float clock,gain;
      void main(){
        vec2 uv=vec2(abs(st.x-.5)*2.,st.y);
        vec2 led=st*vec2(280.,190.);
        float stripe=1.-smoothstep(.075,.4,fwidth(led.x));
        float pixel=1.-smoothstep(.24,.51,length(fract(led)-.5));
        float shade=mix(.76,.23+pixel*.95,stripe);
        float x=uv.x,y=uv.y;
        float mask=smoothstep(.15,.68,x)*(1.-smoothstep(.94,1.,x));
        mask*=smoothstep(0.,.16,y)*(1.-smoothstep(.8,1.,y));
        float wave=sin(x*12.-clock*.85)*.118+.5+.22*cos(x*4.+clock*.66);
        float second=cos(x*8.+clock*.65)*.21+.54;
        float curve=abs(y-wave),r=abs(y-second);
        float bloom=.42*exp(-13.*curve)+.31*exp(-17.*r);
        float line=.86*exp(-125.*curve)+.64*exp(-154.*r);
        float comb=.7+.27*cos(x*140.+clock*.57);
        vec3 sky=tint*(line+bloom+.135*comb)+vec3(.23,.077,.14)*sin(y*6.+clock*.47);
        gl_FragColor=vec4(max(vec3(0),sky),mask*shade*gain);
        #include <colorspace_fragment>
      }`});
  const grid=new T.Mesh(new T.PlaneGeometry(10.16,7.65),material);
  grid.position.set(0,4.73,-13.82);grid.name='Northern lights • LED wall';scene.add(grid);
  for(const side of [-1,1]){
    kit.lamp(brass,side*5.089,4.73,-13.80,.019,7.65,.024);
    for(let i=0;i<4;i++){
      kit.box(lacquer,side*(2.82+i*.65),4.7,-13.81,.015,7.3,.013);
    }
  }
  return (t,cue,stage)=>{
    clock.value=t;gain.value=stage;
    tint.value.setRGB(.11+.65*cue.rose,.5-.24*cue.rose,.97-.45*cue.rose);
    grid.visible=stage>.001;
  };
}

export function concertSet(scene,kit){
  boxes(kit);
  const reveal=traveller(scene),led=ribbons(scene,kit);
  const piano=scene.getObjectByName('Recital • concert grand');
  const audience=scene.userData.concert={time:0,cheer:0};
  return (t,cue)=>{
    const elapsed=cue.act??0;
    const open=cue.concert?smooth(elapsed,.11,2.57):1;
    const stage=cue.concert?smooth(elapsed,.88,2.53):0;
    reveal(open);
    led(t,cue,stage);
    piano?.userData.moveKeys?.(t,stage>.42);
    audience.time=t;
    const crest=(elapsed+9.24)%12;
    audience.cheer=cue.running?stage*smooth(crest,.0,.45)*(1-smooth(crest,1.32,2.06)):0;
    return stage;
  };
}
