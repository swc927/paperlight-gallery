// Sculpted vinyl visitors. The body faces +Z, with each moving part batched
// separately so the idle, walk and speech animations share one set of joints.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {dressBear} from './bear-clothes.js';
import {headwear} from './bear-headwear.js';
import {dressCollection} from './collection-rig.js';
import {aquaticPose} from './swimming.js';
import {collectionActions} from './collection-actions.js';
import {vinylFinish} from './vinyl-finish.js';

const tau=2*Math.PI,{sin,cos,max,min,abs,sign}=Math;
const sat=x=>max(0,min(1,x));
function joint(parent,x=0,y=0,z=0){
  const g=new T.Group();
  g.position.set(x,y,z);parent.add(g);return g;
}

// Project a unit sphere radially onto a softened shell. The analytic normal
// avoids a hard ridge at the UV seam, especially on the sides of the snout.
function shell(w,h,d,power,n){
  const geo=new T.SphereGeometry(1,n,Math.max(9,Math.floor(n*.62)));
  const p=geo.attributes.position,normals=geo.attributes.normal;
  const slope=x=>sign(x)*abs(x)**(power-1);
  const v=new T.Vector3();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const k=(abs(x)**power+abs(y)**power+abs(z)**power)**(-1/power);
    p.setXYZ(i,w*x*k,h*y*k,d*z*k);
    v.set(slope(x)/w,slope(y)/h,slope(z)/d).normalize();
    normals.setXYZ(i,v.x,v.y,v.z);
  }
  return geo;
}

// Nested shells for the bezel, retaining ring and convex display. A solid
// edge and rolled corners keep it readable at grazing angles.
function shield(width,height,z,roll){
  const pos=[],ix=[],segments=64;
  const rows=[[.93,-.047],[.99,-.039],[1,-.024],[1,-.011],[.986,-.004],[.962,0]];
  for(let j=1;j<12;j++)rows.push([.962*(1-j/12),.010*(1-(1-j/12)**2)]);
  for(const [r,depth] of rows){
    for(let i=0;i<segments;i++){
      const a=tau*i/segments,c=cos(a),s=sin(a),k=(abs(c)**4+abs(s)**4)**(-.25);
      const x=r*width*c*k;
      const y=height*r*s*k+.033+roll*x*x;
      const zz=z+depth-.35*x*x-4.*x**4-.96*(y-.035)**2;
      pos.push(x,y,zz);
    }
  }
  for(let j=1;j<rows.length;j++)for(let i=0;i<segments;i++){
    const k=j*segments+i,l=j*segments+(i+1)%segments;
    ix.push(k-segments,l-segments,k,l-segments,l,k);
  }
  const pole=pos.length/3;
  pos.push(0,.033,z+.010);
  for(let i=0;i<segments;i++)ix.push(pole-segments+i,pole-segments+(i+1)%segments,pole);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setIndex(ix);geo.computeVertexNormals();return geo;
}
function lipSurface(chin,u,collection=false){
  const geometry=new T.PlaneGeometry(.218,.113,16,10);
  const attr=geometry.attributes.position;
  for(let i=0;i<attr.count;i++){
    const x=attr.getX(i),y=attr.getY(i)-.034;
    if(collection){
      const v=y-.024;
      attr.setXYZ(i,x,v,.094*Math.sqrt(1-(x/.205)**2-(v/.175)**2)+.002);
      continue;
    }
    attr.setXYZ(i,x,y,.101*Math.pow(Math.max(0,1-(abs(x)/.168)**2.5-(abs(y)/.096)**2.5),.4)+.0017);
  }
  const material=new T.ShaderMaterial({
    uniforms:u,defines:collection?{PORTRAIT:1}:{},
    vertexShader:`
      varying vec2 xy;
      void main(){xy=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      uniform float jaw,smile,width,rounding;
      varying vec2 xy;
      void main(){
        #ifdef PORTRAIT
          if(jaw<.025)discard;
        #endif
        float x=xy.x/(.63+.14*width+.12*smile-.29*rounding*jaw);
        float gap=.074+.64*jaw;
        float v=xy.y-.23*x*x*(.21+smile*1.1);
        float d=max(abs(x)-1.,max(v,-gap*sqrt(max(.0,1.-x*x))-v));
        if(d>.068)discard;
        vec3 ink=vec3(.012,.007,.018);
        vec3 col=mix(vec3(.23,.026,.041),ink,smoothstep(-.6,.045,v));
        float tongue=length(vec2(x*.65,v+gap+.19));
        col=mix(col,vec3(.92,.14,.18),(1.-smoothstep(.35,.42,tongue))*smoothstep(.16,.48,gap));
        gl_FragColor=vec4(mix(col,ink,smoothstep(-.045,.026,d)),1.);
        #include <colorspace_fragment>
      }`
  });
  chin.add(new T.Mesh(geometry,material));
}

