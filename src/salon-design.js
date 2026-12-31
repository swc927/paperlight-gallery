// The nine collection salons keep their 3.08 m garden islands. Above the
// original walkway, an elevated reading deck connects to the lotus lift.
import * as T from 'three';
const {PI,sin,cos}=Math,half=PI/2,tau=2*PI;
const v=(...p)=>new T.Vector3(...p);
const gold=0xd69a42,brass=0xffd687,oak=0x925033,walnut=0x532520,
  cream=0xfff3d9,white=0xfff9ec,ink=0x1a2431,jade=0x29665e,
  peach=0xf2aa8b,ember=0xc9533a,pearl=0xffe7b3;
const sides=[-1,1];
const level=3.3;
const frustum=new T.Frustum(),vp=new T.Matrix4(),bounds=new T.Box3();
// Keep the reflected ceiling and lamps in the same conservative test as
// the room itself. The camera can be right at a door or in the moving lift.
export function trimSalons(mask,salons,camera){
  if(!camera?.isPerspectiveCamera)return mask;
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  for(const {i,x,z} of salons){
    const bit=1<<i;
    if(!(mask&bit))continue;
    bounds.min.set(x-11.5,-10.6,z-11.5);bounds.max.set(x+11.5,10.6,z+11.5);
    if(!frustum.intersectsBox(bounds))mask&=~bit;
  }
  return mask;
}

let car;
export function salonLift(height,openFraction=1){
  if(!car)return;
  car.position.y=Math.max(0,Math.min(level,height));
  // Keep the sliding leaves inside the shaft while passing the upper floor.
  const atStop=height<.38||height>3.07;
  const offset=.34+(atStop?.625*Math.min(1,Math.max(0,openFraction)):0);
  for(const panel of car.children)if(panel.userData.side)
    panel.position.x=offset*panel.userData.side;
}

// Each moving ornament uses a single batch per geometry and material.
// Angles are local to the island so room rotations and instancing agree.
function ornaments(group){
  const ticks=[],obj=new T.Object3D();
  function moving(geometry,material,count,paint,pose){
    const batch=new T.InstancedMesh(geometry,material,count);
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batch.boundingSphere=new T.Sphere(v(0,2.4,0),3.9);
    for(let k=0;k<count;k++)batch.setColorAt(k,new T.Color(paint(k)));
    group.add(batch);
    ticks.push(t=>{
      for(let k=0;k<count;k++){
        pose(obj,k,t);
        obj.updateMatrix();batch.setMatrixAt(k,obj.matrix);
      }
      batch.instanceMatrix.needsUpdate=true;
    });
    return batch;
  }
  return {moving,on:step=>ticks.push(step),step:t=>{for(const tick of ticks)tick(t)}};
}

function lettering(body,face,background,inkColor,w=512,h=128){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  const ctx=c.getContext('2d');
  ctx.fillStyle=background;ctx.fillRect(0,0,w,h);
  ctx.strokeStyle=inkColor;ctx.lineWidth=2;
  ctx.strokeRect(7,7,w-14,h-14);
  ctx.font=face;ctx.fillStyle=inkColor;
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(body,w/2,h*.54,w*.90);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map});
}

