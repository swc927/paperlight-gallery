import * as T from 'three';

// The simulation lives in pool metres. Its fixed time step keeps the wave speed,
// damping and spacing of wake crests independent of display refresh rate.
const cap=(x,a,b)=>Math.max(a,Math.min(b,x));
const tau=2*Math.PI;
function field(mobile){
  const perMetre=mobile?10:16,w=18*perMetre,h=12*perMetre,n=w*h;
  let now=new Float32Array(n),prev=new Float32Array(n);
  const foam=new Float32Array(n),shade=new Float32Array(n);
  const raw=new Uint8ClampedArray(n*4);
  for(let i=0;i<raw.length;i+=4)raw[i]=raw[i+1]=128;
  const map=new T.DataTexture(new Uint8Array(raw.buffer),w,h,T.RGBAFormat);
  map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
  // A soft pressure impulse, short-lived bubbles and a contact shadow.
  function touch(x,z,r,pressure,bubbles=0,shadow=0){
    const u=(x+9)*perMetre-.5,v=(z+10)*perMetre-.5,d=r*perMetre;
    const x1=Math.max(1,Math.ceil(u-d)),x2=Math.min(w-2,Math.floor(u+d));
    const z1=Math.max(1,Math.ceil(v-d)),z2=Math.min(h-2,Math.floor(v+d));
    for(let j=z1;j<=z2;j++)for(let k=x1;k<=x2;k++){
      const f=1-((k-u)*(k-u)+(j-v)*(j-v))/(d*d);
      if(f<=0)continue;
      const i=j*w+k,s=f*f;
      prev[i]-=pressure*s;
      foam[i]=Math.max(foam[i],bubbles*f);
      shade[i]=Math.max(shade[i],shadow*s);
    }
  }
  function simulate(dt){
    const c2=Math.min(.44,(dt*perMetre*1.18)**2);
    const decay=Math.exp(-dt*1.85),fade=Math.exp(-dt*2.53);
    for(let j=1;j<h-1;j++)for(let i=j*w+1,end=i+w-2;i<end;i++){
      const a=now[i],l=now[i-1],r=now[i+1],u=now[i-w],d=now[i+w];
      const v=(a-prev[i])*decay+(r+l+u+d-4*a)*c2;
      prev[i]=(a+v)*.998;
      const k=i*4;
      raw[k]=128+86*(r-l);raw[k+1]=128+86*(d-u);
      raw[k+2]=255*foam[i];raw[k+3]=255*shade[i];
      foam[i]*=fade;shade[i]=0;
    }
    const old=now;now=prev;prev=old;
    map.needsUpdate=true;
  }
  return {map,simulate,touch};
}