export function makeBear(spec,studio){
  const {seed,coat,accent,fur,iris}=spec;
  const root=new T.Group(),body=joint(root,0,.68,0),head=joint(body,0,.561,0);
  root.name=spec.name;root.userData.bear=true;root.userData.bearNumber=spec.number;
  const u={
    blink:{value:0},jaw:{value:0},rounding:{value:0},smile:{value:.5},width:{value:0},
    gaze:{value:new T.Vector2()},iris:{value:new T.Color(iris)},probe:{value:studio?.probe??null}
  };
  u.pattern={value:spec.i%4};
  if(spec.traits){
    root.userData.collection=true;
    const sides=[-1,1],arms=sides.map(s=>joint(body,s*.315,.126,0));
    const parts={root,body,head,arms,chin:joint(head),ears:sides.map(()=>joint(head)),
      paws:arms.map(arm=>joint(arm,0,-.39,.018)),legs:sides.map(s=>joint(root,s*.131,.29)),
      shoes:sides.map(s=>joint(root,s*.132,.114))};
    const attire=dressCollection(parts,spec,{shell,probe:u.probe.value,u,lipSurface});
    return animate(parts,spec,u,attire);
  }
  const vinyl=vinylFinish(u);
  const sets=new Map(),cream=0xfff1db,ink=0x151627,graphite=0x292943;
  const metal=seed%3?0xffbc65:0xcadbea;
  function add(group,geo,c,finish=.6){
    geo.deleteAttribute('uv');
    if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i));
    const count=geo.attributes.position.count,color=new T.Color(c);
    const tint=new Float32Array(3*count);
    for(let k=0;k<count;k++)color.toArray(tint,3*k);
    geo.setAttribute('tint',new T.BufferAttribute(tint,3));
    geo.setAttribute('finish',new T.BufferAttribute(new Float32Array(count).fill(finish),1));
    if(!sets.has(group))sets.set(group,[]);
    sets.get(group).push(geo);
  }
  function oval(g,x,y,z,a,b,d,c,f=.62,rot=0,n=20,power=2){
    const geo=shell(a,b,d,power,n);
    geo.rotateZ(rot);geo.translate(x,y,z);
    add(g,geo,c,f);
  }
  function block(g,x,y,z,w,h,d,c,r=.014,f=.47,rz=0,rx=0,ry=0){
    const geo=new RoundedBoxGeometry(w,h,d,1,r);
    geo.rotateX(rx);geo.rotateY(ry);geo.rotateZ(rz);geo.translate(x,y,z);
    add(g,geo,c,f);
  }
  function hoop(g,x,y,z,r,wire,c,f=.7,angle=0){
    const geo=new T.TorusGeometry(r,wire,8,32);
    geo.rotateX(angle);geo.translate(x,y,z);add(g,geo,c,f);
  }
  function stitch(g,points,thickness,color,f=0,steps=10){
    const spline=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    add(g,new T.TubeGeometry(spline,steps,thickness,6,false),color,f);
  }
  const arms=[],paws=[],ears=[],legs=[],shoes=[];
  const shade=new T.Color(fur).multiplyScalar(.56);
  const trim=new T.Color(iris).lerp(new T.Color(cream),.10);
  const pants=new T.Color(coat).lerp(new T.Color(ink),.70);
  oval(body,0,.02,0,.218,.264,.164,ink,.12);
  oval(body,0,-.205,0,.227,.094,.16,pants,.16,0,24,3);
  oval(body,0,.212,0,.135,.11,.122,fur,.4);
  hoop(body,0,.208,0,.143,.022,ink,.46,Math.PI*.5);
  hoop(body,0,.221,0,.141,.008,metal,1.61,Math.PI*.5);
  oval(head,0,0,0,.41,.33,.335,fur,-1,0,64,2.55);
  // Contrasting moulded nose and moving lower muzzle.
  const chin=joint(head,0,-.137,.305);
  oval(chin,0,0,0,.168,.096,.101,cream,.49,0,40,2.5);
  oval(head,0,-.102,.397,.064,.035,.033,ink,.9,0,26,2.65);
  oval(head,0,-.118,.399,.045,.024,.026,ink,.78);
  stitch(chin,[[0,.005,.1],[0,-.012,.102],[0,-.036,.098]],.0038,ink,.35);
  lipSurface(chin,u);
  const height=.124+(spec.i%3-1)*.006;
  const roll=[.04,.18,-.05][spec.i%3];
  add(head,shield(.38,height+.013,.35,roll),ink,.57);
  add(head,shield(.372,height+.005,.36,roll),trim,1.6);
  add(head,shield(.359,height-.009,.369,roll),graphite,.65);
  add(head,shield(.349,height-.018,.374,roll),ink,3);
  for(const s of [-1,1]){
    const ear=joint(head,s*.376,.258,-.038);ears.push(ear);
    ear.scale.set(1.19,1.19,1.15);ear.rotation.y=s*.21;
    oval(ear,0,0,0,.14,.14,.079,fur,.78,0,32,2.2);
    hoop(ear,0,0,.042,.108,.011,shade);
    hoop(ear,0,0,.052,.103,.008,metal,1.55);
    oval(ear,0,0,.054,.095,.095,.026,graphite,.63,0,28);
    hoop(ear,0,0,.069,.081,.005,trim,.85);
    for(let k=-1;k<=1;k++){
      block(ear,k*.03,.005*k,.082,.012,.076-.026*abs(k),.006,iris,.006,.97,-.32);
    }
    if(s>0)hoop(ear,.118,-.048,.006,.038,.008,metal,1.72,1.02);
    // Side hinges and side rails are visible when passing another player.
    block(head,s*.375,.038,.133,.062,.089,.244,ink,.023,.58,0,0,-s*.215);
    block(head,s*.407,.038,.092,.018,.068,.101,accent,.012,.68,0,0,-s*.215);
    for(let k=-1;k<=1;k++)block(head,s*.421,.037,.09+k*.022,.012,.038,.008,metal,.003,1.58,0,.32,-s*.215);
    for(const x of [.095,.116])oval(chin,s*x,-.013,.101*Math.pow(1-(x/.168)**2.5,.4),.004,.004,.004,0x794834,.22,0,10);
    const arm=joint(body,s*.248,.17),paw=joint(arm,0,-.323,.008);
    arms.push(arm);paws.push(paw);
    oval(arm,0,-.136,0,.078,.177,.079,fur);
    oval(paw,0,0,0,.093,.102,.094,fur,.7,0,24,2.6);
    oval(paw,-s*.066,.01,.055,.052,.058,.052,fur);
    hoop(paw,0,.078,0,.076,.014,ink,.72,Math.PI*.5);
    hoop(paw,0,.093,0,.079,.009,metal,1.6,Math.PI*.5);
    if(s===-1)block(paw,s*.039,.072,.068,.086,.049,.038,metal,.013,1.64,0,0,s*.45);
    for(let j=-1;j<=1;j++){
      oval(paw,j*.043,-.037,.078-abs(j)*.004,.032,.047,.018,fur,.65,0,12);
    }
    const leg=joint(root,s*.131,.29),shoe=joint(root,s*.132,.114);
    legs.push(leg);shoes.push(shoe);
    oval(leg,0,0,0,.111,.201,.122,pants,.095,0,18,3.4);
    block(leg,s*.1,.002,-.01,.041,.133,.157,coat,.012,.18);
    block(leg,s*.116,.046,-.01,.018,.041,.166,pants,.007,.25);
    block(leg,s*.128,.048,.021,.006,.017,.037,accent,.004);
    // Two-piece cupsole, contrasting toe cap, heel tab and floating laces.
    block(shoe,0,-.082,.042,.250,.064,.363,ink,.027,.22);
    block(shoe,0,-.056,.042,.255,.058,.371,cream,.024,.32);
    block(shoe,0,-.01,.044,.24,.094,.337,coat,.041,.48);
    block(shoe,0,.043,-.027,.234,.157,.214,coat,.039,.38);
    block(shoe,0,.085,-.026,.234,.056,.227,accent,.022,.32);
    block(shoe,0,.079,-.136,.046,.105,.026,accent,.011);
    block(shoe,0,.065,.074,.132,.067,.173,graphite,.014,.16,0,.59);
    oval(shoe,0,.008,.147,.117,.041,.069,cream,.39,0,18,3);
    for(let j=0;j<3;j++){
      const y=.052+j*.017,z=.145-j*.023;
      stitch(shoe,[[-.076,y-.015,z-.007],[0,y+.007,z],[.076,y-.015,z-.007]],.0069,cream,.26,6);
    }
    for(let j=-1;j<=1;j++)block(shoe,s*.117,-.007,.031+j*.037,.013,.068,.017,accent,.004,.63,0,-.42);
  }
  // A recessed, seven-segment catalogue badge is readable from the rear.
  // The number is part of the shell, so it follows a turn or a head tilt.
  const digits=String(spec.number).slice(-5);
  const bars=[0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d,0x07,0x7f,0x6f];
  const marks=[[0,.023,1],[.013,.012,0],[.013,-.012,0],[0,-.023,1],
    [-.013,-.012,0],[-.013,.012,0],[0,0,1]];
  const labelWidth=digits.length*.043+.060;
  block(head,0,-.065,-.322,labelWidth+.014,.099,.033,shade,.016);
  block(head,0,-.065,-.336,labelWidth,.088,.014,ink,.007);
  for(const side of [-1,1]){
    oval(head,side*(labelWidth*.5-.014),-.065,-.344,.005,.005,.003,metal,1.6,0,10);
  }
  for(const [i,char] of [...digits].entries()){
    const x=(digits.length*.5-i-.5)*.043;
    for(const [j,[dx,dy,h]] of marks.entries())if(bars[Number(char)]&(1<<j)){
      const geo=new T.BoxGeometry(h?.022:.005,h?.005:.018,.002);
      geo.translate(x-dx,-.065+dy,-.344);add(head,geo,cream,.32);
    }
  }
  for(const [group,parts] of sets){
    const geometry=mergeGeometries(parts);
    group.add(new T.Mesh(geometry,vinyl));
    for(const g of parts)g.dispose();
  }
  sets.clear();
  const attire=dressBear({root,body,head,arms,paws,ears,legs,shoes},spec);
  headwear(head,spec);

  return animate({root,body,head,arms,chin,ears,paws,legs,shoes},spec,u,attire);
}