function deck(k){
  const {add,disk,pipe,studio:{box,wood,enamel,basic},room}=k;
  const pond=room===4,r=pond?2.18:1.54,sign=pond?1:-1;
  // Join the bridge to each round landing. The central seam is hidden by
  // the arch. Keep the foot of the bridge above a 2.95 m high free passage.
  const near=pond?1.75:1.15,len=11-near,mid=(11+near)*sign;
  const slab=(x,y,z,w,h,d,c,m=wood,theta=0)=>add(box,m,c,x,y,z,w,h,d,theta);
  if(pond){
    // Leave an actual open well through the upper deck for the lift.
    k.profile(0,0,0,[[1.16,3,brass],[2.11,3,walnut],[2.18,3.04,brass],[2.18,3.08,gold],
      [2.18,3.1,jade],[2.18,3.25,jade],[2.18,3.3,brass],[2.12,3.3,0xd39b73],
      [1.17,3.3,0xab714b],[1.16,3.3,gold],[1.16,3,walnut]],44);
  }else{
    disk(0,3.16,0,r,.26,walnut);
    disk(0,3.294,0,r,.006,0xd8a269);
    disk(0,3.063,0,r+.012,.036,brass,enamel);
    disk(0,3.02,0,r-.07,.054,walnut);
  }
  slab(mid/2,3.17,0,len,.25,2.44,walnut);
  const n=Math.ceil(len/.305);
  for(let j=0;j<n;j++){
    slab(sign*(near+len*(j+.5)/n),3.289,0,len/n-.004,.022,2.40,
      [0xcc8e5a,0xc18852,0xd09059,0xd5a16b][j%4]);
  }
  for(const s of sides){
    // Interrupt the north balustrade at the head of the spiral. The last
    // tread at (20.04, -34.08) opens directly onto the east landing.
    const start=!pond&&s<0?2.87:near,len=11-start,mid=sign*(11+start);
    for(const [h,c] of [[3.09,brass],[3.25,brass],[3.59,gold],[4.11,gold],[4.30,brass]]){
      slab(mid*.5,h,s*1.19,len,h===4.3?.08:.032,.069,c,enamel);
    }
    slab(mid*.5,3.03,s*1.09,len,.031,.09,pearl,basic);
    slab(mid*.5,4.20,s*1.19,len,.027,.036,cream,basic);
    for(let i=0;i<=16;i++){
      const x=sign*(start+len*i/16),post=i%4===0;
      slab(x,3.797,s*1.19,post?.076:.026,1,post?.076:.026,post?walnut:brass);
      if(post){
        disk(x,4.31,s*1.19,.073,.094,gold,enamel);
        k.oval(x,4.416,s*1.19,.074,.089,.074,pearl,basic);
      }
      if(i===16)break;
      // Crossed fretwork above eye level, daylight remains visible between.
      for(const dir of sides){
        const start=v(x+sign*len/32,3.85,s*1.19);
        const side=dir*sign*len/32;
        pipe(start,v(start.x+side,4.11,start.z),.011,gold,enamel);
        pipe(start,v(start.x+side,3.59,start.z),.011,gold,enamel);
      }
    }
  }
  const rail=(radius,start,end,segments)=>{
    for(let j=0;j<=segments;j++){
      const theta=start+(end-start)*j/segments;
      const next=theta+(end-start)/segments;
      const p=(a,y)=>v(radius*sin(a),y,radius*cos(a));
      pipe(p(theta,level),p(theta,4.31),.029,brass,enamel);
      if(j===segments)break;
      for(const y of [3.55,4.12,4.31])
        pipe(p(theta,y),p(next,y),y===4.31?.044:.013,y===4.31?oak:gold);
    }
  };
  if(pond){
    rail(2.14,2.16,7.265,28);
    // Shallow cut-out apron and lantern rosettes underneath the balcony.
    for(let k=0;k<18;k++){
      const a=tau*k/18;
      disk(1.86*sin(a),2.98,1.86*cos(a),.065,.045,pearl,basic);
    }
  }else{
    rail(1.48,-.77,3.68,18);
  }
}

function bookTower(k){
  const {grid,pipe,add,disk,oval,pick,rnd,studio:{box,wood,enamel,cloth,basic}}=k;
  // The barrel of the spiral stair doubles as a hand-bound book cabinet.
  disk(0,1.51,0,.98,3.02,walnut);
  for(let layer=0;layer<7;layer++){
    const y=.126+layer*.456;
    disk(0,y,0,1.26,.067,oak);
    disk(0,y-.019,0,1.27,.019,brass,enamel);
    if(layer===6)break;
    for(let b=0;b<54;b++){
      const theta=tau*b/54;
      const h=.265+.135*rnd(),radius=1.074;
      const x=sin(theta),z=cos(theta);
      if(b%9===0){
        add(box,wood,oak,1.1*x,y+.23,1.1*z,.057,.456,.34,theta);continue;
      }
      add(box,cloth,pick([jade,ink,ember,0x6a3346,0x953840,cream,oak]),radius*x,y+.036+h/2,radius*z,.123,h,.305,theta);
      for(const off of [.113,h-.016])add(box,enamel,brass,1.23*x,y+off,1.23*z,.118,.013,.012,theta);
    }
  }
  for(const s of sides){
    const radius=s<0?1.498:2.915;
    for(let j=0;j<20;j++){
      const low=j*4.21/20,high=(j+1)*4.21/20;
      const y=level*(j+1)/20;
      // Tread, riser, underside and gold edging share the indexed island.
      if(s===1){
        const profile=[[1.458,y,0xc98754],[2.955,y,0xdca168],[2.955,y-.022,brass],
          [2.955,y-.159,walnut],[1.458,y-.159,oak],[1.458,y,oak]];
        grid(profile.length-1,4,(i,b)=>{
          const [r,h,color]=profile[i],a=low+(high-low)*b/4;
          return [r*sin(a),h,r*cos(a),color];
        });
        const riser=[[y,brass],[y-.024,gold],[y-.043,walnut],[y-.171,oak],[y-.23,walnut]];
        grid(riser.length-1,1,(i,b)=>[sin(low)*(b?2.955:1.458),riser[i][0],cos(low)*(b?2.955:1.458),riser[i][1]]);
      }
      const at=(a,h)=>v(radius*sin(a),h,radius*cos(a));
      pipe(at(low,y-.07),at(low,y+.956),.029,brass,enamel);
      if(s===1)for(const h of [.24,.75])
        pipe(at(low,y+h),at(high,y+h+level/20),.018,gold);
      pipe(at(low,y+.955),at(high,y+.955+level/20),.048,walnut);
      if(j%4===0){
        const p=at(low,y+.975);
        oval(p.x,p.y,p.z,.078,.082,.078,pearl,basic);
      }
    }
  }
  deck(k);
}

