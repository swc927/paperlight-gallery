// Hand-built teddy. All dimensions are metres and the character faces +Z.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {dressBear} from './bear-clothes.js';

const tau=2*Math.PI,{sin,cos,max,min,abs}=Math;
const sat=x=>max(0,min(1,x));
const plushVert=`
  attribute float finish;
  attribute vec3 tint;
  varying vec3 p,n,rgb,world;
  varying float kind;
  void main(){
    p=position;kind=finish;rgb=tint;
    world=(modelMatrix*vec4(position,1.)).xyz;
    n=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`;
const plushFrag=`
  varying vec3 p,n,rgb,world;
  varying float kind;
  float grain(vec3 point){
    vec3 a=fract(point*vec3(.1031,.11369,.13787));
    a+=dot(a,a.yzx+19.19);
    return fract((a.x+a.y)*a.z);
  }
  void main(){
    vec3 base=rgb;
    vec3 N=normalize(n),V=normalize(cameraPosition-world);
    vec3 L=normalize(vec3(-.49,.8,.56)+V*.36);
    float facing=clamp(dot(N,V),0.,1.);
    float velvet=1.-smoothstep(.52,.93,kind);
    float gloss=smoothstep(.5,1.,kind);
    float fleck=grain(floor(p*vec3(560.,375.,540.)));
    float thread=grain(floor(p*vec3(325.,150.,315.)));
    // Attenuate the weave once a pixel covers several fibres.
    float footprint=length(fwidth(p));
    float weave=.24+.57*(1.-smoothstep(.001,.0045,footprint));
    float grainValue=(fleck+thread*.7-.85)*velvet*weave;
    float nL=dot(N,L)+grainValue*.055;
    float light=smoothstep(-.42,.54,nL)*.34+smoothstep(-.26,-.04,nL)*.13+max(.0,nL)*.22;
    float side=pow(1.-facing,2.8);
    float shine=pow(max(.0,dot(normalize(V+L),N)),52.)*gloss;
    if(kind<-.5){
      // Local shading around the temples, jaw, muzzle and cheeks.
      vec2 m=vec2(abs(p.x),p.y);
      vec2 delta=(m-vec2(.174,.027))/vec2(.101,.108);
      float socket=dot(delta,delta);
      float front=smoothstep(.0,.17,p.z);
      base*=1.-front*(.54*exp(-socket)+.25*smoothstep(.19,.34,p.y));
      float cheek=length((m-vec2(.238,-.065))/vec2(.098,.058));
      base=mix(base,vec3(.981,.146,.169),.51*front*exp(-cheek*cheek));
      base*=1.-.29*front*exp(-7.*length((m-vec2(.0,-.086))/vec2(.33,.22)));
      base*=.74+.26*smoothstep(-.36,-.06,p.y);
      // One soft join between the two pieces of fabric at the back.
      float seam=(1.-smoothstep(-.13,.02,p.z))*(1.-smoothstep(.0,.019,footprint));
      base*=1.-seam*.35*exp(-abs(p.x)*195.);
      base+=.039*seam*exp(-abs(abs(p.x)-.009)*220.);
      float underCap=smoothstep(.134,.33,p.y)*(.66+.34*front);
      base*=1.-underCap*.25;
    }
    vec3 col=base*(vec3(.424,.345,.45)+vec3(1.,.945,.803)*light+grainValue*.173);
    col+=vec3(1.,.86,.71)*shine*.81;
    col+=mix(vec3(.7,.48,.41),base,.65)*side*(.27+.56*light+grainValue*.3);
    col+=vec3(.67,.87,1.)*pow(max(.0,dot(N,normalize(vec3(1.,1.,-.8)))),4.)*side*.32;
    col+=velvet*vec3(.05,.036,.038)*max(.0,grainValue);
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`;

const featureVert=`
  varying vec2 xy;
  varying vec3 world,axisX,axisY,axisZ;
  uniform float blink;
  void main(){
    xy=uv*2.-1.;
    vec3 pos=position;
    #ifdef EYE
      pos.z+=.027*max(0.,1.-dot(xy,xy))*(1.-blink);
    #endif
    axisX=normalize(modelMatrix[0].xyz);
    axisY=normalize(modelMatrix[1].xyz);
    axisZ=normalize(modelMatrix[2].xyz);
    world=(modelMatrix*vec4(pos,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`;