// All airborne water is one draw. Each bead falls back under gravity and
// creates a smaller impulse where it lands. Bound storage even in a full room.
function spray(scene,mobile,touch){
  const count=mobile?260:512;
  const drops=Array.from({length:count},()=>({life:0}));
  const points=new T.BufferGeometry();
  const positions=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  const detail=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  points.setAttribute('position',positions);points.setAttribute('bead',detail);
  const shader=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{screenHeight:{value:640}},
    vertexShader:`
      attribute vec3 bead;
      uniform float screenHeight;
      varying vec2 air;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(bead.x*projectionMatrix[1][1]*screenHeight/max(-p.z,.1),1.3,21.);
        air=bead.yz;
      }`,
    fragmentShader:`
      varying vec2 air;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        uv.x*=air.y;
        float r=dot(uv,uv);
        if(r>1.)discard;
        vec2 star=uv-vec2(-.23,-.33);
        float glint=exp(-dot(star,star)*7.);
        vec3 tint=mix(vec3(.065,.54,.71),vec3(.92,1.,1.),.38+.58*r);
        gl_FragColor=vec4(tint+glint*.81,air.x*(.7+.3*glint)*(1.-smoothstep(.58,1.,r)));
        #include <colorspace_fragment>
      }`
  });
  const mist=new T.Points(points,shader),size=new T.Vector2();
  mist.name='Pool spray';mist.renderOrder=2;mist.frustumCulled=false;mist.visible=false;
  mist.onBeforeRender=r=>shader.uniforms.screenHeight.value=r.getDrawingBufferSize(size).y;
  scene.add(mist);
  let next=0;
  function splash(x,z,angle,force,entry,low){
    const n=Math.round((low?13:21)*force*(entry?4.8:1));
    for(let i=0;i<n;i++){
      const b=drops[next++%count],a=angle+(Math.random()-.5)*(entry?tau:2.68);
      const dx=Math.sin(a),dz=Math.cos(a);
      const reach=(.32+Math.random()*.96)*force;
      const r=entry?.26+Math.random()*.28:Math.random()*.14;
      b.x=x+r*dx;b.z=z+r*dz;b.y=.007;
      b.dx=dx*reach;b.dz=dz*reach;
      b.dy=(.92+Math.random()*1.08)*force*(entry?1.65:1);
      b.radius=.01+Math.random()*.022;b.life=1;
    }
  }
  function step(dt){
    let used=0;
    for(const b of drops){
      if(!b.life)continue;
      b.x+=dt*b.dx;b.z+=dt*b.dz;
      b.y+=dt*(b.dy-4.9*dt);b.dy-=9.8*dt;
      if(Math.abs(b.x)>8.99||Math.abs(b.z+4)>5.99){b.life=0;continue}
      if(b.y<0){
        b.life=0;
        if(b.radius>.018)touch(b.x,b.z,.118,-.08,.48);
        continue;
      }
      positions.setXYZ(used,b.x,b.y-.021,b.z);
      detail.setXYZ(used,b.radius,.93,1+.32*Math.abs(b.dy));used++;
    }
    mist.visible=used>0;
    if(!used)return;
    points.setDrawRange(0,used);
    positions.needsUpdate=detail.needsUpdate=true;
  }
  return {splash,step};
}

