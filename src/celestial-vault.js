// Two recessed sky wells, a suspended brass orrery and six glass chandeliers.
import * as T from 'three';

const {sin,cos,PI,sqrt}=Math,TAU=2*PI,Q=PI*.5;
const gild=0xca8d47,brass=0x936136,gilt=0xffdf99,ink=0x162139,oak=0x451b2c;
const axis=[-1,1],R=4.34,level=9.79,rise=1.67;
const height=r=>level+rise*Math.max(0,1-(r/R)**2);
const circle=(n,fn)=>{for(let i=0;i<n;i++)fn(TAU*i/n,i)};

// Pigment and gold leaf share a single map. The optical centres of the two
// ceiling bays are different orientations of the same circular design.
function fresco(){
  const paper=document.createElement('canvas');
  paper.width=paper.height=1536;
  const c=paper.getContext('2d');
  c.translate(768,768);
  let seed=71539;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function glow(x,y,r,col){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  function star(x,y,r,col,ratio=.17){
    c.beginPath();
    circle(8,(a,i)=>{const f=r*(i%2?ratio:1);c.lineTo(x+cos(a)*f,y+sin(a)*f)});
    c.fillStyle=col;c.fill();
  }
  function ring(r,col,width){
    c.beginPath();c.arc(0,0,r,0,TAU);c.lineWidth=width;c.strokeStyle=col;c.stroke();
  }
  const midnight=c.createRadialGradient(0,0,0,0,0,700);
  ['#091326','#12385d','#211e49','#101733','#081126'].forEach((v,i)=>midnight.addColorStop(i/4,v));
  c.fillStyle=midnight;c.fillRect(-768,-768,1536,1536);
  c.save();c.globalCompositeOperation='lighter';
  // Two interlaced, stippled bands of coloured dust.
  for(let i=0;i<870;i++){
    const u=random()*6.7,a=u+(i%2)*PI,r=u*78+46+96*(random()-.5);
    const hue=i%4===1?'#ff489107':i%4===2?'#4495fc0c':'#03c4ed08';
    glow(cos(a)*r,sin(a)*r,14+random()**2*154,hue);
  }
  for(let i=0;i<11500;i++){
    const u=random()*6.7,a=u+(i%2)*PI,r=u*78+44+164*(random()+random()-1);
    const f=1+3*random()**6;
    c.fillStyle=i%4?'#bceffe50':'#ffdaa968';c.fillRect(cos(a)*r,sin(a)*r,f,f);
  }
  for(let i=0;i<2650;i++){
    const a=random()*TAU,r=sqrt(random())*665;
    const x=cos(a)*r,y=sin(a)*r,size=1.2+random()**10*5;
    star(x,y,size,i%3?'#cceaff':'#ffe4be',.36);
    if(size>5)glow(x,y,16,'#e4d0ff78');
  }
  c.restore();
  // Engraved compass roses and lobed arches in the springing of the vault.
  for(const r of [88,173,399,560,566,642,663])ring(r,'#efc384a1',r===642?4:1.6);
  circle(24,(a,i)=>{
    c.rotate(TAU/24);
    c.strokeStyle='#fec474bc';c.lineWidth=2.5;
    c.beginPath();c.moveTo(-85,648);c.quadraticCurveTo(-56,556,0,525);
    c.quadraticCurveTo(56,556,85,648);c.stroke();
    c.beginPath();c.moveTo(-40,636);c.quadraticCurveTo(0,510,40,636);c.stroke();
    star(0,598,19,'#ffda84',.23);
    for(let j=-2;j<=2;j++)star(j*30,652-j*j*.89,5,'#ffc172',.43);
    if(i%2===0){
      c.lineWidth=1.3;c.strokeStyle='#ffcb747c';
      c.beginPath();c.arc(0,254,219,0,TAU);c.stroke();
      c.beginPath();c.moveTo(0,72);c.lineTo(0,531);c.stroke();
      star(0,403,25,'#ffdf99');star(0,468,8,'#fff5d4');
    }
  });
  // Gold tendrils and rosettes fill the four corners outside the sky well.
  for(let corner=0;corner<4;corner++){
    c.rotate(Q);
    c.save();c.translate(626,626);
    glow(0,0,202,'#ed94534e');
    for(const r of [31,49,57,89,95])ring(r,'#e69954',2);
    circle(12,()=>{
      c.rotate(TAU/12);star(0,71,15,'#ecc07a',.41);
      star(0,43,5,'#ffe6a2');
    });
    star(0,0,30,'#ffe6c2');
    for(let j=0;j<2;j++){
      c.save();if(j)c.transform(0,1,1,0,0,0);
      c.lineWidth=3;c.strokeStyle='#ce884c';
      c.strokeRect(-600,113,710,9);
      c.beginPath();c.moveTo(-602,96);c.bezierCurveTo(-221,50,-77,-102,-103,50);
      c.bezierCurveTo(-115,119,-195,76,-158,36);c.stroke();
      c.rotate(.244);
      for(let k=0;k<5;k++){
        c.translate(-41,0);
        c.beginPath();c.moveTo(-207,72);c.quadraticCurveTo(-190,40,-234,3);
        c.quadraticCurveTo(-202,14,-207,72);c.fillStyle='#dcb76e';c.fill();
      }
      c.restore();
    }
    c.restore();
  }
  const tex=new T.CanvasTexture(paper);
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
}

function wells(scene,kit,halo,uniforms){
  const {lamp,box,add,post,gem}=kit;
  const ring=new T.TorusGeometry(1,.012,6,96);
  const cap=new T.PlaneGeometry(9.6,9.6,64,64),p=cap.attributes.position;
  for(let i=0;i<p.count;i++)p.setZ(i,-height(Math.hypot(p.getX(i),p.getY(i))));
  const surface=new T.ShaderMaterial({
    uniforms:{...uniforms,sky:{value:fresco()}},
    vertexShader:`varying vec2 coords;
      void main(){
        coords=uv-.5;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 coords;
      uniform sampler2D sky;
      uniform vec3 cue;
      uniform float time;
      void main(){
        float r=length(coords),edge=smoothstep(.405,.452,r);
        vec3 pigment=texture2D(sky,coords+.5).rgb;
        vec3 col=pigment;
        float arc=sin(coords.x*10.+coords.y*4.+time*.134)+cos(coords.y*13.-time*.16);
        col*=vec3(.93,.92,1.)+vec3(.16,.19,.24)*arc;
        col+=vec3(.071,.025,.126)*pow(max(0.,arc*.5),3.);
        float shimmer=sin(coords.x*14.+time*.37+sin(coords.y*11.-time*.23));
        col+=vec3(.006,.062,.105)*pow(max(0.,shimmer),2.)*(1.-smoothstep(.08,.42,r));
        col*=vec3(1.+cue.y*.48,1.+cue.x*.28,1.+cue.x*.48);
        col+=vec3(.64,.237,.07)*edge*edge*(.43+cue.z*.42);
        vec3 border=(pigment+vec3(.019,.003,.008))*(.57+.32*smoothstep(.46,.52,r));
        col=mix(col,border,smoothstep(.444,.46,r));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  });
  const orbits=[],dots=[];
  for(const side of axis){
    const z=side*4.8;
    const dome=new T.Mesh(cap,surface);dome.position.z=z;
    dome.rotation.set(Q,0,side===1?PI:0);scene.add(dome);
    for(const [r,y,c,lit] of [[4.46,9.73,oak,true],[4.39,9.68,gilt,false],[4.26,9.775,brass,true],[4.16,9.78,gilt,false],[4.02,9.91,gild,true],[3.9,9.99,gilt,false]]){
      add(ring,c,0,y,z,r,r,lit?9:1.65,Q,0,0,lit);
    }
    // Radial ribs and tiny bosses in the arched rim.
    circle(48,(a,i)=>{
      const x=sin(a),d=cos(a);
      gem(i%2?gild:gilt,4.31*x,9.67,z+4.31*d,.045,.082);
      if(i%2)return;
      box(gild,4.25*x,9.78,z+4.25*d,.084,.074,.46,0,a,0);
      for(let j=0;j<7;j++){
        const r=3.725-.45*j;
        const angle=new T.Euler(Math.atan(2*r*rise/(R*R)),a,0,'YXZ');
        const e=new T.Euler().setFromQuaternion(new T.Quaternion().setFromEuler(angle));
        const length=Math.hypot(.455,height(r-.225)-height(r+.225));
        box(brass,x*r,height(r)-.048,z+d*r,.028,.041,length,e.x,e.y,e.z);
      }
    });
    // Poles and gilded chains support the armillary, leaving the spring line open.
    post(brass,0,10.95,z,.035,1.05);
    add(ring,gild,0,height(.8)-.044,z,.8,.8,4,Q);
    add(ring,gilt,0,height(.8)-.086,z,.805,.805,1,Q,0,0,false);
    for(const r of [.39,.52,.85,1.23,1.33])add(ring,gilt,0,10.43,z,r,r,1.2,Q,0,0,false);
    circle(12,(a,i)=>{
      const x=sin(a),d=cos(a);
      if(!(i%3))post(brass,x*1.23,10.88,z+d*1.23,.016,.91);
      gem(gild,x*1.3,10.46,z+d*1.3,.048,.084);
      lamp(gilt,x*.27,10.43,z+d*.27,.034,.041,.54,0,a);
    });
    for(const [r,tilt,col] of [[.76,-.39,0xffcd81],[1.12,.25,0xffdfac]]){
      const orbit=new T.Group();orbit.position.set(0,10.42,z);
      scene.add(orbit);orbits.push(orbit);
      const wire=new T.Mesh(ring,new T.MeshBasicMaterial({color:col}));
      wire.rotation.x=Q+tilt;wire.scale.set(r,r,1.1);orbit.add(wire);
      const bead=new T.Mesh(new T.SphereGeometry(.103,16,12),new T.MeshPhongMaterial({color:col,emissive:0x4c1a04,specular:0xffffd9}));
      bead.position.set(0,-sin(tilt)*r,cos(tilt)*r);orbit.add(bead);
    }
    halo(0,10.41,z,3,0xffbe62,.94);
    add(new T.SphereGeometry(1,24,12),0xffefbc,0,10.37,z,.27,.26,.27,0,0,0,false);
    circle(97,(a,i)=>{
      const r=1.35+2.34*((i*31)%97)/97;
      dots.push([sin(a)*r,height(r)-.085,z+cos(a)*r,.066+.089*(i%9)/8]);
    });
  }
  // Fine overlaid cornices, ceiling coffers and struts over the balconies.
  box(ink,0,9.93,-11.86,14.3,.26,4.56);
  box(ink,0,9.94,9.85,14.3,.29,.52);
  for(const side of axis){
    box(ink,side*5.91,9.94,0,2.26,.30,19.2);
    for(const x of [4.78,4.88,5.63,6.32]){
      box(oak,side*x,9.69,0,.168,.18,19.2);
      lamp(gilt,side*x,9.59,0,.034,.022,19.2);
    }
    for(let i=-3;i<=3;i++){
      const z=3*i;
      box(ink,side*5.53,9.22,z,2.25,.224,.32,0,0,-side*.55);
      lamp(gild,side*5.49,9.114,z,2.26,.05,.274,0,0,-side*.55);
      box(brass,side*5.58,9.7,z,1.76,.14,.154);
      post(gild,side*6.45,8.65,z,.17,.39);
      post(ink,side*6.45,8.73,z,.21,.12);
      gem(gilt,side*5.21,9.57,z,.15,.077);
    }
  }
  for(const z of [-9.56,0,9.56]){
    box(ink,0,9.67,z,9.6,.26,.36);
    for(const s of axis)lamp(gild,0,9.535,z+s*.125,9.64,.032,.033);
  }
  return {dots,orbits};
}


// A six-sided cut with a long pavilion yields distinct light and dark planes
// even from directly underneath. A single instance buffer covers every drop.
function prism(){
  const vertices=[];
  const vertex=(a,r,h)=>[r*cos(a),h,r*sin(a)];
  circle(6,a=>{
    const b=a+TAU/6,mid=(a+b)*.5;
    const top=[0,1,0],tip=[0,-1,0],p=vertex(a,1,.24),q=vertex(b,1,.24);
    const s=vertex(mid,.84,-.35),t=vertex(a-PI/6,.84,-.35);
    vertices.push(...p,...q,...top,...q,...p,...s,...s,...p,...t,...s,...t,...tip);
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals();return g;
}

function chandeliers(scene,kit,halo,dots,uniforms){
  const {add,post,gem}=kit;
  const loop=new T.TorusGeometry(1,.03,6,36),pearl=new T.SphereGeometry(1,9,6);
  const cuts=[],support=new T.CylinderGeometry(1,1,1,6),up=new T.Vector3(0,1,0);
  const link=(a,b,r)=>{
    const diff=b.clone().sub(a),len=diff.length(),p=a.clone().lerp(b,.5);
    const rot=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(up,diff.normalize()));
    add(support,gild,p.x,p.y,p.z,r,len,r,rot.x,rot.y,rot.z);
  };
  for(const side of axis)for(const z of [-6,0,6]){
    const x=side*3.88,y=6.69;
    const scale=.84;
    post(brass,x,9.045,z,.027,2.22);
    post(gild,x,9.68,z,.146,.19);
    post(gild,x,7.26,z,.053,1.97);
    // Spun brass collar, basket rims and gold trim.
    for(const [r,h,c] of [[.18,1.45,gild],[.114,1.38,gilt],[.16,.98,gild],[.44,.69,gild],[.44,.63,gilt],[.74,.08,gilt],[.79,0,brass],[.78,-.046,gilt],[.54,-.256,gild],[.28,-.455,gilt]]){
      add(loop,c,x,y+h,z,r,r,c===gilt?.34:.8,Q,0,0,c!==gilt);
    }
    for(const [r,h,k] of [[.14,1.48,.11],[.095,1.30,.08],[.17,.69,.16],[.207,.21,.19],[.134,-.45,.067]]){
      add(pearl,gild,x,y+h,z,r,k,r);
    }
    cuts.push([x,y-.635,z,.113,.238,.1],[x,y+.48,z,.213,.28,0],[x,y+1.01,z,.087,.19,.1]);
    for(const [n,rad,base] of [[12,scale,.04],[8,.436,.702]]){
      circle(n,(a,i)=>{
        const path=(r,h,b=a)=>new T.Vector3(x+r*sin(b),y+h,z+r*cos(b));
        const point=path(rad,base),wick=path(rad,base+.188);
        link(path(.09,base+.06),path(rad*.64,base-.116),.016);
        link(path(rad*.64,base-.116),point,.017);
        post(brass,point.x,point.y+.054,point.z,.03,.123);
        post(gild,point.x,point.y+.108,point.z,.071,.032);
        add(pearl,0xfffbe2,wick.x,wick.y+.053,wick.z,.047,.137,.047,0,0,0,false);
        halo(wick.x,wick.y+.029,wick.z,.75,0xff9949,.92);
        if(i%3===0)dots.push([wick.x,wick.y+.06,wick.z,.38]);
        const top=.14,span=rad-top;
        const c1=path(top,1.44);
        let prev=c1;
        for(let j=1;j<=9;j++){
          const k=j/9,h=1.44-(1.44-base)*(k*(2-k));
          const p=path(top+span*k,h);
          link(prev,p,.0052);prev=p;
          if(j<9)cuts.push([p.x,p.y,p.z,.033,.057,a+j]);
        }
        // Pendant chains sag between each pair of lamps.
        for(let j=0;j<5;j++){
          const k=j/5,b=a+k*TAU/n;
          const s=path(rad*.96,base-.079-.129*sin(PI*k),b);
          cuts.push([s.x,s.y,s.z,.029,.046,b]);
          if(j%2===0){
            cuts.push([s.x,s.y-.145,s.z,.053,j===0?.166:.107,b*.85]);
            if(j===0)dots.push([s.x,s.y-.21,s.z,.235]);
          }
        }
        gem(gilt,point.x,point.y,point.z,.043,.062);
      });
    }
    // The lower basket is made of staggered drops gathering at a finial.
    circle(20,a=>{
      for(let j=0;j<6;j++){
        const k=j/6,r=.62*Math.sqrt(1-k*k),h=-.08-k*.38,b=a+.075*j;
        cuts.push([x+sin(b)*r,y+h,z+cos(b)*r,.046,.054,b]);
      }
    });
    halo(x,y+.12,z,3.62,0xfca657,.34);
    halo(x,y-.51,z,1.11,0xffda8b,.25);
  }
  // Approximate architectural reflections in the glints. Angular bands are
  // anchored to the room, so different facets catch the light as you walk.
  const glass=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:`varying vec3 pos,n;
      void main(){
        vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
        mat3 basis=mat3(instanceMatrix);
        vec3 nn=normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
        n=normalize(basis*nn);pos=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`varying vec3 pos,n;
      uniform vec3 cue;
      uniform float time;
      void main(){
        vec3 v=normalize(pos-cameraPosition),r=reflect(v,n);
        float a=atan(r.x,r.z);
        float crest=.5+.5*cos(8.*a+3.5*r.y+.37*sin(time*.43));
        float band=smoothstep(.79,.93,crest);
        vec3 hue=mix(vec3(.25,.13,.079),vec3(.99,.76,.44),abs(r.y));
        hue=mix(hue,vec3(.46,.82,1.),.36*cue.x+.27*max(0.,r.y));
        hue+=cue.y*vec3(.22,.05,.15);
        hue*=.57+.45*crest+.13*cue.z;
        hue+=band*vec3(.63,.61,.49)+.4*pow(max(0.,1.-abs(dot(v,n))),3.);
        gl_FragColor=vec4(hue,1.);
        #include <colorspace_fragment>
      }`
  });
  const drops=new T.InstancedMesh(prism(),glass,cuts.length),make=new T.Object3D();
  cuts.forEach(([x,y,z,r,h,a],i)=>{
    make.position.set(x,y,z);make.scale.set(r,h,r);make.rotation.y=a;make.updateMatrix();
    drops.setMatrixAt(i,make.matrix);
  });
  scene.add(drops);
}

// Project a few diffraction stars onto the brightest cuts. Radius follows
// pixel density, including the floor reflector and the portrait camera.
function flares(scene,dots,uniforms){
  const geom=new T.BufferGeometry(),positions=[],params=[];
  dots.forEach(([x,y,z,s],i)=>{positions.push(x,y,z);params.push(s,i*3.528)});
  geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geom.setAttribute('params',new T.Float32BufferAttribute(params,2));
  const pixels={value:900};
  const glints=new T.ShaderMaterial({
    uniforms:{...uniforms,pixels},depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`attribute vec2 params;
      uniform float time,pixels;
      uniform vec3 cue;
      varying vec3 light;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        float phase=params.y;
        float twinkle=pow(max(0.,sin(time*(.67+.24*sin(phase))+phase)),6.);
        vec3 warm=mix(vec3(1.,.69,.31), vec3(.39,.76,1.),cue.x*.81);
        warm=mix(warm,vec3(1.,.52,.56),cue.y*.66);
        light=warm*(.18+twinkle*(.8+.6*cue.z));
        gl_PointSize=clamp(params.x*(.9+twinkle)*pixels*projectionMatrix[1][1]/max(1.,-2.*p.z),1.,100.);
        p.z+=.097;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec3 light;
      void main(){
        vec2 d=abs(gl_PointCoord*2.-1.);
        float fade=max(0.,1.-length(d));
        float alpha=fade*fade*(.36+1.04*exp(-33.*min(d.x,d.y)));
        gl_FragColor=vec4(light,alpha);
        #include <colorspace_fragment>
      }`
  });
  const points=new T.Points(geom,glints),size=new T.Vector2();
  points.onBeforeRender=r=>{pixels.value=r.getRenderTarget()?.height||r.getDrawingBufferSize(size).y};
  scene.add(points);
}

export function vault(scene,kit,halo){
  const uniforms={cue:{value:new T.Vector3(0,0,.72)},time:{value:0}};
  const {dots,orbits}=wells(scene,kit,halo,uniforms);
  chandeliers(scene,kit,halo,dots,uniforms);
  flares(scene,dots,uniforms);
  return (t,cue)=>{
    uniforms.time.value=t;
    if(cue)uniforms.cue.value.set(cue.blue,cue.rose,cue.power);
    orbits.forEach((o,i)=>{o.rotation.y=i*2.64+(i%2?.09:-.17)*t});
  };
}