// The lift runs through a clear concentric well. The two door panels slide
// independently of the structure. Its trim, lamps and plinth ride with it.
function lift(k){
  const {group,studio:{box,pot,wood,enamel,basic},pipe,disk}=k;
  const glass=new T.MeshPhongMaterial({color:0x6ed7e0,transparent:true,opacity:.21,
    shininess:90,specular:0xe6ffff,side:T.DoubleSide,depthWrite:false});
  const cabin=new T.Group();cabin.name='Lotus glass lift';car=cabin;group.add(cabin);
  const temp=new T.Object3D();
  function batch(geo,mat,rows,host=cabin){
    const parts=new T.InstancedMesh(geo,mat,rows.length);
    rows.forEach(([x,y,z,w,h,d,color],n)=>{
      temp.position.set(x,y,z);
      temp.scale.set(w,h,d);temp.updateMatrix();parts.setMatrixAt(n,temp.matrix);
      parts.setColorAt(n,new T.Color(color));
    });
    host.add(parts);
  }
  const surround=new T.Mesh(new T.CylinderGeometry(.995,.995,2.5,36,1,.82,tau-1.64),glass);
  surround.position.y=1.30;cabin.add(surround);
  batch(pot,enamel,[
    [0,.084,0,1.032,.125,1.032,walnut],[0,.166,0,1.028,.052,1.028,brass],
    [0,2.545,0,1.032,.071,1.032,brass],[0,2.624,0,1.032,.095,1.032,jade],
    [0,2.709,0,1.032,.059,1.032,brass]
  ]);
  batch(pot,basic,[[0,2.5,0,.89,.03,.89,pearl]]);
  const pins=[];
  for(let j=0;j<=8;j++){
    const a=.82+j*(tau-1.64)/8,x=sin(a),z=cos(a);
    pins.push([x,1.3,z,.024,2.4,.024,gold]);
    if(j===2||j===6)pipe(v(1.09*x,0,1.09*z),v(1.09*x,6.24,1.09*z),.055,brass,enamel);
  }
  batch(pot,enamel,pins);
  for(const side of sides){
    const panel=new T.Group();panel.userData.side=side;
    cabin.add(panel);
    const pane=new T.Mesh(box,glass);
    pane.position.set(0,1.313,.73);pane.scale.set(.687,2.32,.022);panel.add(pane);
    batch(box,wood,[[side*.328,1.32,.732,.056,2.4,.042,gold],
      [-side*.328,1.32,.732,.034,2.4,.042,brass],[0,1.02,.732,.695,.059,.042,brass]],panel);
  }
  disk(0,.392,0,1.057,.242,jade);
  disk(0,.503,0,1.069,.042,brass,enamel);
  disk(0,6.24,0,1.178,.13,jade);disk(0,6.316,0,1.18,.039,gold,enamel);
  for(const side of sides)pipe(v(side*.47,6.23,0),v(side*.47,9.86,0),.035,brass,enamel);
  const sign=lettering('S K Y   L I F T','bold 65px Georgia,serif','#183c40','#fff1b9');
  k.add(box,enamel,brass,0,2.668,1.294,1.535,.422,.087);
  k.add(k.studio.sheet,sign,white,0,2.66,1.351,1.479,.359,1);
  for(const s of sides){
    pipe(v(.685*s,2.681,1.26),v(.685*s,3.02,1.26),.019,gold,enamel);
    const x=s*1.259;
    pipe(v(x,.457,-.62),v(x,3.06,-.62),.085,jade);
    for(const y of [.52,.674,2.834,2.981])disk(x,y,-.62,.132,.071,brass,enamel);
  }
  salonLift(.31,1);
}

