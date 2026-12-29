// Stage dressing in metres. Moving parts use the same performance clock as
// the followspots, so a paused room is a useful still life for inspection.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const {PI,sin,cos}=Math,TAU=2*PI;
const gold=0xebb768,pale=0xffe5ac,bronze=0x9b5531,ink=0x18162a;
const brass=new T.MeshPhongMaterial({color:gold,specular:0xffecb9,shininess:38});
function rng(n){return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)}

export function mechanism(scene,kit,halo){
  const y=4.88,z=-13.31;
  const disks=[];
  for(const [r,teeth,speed,front] of [[2.37,120,.045,.014],[1.438,84,-.062,.059],[.52,32,.16,.065]]){
    const parts=[new T.TorusGeometry(r,.018,6,144)];
    for(let k=0;k<teeth;k++){
      const a=k*TAU/teeth;
      parts.push(new T.BoxGeometry(.037,k%7?.072:.139,.043).translate(0,r,0).rotateZ(a));
    }
    const ring=new T.Mesh(mergeGeometries(parts),brass);
    ring.position.set(0,y,z+front);scene.add(ring);disks.push({ring,speed});
    parts.forEach(g=>g.dispose());
  }
  const dark=new T.Mesh(new T.CylinderGeometry(2.31,2.31,.25,128),new T.MeshPhongMaterial({color:bronze}));
  dark.position.set(0,y,z-.147);dark.rotation.x=PI/2;scene.add(dark);
  const stud=new T.SphereGeometry(1,10,7);
  for(let i=0;i<48;i++){
    const a=i*TAU/48;
    kit.add(stud,i%4===0?pale:bronze,sin(a)*2.275,y+cos(a)*2.275,z+.08,.031,.031,.022);
    if(!(i%4))halo(sin(a)*3.02,y+cos(a)*3.02,z+.04,.63,0xffc861,.58);
  }
  for(const radius of [1.48,2.207,2.29,2.56]){
    kit.add(new T.TorusGeometry(radius,radius===2.29?.051:.018,9,142),gold,0,y,z+.049,1,1,1);
  }
  const moon=new T.Mesh(new T.SphereGeometry(.128,32,16),new T.MeshPhongMaterial({
    color:0xffdfad,specular:0xffecda,shininess:20,emissive:0x754933
  }));
  scene.add(moon);
  const haloRing=new T.Mesh(new T.TorusGeometry(.19,.009,8,40),brass);
  scene.add(haloRing);
  for(let i=0;i<24;i++){
    const a=i*TAU/24;
    kit.add(stud,gold,sin(a)*1.127,y+cos(a)*1.127,z+.045,.021,.021,.016);
  }
  return t=>{
    for(const {ring,speed} of disks)ring.rotation.z=t*speed;
    moon.position.set(1.12*cos(t*.119+.61),y+1.12*sin(t*.119+.61),z+.102);
    haloRing.position.copy(moon.position);haloRing.rotation.y=.61*sin(t*.3);
  };
}

// Acoustic wings. Echo the rhythm of brass pipes in two recessed side bays.
export function wings(kit,halo){
  const geo=new T.CylinderGeometry(1,1,1,18);
  for(const sign of [-1,1]){
    kit.box(0x381127,5.65*sign,4.7,-11.81,.08,8.25,4.13,0,.19*sign);
    for(let k=0;k<13;k++){
      const offset=.298*k;
      kit.box(0x993e35,sign*(5.27+offset*.191),4.7,-13.62+offset,.056,8.13,.099);
    }
    const angle=-sign*1.10;
    for(let i=0;i<16;i++){
      const q=i/15,h=4.46+3.08*(.5+.5*cos(q*TAU))+.58*q;
      const x=sign*(5.12+.72*q),z=-13.73+3.79*q;
      kit.add(geo,i%2?0x91451f:0xba7038,x,.69+h/2,z,.112,h,.112);
      for(const top of [.69+h*.26,.69+h-.117,.69+h])
        kit.add(geo,0xf0ba72,x,top,z,.126,.06,.126);
      kit.lamp(i%2?0xc07c4a:0xf1bc74,x-.106*sign,.69+h*.56,z+.035,.026,h*.84,.012,0,angle);
      if(i%4===0)halo(x-.3*sign,.94,z,1.73,0xff7427,.57);
    }
    const matX=5.882*sign;
    for(const y of [1.3,1.39,1.74,1.8,7.9,8.04])
      kit.box(0xc57843,matX-sign*.52,y,-11.83,.075,.044,3.89,0,sign*.182);
  }
}