const featureFrag=`
  uniform float blink,smile,jaw,width,rounding;
  uniform vec2 gaze;
  uniform vec3 iris;
  uniform samplerCube probe;
  varying vec3 world,axisX,axisY,axisZ;
  varying vec2 xy;
  float fill(float d,float aa){return 1.-smoothstep(-aa,aa,d);}
  void main(){
    vec2 q=xy;
    float aa=clamp(fwidth(q.x)*.7,.002,.088);
    vec3 ink=vec3(.023,.009,.021),col;
    #ifdef EYE
      float arc=sqrt(max(.0,1.-q.x*q.x));
      float line=arc*(smile*.46-.13);
      float hi=mix(arc*.907,line,blink);
      float lo=mix(-arc*.919+smile*.17*arc,line,blink);
      float d=max(abs(q.x)-.998,max(q.y-hi,lo-q.y));
      float stroke=.064+.03*smile;
      if(d>stroke)discard;
      vec3 eye=normalize(cameraPosition-world);
      vec3 view=vec3(dot(eye,axisX),dot(eye,axisY),dot(eye,axisZ));
      vec2 b=q-gaze+vec2(SIDE*.135,-.02)+view.xy*.035;
      float r=length(b*vec2(1.105,1.02));
      float a=atan(b.y,b.x);
      float gleam=.5+.5*sin(a*41.+cos(a*25.)+r*3.5);
      vec3 pupil=vec3(.012,.006,.025);
      vec3 gem=mix(iris,vec3(.031,.013,.059),smoothstep(-.62,.6,b.y));
      gem+=mix(iris,vec3(.95,1.,.83),.44)*(.21+.46*gleam)*smoothstep(.06,.73,-b.y);
      gem*=.57+.34*smoothstep(.46,.78,r)+.13*gleam;
      gem=mix(gem,pupil,.9*smoothstep(.74,.89,r));
      gem=mix(pupil,gem,smoothstep(.48-aa,.515+aa,r));
      vec3 white=mix(vec3(.98,.94,.81),vec3(.33,.24,.35),smoothstep(-.48,.54,q.y));
      col=mix(gem,white,smoothstep(.945-aa,.96+aa,r));
      col*=1.-.53*smoothstep(.25,.8,q.y);
      vec3 normal=normalize(axisX*q.x*.60+axisY*q.y*.55+axisZ);
      #ifdef PROBE
        col+=textureCube(probe,reflect(-eye,normal)).rgb*(.12+.21*smoothstep(.0,.98,q.y));
      #endif
      vec2 adjust=view.xy*.32;
      vec2 f=q-vec2(-.325,.355)-adjust;
      float catchLight=fill(length(f)-.173,aa)+fill(length(f-vec2(.35,.11))-.066,aa);
      catchLight+=fill(length(q-vec2(.46,-.36)-adjust*.8)-.093,aa);
      col+=vec3(.19,.24,.41)*exp(-dot(f,f)*9.);
      col=mix(col,vec3(1.,.99,.95),min(1.,catchLight));
      col=mix(col,ink,smoothstep(-.09-aa,.0,d));
      col=mix(col,ink,smoothstep(.78,1.,blink));
    #else
      float gap=.048+.697*jaw;
      float x=q.x/(.63+.14*width+.12*smile-.29*rounding*jaw);
      float edge=1.-x*x;
      float top=.038+.215*(1.-edge)*(.59+smile*.61);
      float v=q.y-top;
      float d=max(abs(x)-1.,max(v,-gap*sqrt(max(.0,edge))-v));
      if(d>.049)discard;
      col=mix(vec3(.31,.04,.068),ink,smoothstep(-.6,.045,v));
      float tongue=length(vec2(x*.65,v+gap+.19));
      col=mix(col,vec3(.98,.164,.199),fill(tongue-.42,aa)*smoothstep(.16,.48,gap));
      col=mix(col,ink,smoothstep(-.03,.026,d));
    #endif
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`;

function joint(parent,x=0,y=0,z=0){
  const g=new T.Group();
  g.position.set(x,y,z);parent.add(g);return g;
}
function patch(parent,uniforms,flags,w,h,x,y,z,rx,ry){
  const geo=new T.PlaneGeometry(w,h,20,20);
  const attr=geo.attributes.position;
  for(let k=0;k<attr.count;k++){
    const u=attr.getX(k),v=attr.getY(k);
    attr.setZ(k,-rx*u*u-ry*v*v);
  }
  const mat=new T.ShaderMaterial({uniforms,defines:flags,vertexShader:featureVert,fragmentShader:featureFrag});
  const mesh=new T.Mesh(geo,mat);
  mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}