function koiPond(k){
  const {disk,pipe,oval,lotus,lantern,add,studio:{box,wood,basic,bead,enamel},moving}=k;
  // Broad, low basin. The small gap down the south side leads to the lift.
  disk(0,.181,0,2.744,.31,0x324645);
  disk(0,.295,0,2.76,.027,brass,enamel);
  disk(0,.399,0,2.664,.112,0x286d72,enamel);
  disk(0,.444,0,2.56,.027,0x217878,enamel);
  for(let i=0;i<14;i++){
    const a=.54+(tau-1.08)*i/13;
    if(i%3!==0)lotus(2.237*sin(a),2.237*cos(a),.20+.035*(i%3));
    else lantern(2.396*sin(a),2.396*cos(a),.451,.905);
  }
  for(let j=0;j<6;j++){
    const a=j*.337+1.126;
    disk(1.72*sin(a),.476,1.72*cos(a),.233,.104,0x6c938c);
  }
  for(let j=0;j<11;j++){
    const z=.77+j*.209,y=.47+.24*sin(PI*j/10);
    add(box,wood,oak,0,y,z,1.32,.145,.205);
    for(const s of sides){
      if(j%2===0){
        disk(s*.62,y+.21,z,.035,.52,walnut);
        oval(s*.62,y+.524,z,.057,.064,.057,brass);
      }
      if(j<10)pipe(v(s*.62,y+.46,z),v(s*.62,.93+.24*sin(PI*(j+1)/10),z+.209),.03,ember);
    }
  }
  // The fish turn along the arc. Their tails and paired fins beat out of
  // phase, and spots travel with the bodies rather than across the water.
  const colors=[0xfd6d2f,0xffb328,0xffdbad,0xfff5e5];
  moving(bead,enamel,6*9,i=>{
    const part=i%9;
    return part===1||part===5?0xf7f0cc:part===6?0xc43b13:part===7||part===8?ink:colors[Math.floor(i/9)%4];
  },(o,i,t)=>{
    const f=Math.floor(i/9),part=i%9,a=t*(.26+.017*f)+f*1.01;
    const r=1.447+.107*sin(a*3+f)+(f%2)*.396;
    let u=0,z=0,h=.487,rx=.066,ry=.026,rz=.21;
    const swish=.045*sin(8*t+f);
    if(part===1){h=.509;z=.063;rx=.058;rz=.075;ry=.015}
    if(part===2){rx=.025;ry=.017;rz=.109;u=swish*.51;z=-.195}
    if(part===3||part===4){u=swish+(part===3?1:-1)*.033;z=-.318;rx=.029;rz=.084;ry=.013}
    if(part===5||part===6){h=.511;z=part===5?-.073:.154;rx=.039;rz=.052;ry=.012}
    if(part>=7){u=.035*(part===7?1:-1);z=.135;h=.506;rx=ry=rz=.009}
    o.position.set((r+u)*sin(a)+z*cos(a),h,(r+u)*cos(a)-z*sin(a));
    o.rotation.set(0,a+half+(part===3||part===4?-swish*6+(part===3?.36:-.36):0),0);
    o.scale.set(1.196*rx,ry,1.148*rz);
  });
  moving(k.studio.ring,basic,9,()=>0x8ddccd,(o,i,t)=>{
    const f=(.42*t+i*.37)%1;
    o.position.set(1.975*sin(i*1.45),.476,1.975*cos(i*1.45));
    o.rotation.set(half,0,0);o.scale.set(.05+f*.21,.05+f*.21,.17*sin(f*PI));
  });
  // A single translucent ripple layer over the glazed basin catches the
  // window light. Two travelling wave trains cross beneath the koi.
  const ripple=new T.Mesh(new T.RingGeometry(1.024,2.539,56),new T.ShaderMaterial({
    uniforms:{t:{value:0}},transparent:true,depthWrite:false,
    vertexShader:`varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float t;varying vec2 p;
      void main(){
        float a=sin(32.*p.x-4.*t+4.*cos(8.*p.y+t));
        float b=sin(53.*p.y+6.*sin(12.*p.x+t*.5)+t*3.);
        float shine=smoothstep(1.2,2.,a+b);
        float drift=.47+.36*sin(p.y*3.+t)*cos(p.x*4.);
        gl_FragColor=vec4(mix(vec3(.04,.37,.43),vec3(.52,.91,.84),shine),drift*.6+.12*shine);
        #include <colorspace_fragment>
      }`
  }));
  ripple.rotation.x=-half;ripple.position.y=.465;
  k.group.add(ripple);k.on(t=>ripple.material.uniforms.t.value=t);
  deck(k);lift(k);
}

function fountain(k){
  const {disk,rim,oval,studio:{enamel,basic},moving}=k;
  disk(0,.396,0,1.197,.305,0xac7353,enamel);
  disk(0,.546,0,1.226,.063,brass,enamel);
  disk(0,.586,0,1.17,.048,0x74bfbd,enamel);
  disk(0,.642,0,.633,.272,0x99705d);
  rim(0,.775,0,.647);
  // Arcing jets re-enter two concentric troughs in front of the benches.
  // Pendant beads and catches strung beneath the pink canopy.
  for(let j=0;j<9;j++){
    const a=(j+.45)*tau/9,x=1.583*sin(a),z=1.583*cos(a);
    const y=2.32+.452*(.5+.5*sin(j*4));
    k.pipe(v(x,y,z),v(x,3.68,z),.008,brass);
    oval(x,y,z,.059,.127,.059,pearl,basic);
    k.disk(x,y+.117,z,.056,.036,gold,enamel);
  }
  const water=new T.SphereGeometry(1,6,4);
  moving(water,basic,12*17,i=>[0xa8ebe9,0xd8fff6,0xf0fff4][i%3],(o,i,t)=>{
    const j=Math.floor(i/17),a=tau*j/12;
    const u=(t*1.23+i%17/17+j*.41)%1;
    const height=.84+.25*sin(1.73*t+2*a);
    const r=.632+.485*u,y=.78+height*4*u*(1-u)-.169*u;
    o.position.set(r*sin(a),y,r*cos(a));
    o.rotation.set(Math.atan2(.485,4*height*(1-2*u)-.169),a,0,'YXZ');
    o.scale.set(.014,.025+.068*Math.abs(1-2*u),.014);
  });
  for(let j=0;j<12;j++){
    const a=tau*j/12;
    oval(.645*sin(a),.775,.645*cos(a),.047,.059,.047,brass);
    oval(1.114*sin(a),.613,1.114*cos(a),.068,.019,.068,white,basic);
  }
}