// The gold threads and velvet nap move with the folds. Geometry is anchored
// at the pelmet and the tieback, so the brass fittings do not swim.
export function velvet(panels){
  const time={value:0},dye={value:new T.Vector2()};
  for(const [i,cloth] of panels.entries()){
    cloth.geometry.computeVertexNormals();
    const mat=new T.ShaderMaterial({
      side:T.DoubleSide,vertexColors:true,uniforms:{time,dye,side:{value:i<2?-1:1},tail:{value:i%2===0?1:0}},
      vertexShader:`
      uniform float time,side,tail;
      varying vec3 plush,norm,pos;
      varying vec2 st;
      void main(){
        st=uv;
        vec3 fold=position;
        float s=uv.x, hang=1.-uv.y;
        float slack=hang*abs(hang-.68)*tail;
        fold.z+=slack*.32*sin(1.52*time+6.*s+7.*hang+side);
        fold.x+=side*slack*s*.52*sin(.88*time+3.*s+6.*hang);
        fold.y+=slack*.061*sin(1.31*time+17.*s);
        pos=fold;plush=color;norm=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(fold,1.);
      }`,
      fragmentShader:`
      uniform float time,tail;
      uniform vec2 dye;
      varying vec3 plush,norm,pos;
      varying vec2 st;
      void main(){
        vec3 V=normalize(cameraPosition-pos);
        float sheen=pow(1.-abs(dot(normalize(norm),V)),2.);
        float f=plush.r;
        float edge=pow(smoothstep(.08,.78,f),2.);
        float scatter=.54+.30*sin(pos.y*.66+pos.x+time*.32);
        vec3 velvet=vec3(.012,.001,.006)+plush*vec3(.60,.33,.54)*(scatter+.30);
        velvet+=vec3(.141,.018,.033)*sheen*f;
        velvet+=vec3(.33,.037,.049)*edge;
        velvet*=vec3(1.-.33*dye.x,1.,1.+dye.x+.43*dye.y);
        // Two inset gold cord lines with an embroidered repeating border.
        float u=st.x, v=st.y;
        float width=max(.0001,fwidth(u)),h=max(.0001,fwidth(v));
        float warp=1.-smoothstep(.00016,.0016,width);
        float thread=.97+.03*warp*sin(u*1750.);
        vec2 med=vec2((u-.936)*4.,fract(v*26.)-.5);
        float lace=abs(abs(med.x)+.36*abs(med.y)-.108);
        float line=min(abs(u-.895),abs(u-.979));
        float rim=1.-smoothstep(.004,.004+width,line);
        float motif=1.-smoothstep(.012,.012+width*4.,lace);
        float hem=1.-smoothstep(.0015,.0015+h,min(abs(v-.063),abs(v-.079)));
        float gilt=max(max(rim,motif),hem)*tail;
        vec3 trim=vec3(1.,.54,.14)*(.22+f*.90+sheen*.28);
        gl_FragColor=vec4(mix(velvet*thread,trim,gilt*.86),1.);
        #include <colorspace_fragment>
      }`
    });
    cloth.material.dispose();cloth.material=mat;
  }
  return (t,cue)=>{time.value=t;dye.value.set(cue.blue,cue.rose)};
}