function animate({root,body,head,arms,chin,ears,paws,legs,shoes},spec,u,attire){
  const {seed}=spec,rest=chin.position.y;
  // Plant each foot for half a stride, then return it along a lifted arc.
  // Sweep phase from travelled distance to keep the contact speed consistent.
  const paddle=spec.traits?aquaticPose(body,head,arms,legs,shoes):null;
  const actions=spec.traits?collectionActions({root,head,body,arms,paws},seed):null;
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
    const stride=root.userData.roomStride;
    phase=stride==null?(phase+min(4.1,speed)*dt*tau/(4*step))%tau:stride*tau/.82%tau;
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
    head.position.y=.561+.006*sin(now*2.51-.4)-.006*rise*pace;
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
    chin.position.y=rest-.009*u.jaw.value;
    chin.rotation.x=.046*u.jaw.value;
    for(let i=0;i<2;i++){
      const s=i?1:-1;
      const ear=ears[i],arm=arms[i],paw=paws[i],leg=legs[i],shoe=shoes[i];
      ear.rotation.z=s*(.06*rise*pace+.036*sin(now*3+s)+.13*surprise+.09*speech*sin(now*6.25));
      ear.rotation.x=.075*sway+.21*turn*s;
      // The gesturing paw hangs back during a step, then rises while speaking.
      const wave=(i===seed%2?speech:interest*.45)*(1.-pace);
      arm.rotation.order='ZXY';
      arm.rotation.y=0;
      arm.rotation.z=s*(.225+.047*breathe+.10*pace+wave*(.66+.2*sin(now*6)));
      arm.rotation.x=-s*pace*cos(phase)*(.64+.23*run)-.045-.08*speech-wave*(1.18+.23*sin(now*5.7));
      paw.rotation.y=-s*(.80-.75*wave);
      paw.rotation.x=-.11-.16*wave;
      const portion=(phase/tau+i*.5)%1,ground=portion<=.5,p=portion*2-1;
      const reach=step*pace*(ground?1-4*portion:-cos(Math.PI*p));
      const toe=ground?0:sin(Math.PI*p)*pace;
      const liftY=(.112+.073*run)*toe;
      shoe.position.set(s*.132,.114+liftY,reach+.01);
      shoe.rotation.x=toe*(.26+.12*run)*cos(Math.PI*p);
      shoe.rotation.y=s*.064;
      const riseY=.68+bob-.212-shoe.position.y,drag=shoe.position.z-.012;
      leg.position.set(s*.131+body.position.x*.43,shoe.position.y+riseY*.5,shoe.position.z*.5+.006);
      leg.rotation.x=-Math.atan2(drag,riseY);
      leg.scale.y=Math.hypot(riseY,drag)/.354;
    }
    const action=actions?.step(t,dt,acting,close,speaking,pace);
    const lift=action?.play??0;
    if(lift){
      body.rotation.y-=.24*lift;
      head.rotation.y+=.39*lift;
      head.rotation.z-=.14*lift;
      head.rotation.x-=.09*lift;
      u.smile.value+=lift*(1-u.smile.value);
    }
    attire?.(t,pace,phase,speech,lift,action?.age);
    paddle?.(root.userData);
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
  return {root,height:1.70,headPoint,update,dispose,flourish:actions?.flourish,point:actions?.point};
}