// A single material per instanced, articulated model keeps the turntables,
// server and light sculpture inexpensive even on a mirrored floor.
function figure(k,x,y,z,build,step,finish=k.studio.enamel){
  const parts=[],m=new T.Matrix4(),q=new T.Quaternion(),s=new T.Vector3();
  function oval(c,u,h,d,w,r=w,l=w,tilt=0,tag=''){
    parts.push({c,tag,pose:new T.Matrix4().compose(v(u,h,d),
      q.setFromAxisAngle(v(0,0,1),tilt),s.set(w,r,l))});
  }
  build(oval);
  const batch=new T.InstancedMesh(k.studio.bead,finish,parts.length);
  batch.position.set(x,y,z);batch.boundingSphere=new T.Sphere(v(0,1.21,0),1.53);
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  parts.forEach(({c},i)=>batch.setColorAt(i,new T.Color(c)));
  k.group.add(batch);
  k.on(t=>{
    const pose=step(t,batch);
    if(pose||!batch.userData.built){
      parts.forEach(({tag,pose:base},i)=>{
        const offset=pose?.[tag];
        if(offset||!batch.userData.built)batch.setMatrixAt(i,offset?m.multiplyMatrices(offset,base):base);
      });
      batch.userData.built=true;batch.instanceMatrix.needsUpdate=true;
    }
  });
}

function café(k){
  const {add,disk,oval,rim,stool,pipe,studio:{box,wood,basic,enamel,sheet,round},rug}=k;
  rug.shadow(0,.45,2.7,1.5);
  const counter=(x,y,z,w,h,d,c,material=wood,geo=box)=>add(geo,material,c,x,y,z,w,h,d);
  counter(0,.56,.58,3.87,1.08,.94,jade);
  counter(0,1.09,.58,4.08,.104,1.08,cream,enamel,round);
  counter(0,.997,1.056,3.89,.05,.06,pearl,basic);
  for(const y of [.16,.9])counter(0,y,1.071,3.86,.043,.039,gold,enamel);
  for(let j=0;j<43;j++)counter((j-21)*.088,.522,1.061,.038,.64,.045,0x408071);
  for(const x of [-1.14,0,1.14])stool(x,1.86,.39,0xb26236,PI+Math.atan2(x,2.06));
  // Espresso machine, levers, cup stacks, grinder and two latte cups.
  counter(-1.345,1.467,.525,.76,.664,.67,0xd28c6b,enamel,round);
  counter(-1.345,1.435,.83,.66,.406,.088,ink,enamel);
  for(const s of sides){
    const x=-1.345+.151*s;
    oval(x,1.696,.85,.096,.096,.03,cream);
    oval(x,1.696,.884,.015,.015,.014,ink);
    disk(x,1.557,.909,.057,.08,gold,enamel);
    pipe(v(x,1.53,.912),v(x+.099,1.53,1.031),.017,ink,enamel);
    for(let j=0;j<3;j++)disk(x,1.866+j*.064,.398,.105,.127,cream,enamel);
    const u=.237*s+.089;
    disk(u,1.167,.80,.175,.029,cream,enamel);
    disk(u,1.247,.80,.112,.16,white,enamel);rim(u,1.331,.80,.114);
    disk(u,1.335,.80,.099,.009,0x72381a);
    for(let j=0;j<3;j++)oval(u,1.346,.746+j*.039,.068-.011*j,.003,.015,cream);
  }
  disk(.819,1.387,.491,.153,.496,jade,enamel);
  disk(.819,1.736,.491,.175,.27,walnut);
  disk(.819,1.887,.491,.181,.05,gold,enamel);
  // A striped canvas awning, scalloped hem and brass café nameplate.
  for(const s of sides){
    disk(s*1.788,1.67,-.37,.065,3.34,walnut);
    for(const y of [1.14,2.92,3.22])disk(s*1.788,y,-.37,.096,.073,brass,enamel);
    pipe(v(s*1.788,2.384,-.37),v(s*1.788,3.15,.64),.03,gold,enamel);
    k.lantern(s*1.79,.684,2.546,.62);
  }
  for(let j=-7;j<=7;j++){
    const x=.28*j,c=j%2?0x246557:0xffedc9;
    add(box,k.studio.cloth,c,x,3.39,.012,.28,.087,1.85,0,.246);
    counter(x,3.064,.897,.28,.22,.068,c,k.studio.cloth);
    oval(x,2.959,.894,.14,.101,.036,c,k.studio.cloth);
  }
  const sign=lettering('C A F É   ·   0 7','bold 62px Georgia,serif','#173936','#fbe2ab');
  counter(0,2.898,.911,2.11,.56,.083,walnut);
  counter(0,2.898,.959,2.046,.51,1,white,sign,sheet);
  const nod=new T.Matrix4(),wrist=new T.Matrix4(),arm=new T.Matrix4();
  figure(k,0,0,-.20,dot=>{
    const fur=0xa6633e,dark=0x452623;
    dot(jade,0,.911,0,.416,.578,.316);
    for(const s of sides){
      dot(fur,s*.38,2.098,.003,.18,.187,.137,0,'head');
      dot(0xeab596,s*.38,2.098,.09,.113,.115,.062,0,'head');
      dot(cream,s*.417,1.262,.078,.144,.314,.143,s*.47);
      dot(fur,s*.528,1.212,.315,.114,.112,.221,0,s===1?'paw':'');
      if(s===1)dot(fur,.532,1.236,.172,.127,.181,.139,0,'forearm');
    }
    dot(fur,0,1.737,.011,.55,.478,.427,0,'head');
    for(const s of sides){
      dot(dark,s*.192,1.792,.412,.047,.064,.034,0,'head');
      dot(cream,s*.192+.012,1.811,.443,.013,.016,.01,0,'head');
      dot(peach,s*.302,1.656,.371,.068,.031,.011,0,'head');
      dot(gold,s*.13,1.333,.351,.13,.081,.03,.23*s);
    }
    dot(0xffdbad,0,1.588,.407,.223,.145,.109,0,'head');
    dot(ink,0,1.65,.493,.084,.055,.042,0,'head');
    dot(jade,0,2.126,.083,.437,.138,.341,0,'head');
    dot(0x17534c,0,2.084,.314,.331,.048,.29,0,'head');
    dot(gold,0,2.162,.394,.068,.069,.014,0,'head');
    dot(white,.525,1.331,.536,.108,.144,.105,0,'paw');
    dot(0x733b29,.525,1.447,.536,.092,.014,.091,0,'paw');
  },(t,b)=>{
    b.rotation.y=.13*sin(.66*t);
    const a=.108*sin(t*1.6),lift=.23*(1+sin(2.3*t));
    nod.makeRotationZ(a).setPosition(1.49*sin(a),1.49*(1-cos(a)),0);
    wrist.makeTranslation(-.13*lift,lift,.131*lift);
    arm.makeScale(1,1+lift*1.49,1).setPosition(-.08*lift,-1.324*lift,.109*lift);
    return {head:nod,paw:wrist,forearm:arm};
  });
  k.moving(new T.SphereGeometry(1,5,4),new T.MeshBasicMaterial({
    color:0xffecd3,transparent:true,opacity:.22,depthWrite:false
  }),18,()=>cream,(o,i,t)=>{
    const f=(t*.61+i/9)%1,s=i<9?-1:1;
    o.position.set(.089+.237*s+.049*sin(t*4+f*6),1.36+.391*f,.80);
    o.scale.setScalar(.042*sin(PI*f));
  });
  for(let j=0;j<3;j++){
    const z=.362+j*.24;
    disk(1.426,1.155,z,.22,.027,cream);
    for(let b=0;b<5;b++)oval(1.426+(b-2)*.061,1.23,z+.025*(b-2)**2,.064,.083,.084,
      b%2?0xde8b37:0xf7ad58);
  }
}