// Rounded rice-paper lanterns, each with a bound rim, luminous core and
// hanging tassel. The warm silhouettes are confined to the scenic drop.
export function lanterns(scene){
  const profiles=[[.79,-.55],[.90,-.49],[1.,-.3],[1.,.25],[.89,.47],[.75,.54],[.72,.56]];
  const g=new T.LatheGeometry(profiles.map(([r,h])=>new T.Vector2(r,h*2.76)),22);
  const paper=new T.ShaderMaterial({
    vertexShader:`varying vec2 st; varying float light;
      void main(){
        st=uv;light=instanceMatrix[0][0];
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 st; varying float light;
      void main(){
        float f=exp(-12.*pow(abs(st.y-.36),2.));
        vec3 color=mix(vec3(.52,.028,.015),vec3(1.,.84,.26),f);
        color.g+=light*.41;
        color*=.75+.25*pow(abs(sin(st.x*31.416)),.11);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  const hoops=mergeGeometries([
    new T.TorusGeometry(.8,.076,5,16).rotateX(PI/2).translate(0,-1.47,0),
    new T.TorusGeometry(.747,.054,5,16).rotateX(PI/2).translate(0,1.49,0),
    new T.CylinderGeometry(.028,.042,1.3,5).translate(0,-2.08,0),
    new T.ConeGeometry(.119,.44,5).translate(0,-2.74,0)
  ]);
  const n=26,make=(g,m)=>{
    const mesh=new T.InstancedMesh(g,m,n);mesh.frustumCulled=false;
    scene.add(mesh);return mesh;
  };
  const paperShell=make(g,paper),rims=make(hoops,new T.MeshBasicMaterial({color:0xffc27d}));
  const glow=make(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;void main(){
      gl_FragColor=vec4(1.,.45,.17,.67*pow(max(0.,1.-length(st-.5)*2.),3.));
    }`
  }));
  const temp=new T.Object3D(),rand=rng(673);
  const paperLights=Array.from({length:n},(_,i)=>({
    side:i%2?1:-1,x:2.58+rand()*2.49,h:rand(),z:-13+rand()*.71,r:.034+rand()**2*.092,rate:.015+rand()*.026
  }));
  return (t,cue)=>{
    paperLights.forEach(({side,x,h,z,r,rate},i)=>{
      const u=(t*rate+h)%1,s=r*Math.min(1,.001+u*9,.001+(1-u)*6);
      temp.position.set(side*(x+.27*sin(4*h+t*.48)+u*.19),1.72+u*6.99,z);
      temp.rotation.set(.04,.1*sin(i+t*.83),.12*sin(2*i+t));
      temp.scale.setScalar(s);
      temp.updateMatrix();
      paperShell.setMatrixAt(i,temp.matrix);rims.setMatrixAt(i,temp.matrix);
      temp.position.z+=s*1.04;temp.scale.setScalar(s*(5.7+cue.power));temp.updateMatrix();glow.setMatrixAt(i,temp.matrix);
    });
    for(const batch of [paperShell,rims,glow])batch.instanceMatrix.needsUpdate=true;
  };
}

// Cupped petals cut on a bias. Together they form the flowers in the two
// porcelain vases and the falling petals that land on the stage.
export function blossom(){
  const shape=new T.SphereGeometry(1,8,5);
  const p=shape.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    p.setXYZ(i,x*(1+.27*y),y-.26*Math.pow(Math.max(0,y-.7)/.3,2)*Math.exp(-24*x*x),.38*z+.47*x*x+.3*y);
  }
  shape.computeVertexNormals();
  return shape;
}
export function petals(scene){
  const count=147,obj=new T.Object3D(),rand=rng(42120);
  const cloud=new T.InstancedMesh(blossom(),new T.MeshPhongMaterial({
    color:0xffafbd,specular:0xffdfd8,shininess:16,emissive:0x661126
  }),count);
  cloud.frustumCulled=false;scene.add(cloud);
  const set=Array.from({length:count},(_,i)=>({x:(i%2?1:-1)*(3.63+(rand()-.5)*1.3),
    start:rand(),rad:.022+rand()*.026,speed:.067+rand()*.08,z:-11.29+rand()*.15,offset:rand()-.5}));
  return t=>{
    set.forEach(({x,start,rad,speed,z,offset},i)=>{
      const u=(start+t*speed)%1,r=Math.min(.999,u*7)*rad*Math.min(1,(1-u)*6);
      const f=Math.min(1,u*1.3),a=start*78+4.76*f;
      obj.position.set(x+sin(a)*f*.84+offset*2.2*f,.702+(1-f)*(2.78+start*1.47+.27*sin(13*f+i)),
        z+f*(1.04+.62*offset+.44*cos(a)));
      const lip=-11.48+2.47*Math.sqrt(Math.max(0,1-(obj.position.x/5.94)**2));
      obj.position.z=Math.min(obj.position.z,lip-.055);
      obj.rotation.set(PI*.5+(1-f)*f*47,(1-f)*sin(i+t*1.26),i+6*f);
      obj.scale.set(r*.76,r,r*.45);obj.updateMatrix();cloud.setMatrixAt(i,obj.matrix);
    });
    cloud.instanceMatrix.needsUpdate=true;
  };
}