export function makeBear(spec,studio){
  const {seed,coat,accent,fur,iris}=spec;
  const root=new T.Group(),body=joint(root,0,.68,0),head=joint(body,0,.555,0);
  root.name=spec.name;root.userData.bear=true;
  const cloth=new T.ShaderMaterial({vertexShader:plushVert,fragmentShader:plushFrag});
  const sets=new Map(),cream=0xffe0b7,sole=0xffedda,mocha=0x3b1d2c;
  function add(group,geo,c,finish=0){
    const count=geo.attributes.position.count,color=new T.Color(c);
    const tint=new Float32Array(3*count);
    for(let k=0;k<count;k++)color.toArray(tint,3*k);
    geo.setAttribute('tint',new T.BufferAttribute(tint,3));
    geo.setAttribute('finish',new T.BufferAttribute(new Float32Array(count).fill(finish),1));
    if(!sets.has(group))sets.set(group,[]);
    sets.get(group).push(geo);
  }
  function oval(g,x,y,z,a,b,d,c,f=0,rot=0,n=18){
    const geo=new T.SphereGeometry(1,n,max(8,Math.ceil(n*.65)));
    geo.scale(a,b,d);geo.rotateZ(rot);geo.translate(x,y,z);
    add(g,geo,c,f);
  }
  function stitch(g,points,thickness,color,f=0,steps=10){
    const spline=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    add(g,new T.TubeGeometry(spline,steps,thickness,5,false),color,f);
  }
  const arms=[],paws=[],ears=[],legs=[],shoes=[],brows=[];
  const u={
    blink:{value:0},jaw:{value:0},rounding:{value:0},smile:{value:.5},width:{value:0},
    gaze:{value:new T.Vector2()},iris:{value:new T.Color(iris)},probe:{value:studio?.probe??null}
  };
  const eyeFlags=studio?.probe?{PROBE:1,EYE:1}:{EYE:1};
  const shade=new T.Color(fur).multiplyScalar(.48);
  oval(body,0,0,0,.238,.283,.188,fur,0,0,26);
  oval(head,0,0,0,.414,.369,.344,fur,-1,0,52);
  const chin=joint(head,0,-.082,.308);
  oval(chin,0,0,0,.162,.109,.095,cream,0,0,32);
  // A dark velvet nose with a tapered base and stitched centre.
  oval(head,0,-.047,.398,.053,.033,.031,mocha,.85,0,22);
  oval(head,0,-.061,.399,.034,.031,.025,mocha,.79);
  oval(head,-.018,-.034,.422,.015,.0055,.005,0xfff1d9,.32,.2,12);
  stitch(chin,[[0,.026,.096],[0,-.012,.098],[0,-.035,.094]],.0032,mocha);
  const mouth=patch(chin,u,{},.221,.144,0,-.035,.094,2.1,4.25);
  mouth.rotation.x=.26;
  for(const s of [-1,1]){
    const ear=joint(head,s*.31,.275,-.045);ears.push(ear);
    ear.rotation.y=s*.34;
    oval(ear,0,0,0,.134,.139,.082,fur,0,0,28);
    oval(ear,0,.003,.052,.10,.102,.035,shade);
    oval(ear,0,0,.059,.09,.092,.032,0xef9586);
    oval(ear,0,-.016,.079,.064,.061,.014,0xffbfaa);
    for(let k=0;k<10;k++){
      const a=-1.6+.44*k;
      oval(ear,s*.113*cos(a),.114*sin(a),.047,.0036,.009,.0033,cream,0,s*a,8);
    }
    const eye=patch(head,u,{...eyeFlags,SIDE:s>0?'1.':'-1.'},.166,.181,s*.17,.027,.320,1.55,1.6);
    eye.rotation.y=s*.374;eye.rotation.x=-.075;
    const brow=joint(head,s*.17,.144,.279);brows.push(brow);
    brow.rotation.y=s*.38;brow.rotation.x=-.44;
    oval(brow,0,0,0,.047,.0105,.006,mocha,0,-s*.11);
    for(let k=0;k<3;k++){
      const a=.225+k*.019,y=-.062+(k===1?.009:0);
      const z=.344*Math.sqrt(1-(a/.414)**2-(y/.369)**2);
      oval(head,s*a,y,z,.0055,.0055,.0055,cream,0,0,8);
    }
    for(const [x,y] of [[.089,-.008],[.116,0],[.103,.014]]){
      const z=.095*Math.sqrt(1-(x/.162)**2-(y/.109)**2);
      oval(chin,s*x,y,z,.0044,.0044,.0044,0xa65b42,0,0,8);
    }
    const arm=joint(body,s*.238,.17),paw=joint(arm,0,-.322,.008);arms.push(arm);paws.push(paw);
    oval(arm,0,-.13,0,.087,.196,.088,fur);
    oval(paw,0,0,0,.10,.113,.10,fur);
    oval(paw,-s*.069,.028,.045,.052,.054,.053,fur);
    oval(paw,0,-.023,.081,.049,.043,.019,0xde7c75);
    for(let j=-1;j<=1;j++)oval(paw,j*.042,.035-abs(j)*.008,.082-abs(j)*.01,.016,.018,.016,0xf6978b,0,-j*.3,10);
    const leg=joint(root,s*.127,.29),shoe=joint(root,s*.128,.114);legs.push(leg);shoes.push(shoe);
    oval(leg,0,0,0,.098,.20,.101,fur);
    oval(shoe,0,.041,-.012,.111,.105,.12,coat);
    oval(shoe,0,-.022,.055,.12,.091,.162,coat,0,0,22);
    oval(shoe,0,-.057,.052,.126,.057,.175,sole,0,0,24);
    oval(shoe,0,-.01,.132,.103,.066,.087,accent);
    oval(shoe,0,.098,-.014,.112,.046,.116,accent);
    for(let j=0;j<3;j++){
      const y=.034+j*.021,z=.149-j*.022;
      stitch(shoe,[[-.047,y,z-.018],[0,y+.007,z],[.047,y,z-.018]],.0062,sole,0,5);
    }
    oval(shoe,s*.109,.029,-.01,.008,.029,.028,0xeab24d,.92,0,12);
  }
  for(const [group,parts] of sets){
    const geometry=mergeGeometries(parts);
    group.add(new T.Mesh(geometry,cloth));
    for(const g of parts)g.dispose();
  }
  sets.clear();
  const attire=dressBear({root,body,head,arms,paws,ears,legs,shoes},spec);


  // Plant each foot for half a stride, then return it along a lifted arc.
  // Sweep phase from travelled distance to keep the contact speed consistent.
  let at=-1,phase=0,pace=0,step=.215,lastYaw=root.rotation.y,turn=0;
  let interest=0,speech=0,joy=0,surprise=0;
  const stagger=seed%157*.27,gazeTarget=new T.Vector2();
  function update(t,speed=0,speaking=false,happy=false,close=false,acting={}){
    const dt=at<0?1/60:min(.085,max(0,t-at));at=t;
    const blend=1-Math.exp(-dt*12),quick=1-Math.exp(-dt*34);
    const now=t+stagger,run=sat((speed-2)/1.9);
    const target=sat(speed/.85),half=.205+.091*run;
    step+=(half-step)*blend;pace+=(target-pace)*blend;
    const heading=root.rotation.y-lastYaw;lastYaw=root.rotation.y;
    turn+=(max(-1,min(1,Math.atan2(sin(heading),cos(heading))*8))-turn)*blend;
    phase=(phase+min(4.1,speed)*dt*tau/(4*step))%tau;
    interest+=(Number(!!acting.listening)-interest)*blend;
    surprise+=(Number(acting.mood==='surprise')-surprise)*blend;
    speech+=(Number(!!speaking)-speech)*blend;
    const smile=happy||acting.mood==='laugh'?1:acting.mood==='smile'?.63:.31;
    joy+=(smile-joy)*blend;
    const beat=sin(phase),rise=sin(phase*2),breathe=sin(now*2.51);
    const bob=(.023+.016*run)*beat*beat*pace;
    const sway=beat*pace;
    body.position.set(.022*sway,.68+bob+.005*breathe,.01*pace);
    body.rotation.set(.055*pace+.10*run+.015*breathe,.147*cos(phase)*pace+.074*turn,-.041*sway);
    head.position.y=.555+.006*sin(now*2.51-.4)-.006*rise*pace;
    head.rotation.set(-body.rotation.x*.85+.024*sin(now*1.7)+interest*.063*sin(now*5.5)+speech*.052*sin(now*8.1)-.037*surprise,
      -.57*body.rotation.y+.055*sin(now*.84)+.064*turn,
      -.018*sway+.042*cos(now*1.3)+.08*interest+.052*speech*cos(now*2.91));
    head.rotation.x-=.52*(acting.tilt||0);
    if(acting.tilt)head.rotation.y+=.75*acting.lookX;
    const period=3.25+(seed%17)*.066,blink=abs((now+period*.5)%period-period*.5);
    u.blink.value=t<=0?0:max(sat(1.46-blink*13),joy>.87?.25:0);
    u.smile.value=joy;
    const voice=speaking?(acting.jaw??(.23+.57*abs(sin(t*15.5)+.31*sin(t*8.34)))):0;
    u.jaw.value+=(sat(voice)-u.jaw.value)*quick;
    u.width.value+=((acting.wide??.28)-u.width.value)*blend;
    u.rounding.value+=((acting.round??.18)-u.rounding.value)*quick;
    u.gaze.value.lerp(gazeTarget.set((acting.lookX??0)*.54+.045*sin(now*1.4),(acting.lookY??0)*.45+.044*cos(now*1.54)),blend);
    chin.position.y=-.082-.009*u.jaw.value;
    chin.rotation.x=.046*u.jaw.value;
    for(let i=0;i<2;i++){
      const s=i?1:-1;
      const ear=ears[i],brow=brows[i],arm=arms[i],paw=paws[i],leg=legs[i],shoe=shoes[i];
      ear.rotation.z=s*(.06*rise*pace+.036*sin(now*3+s)+.13*surprise+.09*speech*sin(now*6.25));
      ear.rotation.x=.075*sway+.21*turn*s;
      const lift=.012*interest*(s+1)+.007*speech*sin(now*7+s)+surprise*.019;
      brow.position.y=.144+lift;brow.position.z=.287-lift*.44;
      brow.rotation.z=s*(.145*joy+.24*interest-.16*surprise);
      // The gesturing paw hangs back during a step, then rises while speaking.
      const wave=(i===seed%2?speech:interest*.45)*(1.-pace);
      arm.rotation.order='ZXY';
      arm.rotation.z=s*(.225+.047*breathe+.10*pace+wave*(.66+.2*sin(now*6)));
      arm.rotation.x=-s*pace*cos(phase)*(.64+.23*run)-.045-.08*speech-wave*(1.18+.23*sin(now*5.7));
      paw.rotation.y=-s*(.80-.75*wave);
      paw.rotation.x=-.11-.16*wave;
      const portion=(phase/tau+i*.5)%1,ground=portion<=.5,p=portion*2-1;
      const reach=step*pace*(ground?1-4*portion:-cos(Math.PI*p));
      const toe=ground?0:sin(Math.PI*p)*pace;
      const liftY=(.112+.073*run)*toe;
      shoe.position.set(s*.128,.114+liftY,reach+.01);
      shoe.rotation.x=toe*(.26+.12*run)*cos(Math.PI*p);
      shoe.rotation.y=s*.064;
      const riseY=.68+bob-.212-shoe.position.y,drag=shoe.position.z-.012;
      leg.position.set(s*.127+body.position.x*.43,shoe.position.y+riseY*.5,shoe.position.z*.5+.006);
      leg.rotation.x=-Math.atan2(drag,riseY);
      leg.scale.y=Math.hypot(riseY,drag)/.354;
    }
    attire?.(t,pace,phase);
  }
  function dispose(){
    root.removeFromParent();
    const resources=new Set();
    root.traverse(m=>{
      if(!m.isMesh)return;
      resources.add(m.geometry);
      for(const material of Array.isArray(m.material)?m.material:[m.material]){
        resources.add(material);
        if(material.map)resources.add(material.map);
      }
    });
    for(const thing of resources)if(!thing.userData?.keep)thing.dispose();
  }
  const headPoint=()=>head.localToWorld(new T.Vector3(0,.02,.25));
  return {root,height:1.65,headPoint,update,dispose};
}