function mobileWorkshop(k){
  const {disk,oval,add,studio:{enamel,wood,box,basic},pipe}=k;
  // Turned figurines use separate copper and ceramic finishes on the same
  // family of plinths. Their axes and timing differ from the floating mobile.
  for(let j=0;j<3;j++){
    const x=(j-1)*1.29,h=j===1?1.339:.871,z=j===1?.266:.708;
    disk(x,h/2,z,.469,h,walnut);disk(x,.143,z,.534,.168,oak);
    disk(x,h-.08,z,.488,.047,pearl,basic);
    disk(x,h,z,.501,.094,gold,enamel);
    disk(x,h+.062,z,.46,.045,cream,enamel);
    k.rug.shadow(x,z,.741,.899);
    const fur=[0xc76146,0x407875,0xf2c58b][j],trim=[cream,brass,walnut][j];
    figure(k,x,h+.115,z,dot=>{
      dot(fur,0,.392,0,.251,.293,.215);
      dot(trim,0,.398,.116,.169,.214,.129);
      dot(fur,0,.81,0,.371,.338,.296);
      for(const s of sides){
        dot(fur,s*.177,.101,.043,.126,.11,.166);
        dot(fur,s*.251,.499,.141,.094,.171,.086,-s*(j*.4+.17));
        dot(fur,s*.222,1.084,.05,.117,j===1?.29:.15,.084,-s*.261);
        dot(trim,s*.222,1.084,.104,.075,j===1?.217:.09,.043,-s*.261);
        dot(ink,s*.137,.845,.275,.036,.045,.031);
        dot(white,s*.128,.853,.302,.013,.015,.013);
      }
      dot(cream,0,.723,.279,.135,.093,.063);
      dot(ink,0,.756,.328,.045,.036,.018);
    },(t,b)=>{b.rotation.y=(.399+.092*j)*t*(j%2?-1:1)+j});
    for(const s of sides)pipe(v(x+s*.442,.183,z),v(x+s*.442,h-.11,z),.028,brass,enamel);
  }
  for(const side of sides){
    // The apothecary drawers sit on their own oak and brass ladder frame.
    for(const offset of [-.335,.335]){
      const x=side*1.34+offset;
      add(box,wood,oak,x,.991,-1.935,.078,1.959,.349);
      add(box,enamel,brass,x,.101,-1.935,.099,.078,.371);
    }
    add(box,wood,walnut,side*1.34,1.965,-1.921,.853,.079,.631);
    add(box,wood,oak,side*1.34,3.068,-1.921,.853,.077,.631);
    add(box,wood,oak,side*1.34,.288,-1.921,.837,.081,.622);
  }
  for(const side of sides)for(let j=0;j<4;j++){
    const x=side*1.34,y=2.1+j*.267,z=-1.921;
    add(box,wood,0xb07243,x,y,z,.786,.272,.594);
    add(box,wood,0xe1b473,x,y,z+.305,.674,.195,.049);
    oval(x,y,z+.361,.062,.045,.06,brass);
  }
}