// One instanced strip for the opening sheet of water and its receding waves.
// The sheet breaks into pointed fingers first, then the lower crest travels
// across the surface. Alternating paw splashes only span an outward arc.
function crests(scene,mobile){
  const count=mobile?24:40,n=mobile?92:128;
  const geometry=new T.InstancedBufferGeometry();
  const profile=[],faces=[];
  for(let layer=0;layer<3;layer++)for(let j=0;j<=n;j++){
    const i=profile.length/3;
    if(j<n)faces.push(i,i+1,i+2,i+1,i+3,i+2);
    profile.push(j/n,0,layer,j/n,1,layer);
  }
  geometry.setIndex(faces);
  geometry.setAttribute('position',new T.Float32BufferAttribute(profile,3));
  const origin=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage);
  const impact=new T.InstancedBufferAttribute(new Float32Array(count*2),2).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('origin',origin);geometry.setAttribute('impact',impact);
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      attribute vec4 origin;
      attribute vec2 impact;
      varying vec3 surface;
      varying vec2 edge;
      void main(){
        float t=origin.z,base=position.y,layer=position.z;
        float jump=impact.y;
        float span=mix(.86,3.141593,jump);
        float a=origin.w+(2.*position.x-1.)*span;
        float noise=.51+.25*sin(a*13.+origin.y*3.)+.15*sin(a*19.-t*3.3)+.085*sin(a*7.+origin.x);
        float fade=mix(sin(position.x*3.141593),1.,jump);
        float size=impact.x*mix(.39,1.,jump);
        float r=mix(.055,.38,jump)+t*1.22;
        float height=.007;
        float alpha;
        if(layer<.5){
          float u=clamp(t/(.21+.17*size),.0,1.);
          float lift=4.*u*(1.-u)*size*fade;
          height+=base*lift*(.095+.34*noise*noise);
          r+=base*lift*(.14+.19*noise);
          alpha=(1.-u*u)*(.36+.6*base);
        }else{
          float age=t-.15*(layer-1.);
          alpha=step(.0,age)*(1.-smoothstep(.1,mix(.82,1.42,jump),age))*(.88-.32*layer);
          height+=.014+noise*.009;
          r+=base*(.03+.041*noise)-.185*(layer-1.);
        }
        vec2 p=origin.xy+vec2(sin(a),cos(a))*(r+noise*.034);
        edge=vec2(9.-abs(p.x),6.-abs(p.y+4.));
        surface=vec3(base,alpha*fade*(.32+.69*noise),layer);
        gl_Position=projectionMatrix*viewMatrix*vec4(p.x,height-.026,p.y,1.);
      }`,
    fragmentShader:`
      varying vec3 surface;
      varying vec2 edge;
      void main(){
        if(min(edge.x,edge.y)<0.)discard;
        float b=surface.x;
        float line=surface.z<.5?smoothstep(.48,1.,b):4.*b*(1.-b);
        gl_FragColor=vec4(mix(vec3(.085,.53,.69),vec3(.88,1.,1.),line),surface.y*(.52+line*.48));
        #include <colorspace_fragment>
      }`
  });
  const rings=new T.Mesh(geometry,mat);
  rings.name='Pool crests';rings.frustumCulled=false;rings.visible=false;rings.renderOrder=1;
  rings.userData.splash=true;scene.add(rings);
  const events=Array.from({length:count},()=>({age:9}));
  let next=0;
  function emit(x,z,angle,force,entry){
    const e=events[next++%count];
    e.x=x;e.z=z;e.angle=angle;e.force=force;e.entry=entry;e.age=0;
  }
  function step(dt){
    let used=0;
    for(const e of events){
      if(e.age>(e.entry?1.59:1.01))continue;
      e.age+=dt;
      origin.setXYZW(used,e.x,e.z,e.age,e.angle);
      impact.setXY(used,e.force,e.entry?1:0);
      used++;
    }
    geometry.instanceCount=used;rings.visible=used>0;
    if(used)origin.needsUpdate=impact.needsUpdate=true;
  }
  return {emit,step};
}

export function poolWakes(scene,mobile){
  const {map,simulate,touch}=field(mobile),drops=spray(scene,mobile,touch);
  const waves=crests(scene,mobile),strokes=new Map();
  let last=-1,carry=0;
  function step(t,low,swimmers){
    const dt=last<0?1/60:cap(t-last,0,.07);
    last=t;
    const tick=1/(mobile||low?25:32);
    carry+=dt;
    drops.step(dt);
    for(const s of swimmers){
      const {id,x,z,yaw,phase,speed}=s,beat=Math.floor(phase/Math.PI);
      const power=cap(speed*.61,0,1.06);
      let old=strokes.get(id);
      if(!old){old={beat};strokes.set(id,old)}
      if(s.impact&&!old.impact){
        waves.emit(x,z,0,1.16,true);
        drops.splash(x,z,0,1.16,true,low||mobile);
        touch(x,z,.82,-.59,1);
        for(let j=0;j<14;j++){
          const a=tau*j/14;
          touch(x+.56*Math.sin(a),z+.56*Math.cos(a),.255,.37,1);
        }
      }else if(beat!==old.beat&&power>.1){
        const side=beat%2?-1:1,angle=yaw+side*1.85;
        const px=x+.54*side*Math.cos(yaw)+.25*Math.sin(yaw);
        const pz=z-.54*side*Math.sin(yaw)+.25*Math.cos(yaw);
        waves.emit(px,pz,angle,.43+.67*power,false);
        drops.splash(px,pz,angle,.43+.67*power,false,low||mobile);
        touch(px,pz,.34,-.36-.21*power,.92);
      }
      old.beat=beat;old.time=t;old.impact=s.impact;
    }
    for(const [id,old] of strokes)if(old.time!==t)strokes.delete(id);
    waves.step(dt);
    while(carry>=tick){
      carry-=tick;
      for(const {x,z,yaw,phase,speed} of swimmers){
        const dx=Math.sin(yaw),dz=Math.cos(yaw),power=cap(speed*.61,0,1);
        const sway=Math.sin(phase*2);
        touch(x,z,.89,.016*sway,.08,.86);
        touch(x+dx*.42,z+dz*.42,.39,.052*power,.17*power);
        for(const side of [-1,1]){
          const stroke=side*Math.sin(phase);
          const out=side*(.34+.13*Math.cos(2*phase)),trail=.18+.29*stroke;
          touch(x+out*dz-trail*dx,z-out*dx-trail*dz,.285,
            (.019+.088*power)*stroke,.07+power*(.54+.3*stroke));
        }
        if(power>.05)touch(x-dx*.6,z-dz*.6,.39,-.036*power,power*(.37+.15*sway));
      }
      simulate(tick);
    }
  }
  return {map,step};
}