function lightSculpture(k){
  const {disk,oval,rim,studio:{basic,enamel},moving}=k;
  const ice=0x86faff,violet=0xae9cff;
  disk(0,.269,0,1.35,.482,ink,enamel);
  for(let j=0;j<3;j++){
    disk(0,.16+j*.121,0,1.367,.024,j===1?violet:ice,basic);
  }
  disk(0,.538,0,1.167,.074,0x485f89,enamel);
  rim(0,.572,0,.865,ice);
  for(let i=0;i<8;i++){
    const a=i*PI/4;
    oval(1.03*sin(a),.572,1.03*cos(a),.042,.041,.042,white,basic);
  }
  const geo=new T.IcosahedronGeometry(.85,1),center=new T.Mesh(geo,new T.MeshPhongMaterial({
    color:0x245bb6,emissive:0x243976,specular:0xcedaff,shininess:17,flatShading:true
  }));
  const lines=new T.LineSegments(new T.WireframeGeometry(geo),new T.LineBasicMaterial({color:ice}));
  lines.scale.setScalar(1.005);center.add(lines);k.group.add(center);
  k.on(t=>{
    center.position.y=2.53+.199*sin(t*1.37);
    center.rotation.set(.41*t,t*.568,t*.134);
  });
  moving(k.studio.ring,basic,5,i=>[ice,violet,white][i%3],(o,i,t)=>{
    o.rotation.set(half+i*.571+t*.29,t*.3+i*.20,0);
    o.position.set(0,center.position.y,0);
    o.scale.set(1.27+.164*i,1.27+.164*i,.60);
  });
  moving(new T.OctahedronGeometry(),basic,108,i=>i%2?ice:violet,(o,i,t)=>{
    const f=(i*.618+t*.25)%1,a=2.4*i+t*.611;
    const r=.817+.32*sin(PI*f);
    o.position.set(r*sin(a),.613+3.844*f,r*cos(a));
    o.rotation.set(t+a,i,t);
    o.scale.setScalar(.024*sin(PI*f));
  });
}

function moonGate(k){
  const {group,pipe,oval,add,studio:{sheet,enamel,basic,box}}=k;
  // A ring of small stars surrounding a true crescent, with a chain of
  // brass pendants above the night garden.
  const outline=new T.Shape();
  outline.moveTo(.56,1.05);
  outline.bezierCurveTo(-1.65,1.47,-1.64,-1.62,.333,-1.22);
  outline.bezierCurveTo(1.053,-1.142,1.262,-.579,1.338,-.178);
  outline.bezierCurveTo(.627,-1.328,-1.048,.196,.56,1.05);
  const moon=new T.Mesh(new T.ExtrudeGeometry(outline,{depth:.124,curveSegments:24,
    bevelThickness:.03,bevelSize:.03,bevelSegments:2}),new T.MeshBasicMaterial({color:0xffe7a6}));
  moon.position.set(-.21,3.16,-.541);moon.rotation.z=.207;group.add(moon);
  for(let i=0;i<30;i++){
    const a=i*tau/30,d=i%3?.042:.091;
    oval(1.892*sin(a),3.06+1.892*cos(a),-.63,d,d,d,pearl,basic);
  }
  for(const s of sides){
    pipe(v(1.43*s,4.653,-.69),v(1.43*s,9.48,-.69),.012,brass,enamel);
    for(let j=0;j<3;j++){
      const x=(1.994+.285*j)*s,h=3.885-.58*j;
      pipe(v(x,h,-.718),v(x,8.89,-.718),.012,brass,enamel);
      oval(x,h,-.718,.101,.17,.101,pearl,basic);
    }
  }
  k.moving(new T.OctahedronGeometry(),basic,49,i=>i%3?pearl:0xaedeff,(o,i,t)=>{
    const a=i*2.397+t*.067,r=1.595+.714*sin(t*.4+i);
    o.position.set(r*sin(a),3.2+1.85*cos(a),.221+.81*cos(3*a));
    o.scale.setScalar(.014+.024*(.5+.5*sin(i+t*1.41)));
    o.rotation.set(0,a,t*.24);
  });
  const plaque=lettering('M A R I N A    B A Y','bold 57px Georgia,serif','#302c46','#ffdfad');
  add(box,enamel,brass,0,1.417,-.352,2.10,.513,.096);
  add(sheet,plaque,white,0,1.417,-.298,2.044,.474,1);
}

function conservatory(k){
  const {studio:{wood,leaf,blade,basic,enamel},pipe,add,oval,rnd,pick}=k;
  // A planted, suspended pergola above the citrus garden naturally frames
  // the view through the sunroom's nearly full-height windows.
  for(let j=0;j<18;j++){
    const a=tau*j/18,x=3.67*sin(a),z=3.67*cos(a),y=5.43+.21*sin(a*3);
    pipe(v(x,y,z),v(x,8.62,z),.016,brass,enamel);
    k.disk(x,y,z,.201,.237,0xab5b31);
    k.disk(x,y+.109,z,.232,.072,gold,enamel);
    for(let b=0;b<3;b++){
      const turn=a+b*2.32,reach=.45+.68*rnd();
      const px=x+.215*sin(turn),pz=z+.215*cos(turn);
      pipe(v(x,y+.121,z),v(px,y-.178,pz),.012,0x294d2d,wood);
      pipe(v(px,y-.178,pz),v(px,y-reach,pz),.01,0x376035,wood);
      for(let f=0;f<9;f++){
        const size=.144-.008*f;
        add(blade,leaf,pick([0x3e6b36,0x819a44,0x517442,0x9fab4b]),
          px,y-f*reach/8,pz,size*1.58,size*2.13,size*2.17,turn+2.39*f,2);
      }
      oval(px,y-reach-.044,pz,.053,.076,.053,0xffb337,basic);
    }
  }
}
function calligraphy(k){
  const {add,studio:{box,wood,sheet,enamel}}=k;
  // Hand-shaped brush strokes on a deckle paper ground. No font dependency.
  const paper=document.createElement('canvas');
  paper.width=384;paper.height=768;
  const c=paper.getContext('2d');
  c.fillStyle='#ffeccf';c.fillRect(0,0,384,768);
  for(let i=0;i<3400;i++){
    c.fillStyle=i%2?'#c5a58338':'#fff8da45';c.fillRect(384*k.rnd(),768*k.rnd(),k.rnd()*12,1);
  }
  c.fillStyle='#c84e2d';c.beginPath();c.arc(191,209,126,0,tau);c.fill();
  c.fillStyle='#25191f';
  for(const path of [
    // 春, spring. The three crossbars widen in rhythm with the two arms.
    'M97 152 Q167 145 255 122 L277 135 Q260 151 116 173 Z',
    'M84 215 Q133 212 269 186 L293 201 Q267 217 99 234 Z',
    'M44 282 Q171 265 319 251 L334 273 Q275 273 66 303 Z',
    'M165 88 Q188 83 210 106 Q185 330 44 410 Q163 282 165 88 Z',
    'M198 275 Q245 342 351 354 L318 392 Q245 385 193 288 Z',
    'M113 382 L145 397 L148 598 L125 591 Z',
    'M126 384 L239 366 L266 384 L249 587 L224 593 L231 393 L130 410 Z',
    'M138 474 L225 459 L243 480 L138 496 Z',
    'M133 560 L234 548 L246 571 L139 585 Z'
  ])c.fill(new Path2D(path));
  c.fillStyle='#a5271e';c.fillRect(272,607,56,72);
  c.fillStyle='#ffdfad';for(let j=0;j<5;j++)c.fillRect(281,613+j*13,38,6);
  const map=new T.CanvasTexture(paper);map.colorSpace=T.SRGBColorSpace;
  const art=new T.MeshBasicMaterial({map});
  for(const y of [1.044,4.414])add(box,wood,ink,1.198,y,-1.385,1.977,.108,.105);
  add(box,wood,0x473430,1.198,2.73,-1.381,1.79,3.36,.06);
  add(sheet,art,white,1.198,2.73,-1.34,1.444,3.09,1);
  for(const s of sides)k.pipe(v(1.198+s*.576,4.42,-1.37),v(1.198+s*.576,9.47,-1.37),.012,brass,enamel);
}
export function signature(k){
  Object.assign(k,ornaments(k.group));
  switch(k.room){
    case 0:fountain(k);break;
    case 1:calligraphy(k);break;
    case 2:conservatory(k);break;
    case 3:bookTower(k);break;
    case 4:koiPond(k);break;
    case 5:mobileWorkshop(k);break;
    case 6:café(k);break;
    case 7:lightSculpture(k);break;
    case 8:moonGate(k);break;
  }
  return k.step;
}
