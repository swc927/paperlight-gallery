import * as T from 'three';
import {planWall} from './print-plan.js';

// All dimensions in metres. The opening stays clear of the original art
// planes. Build the moulding from a mitred cross section for crisp ridges.
const brass=0xc17c37,burnished=0x754026,gilt=0xf2b45e,ivory=0xffedc6;
const ebony=0x251729,walnut=0x542332,patina=0x32515a;
function carving(){
  const pos=[],tint=[],metal=[],groove=[],idx=[];
  function patch(a,b,c,d,color,reflectivity=.8,engrave=0){
    const start=pos.length/3,rgb=new T.Color(color);
    for(const p of d===c?[a,b,c]:[a,b,c,d]){
      pos.push(...p);tint.push(rgb.r,rgb.g,rgb.b);metal.push(reflectivity);groove.push(engrave);
    }
    idx.push(start,start+1,start+2);
    if(d!==c)idx.push(start,start+2,start+3);
  }
  function rim(x,y,w,h,z,profile,scale=1){
    const corner=(i,r,d)=>[x+(i===0||i===3?-1:1)*(w+r*scale),y+(i<2?-1:1)*(h+r*scale),z+d*scale];
    for(let j=1;j<profile.length;j++){
      const [a,b]=profile[j-1],[r,d,color,refl,cut]=profile[j];
      for(let i=0;i<4;i++){
        const next=(i+1)%4;
        patch(corner(i,a,b),corner(i,r,d),corner(next,r,d),corner(next,a,b),color,refl,cut);
      }
    }
  }
  // A cut lozenge. The facets catch different chandelier reflections.
  function leaf(x,y,z,angle,w,h,rise){
    const s=Math.sin(angle),c=Math.cos(angle);
    const a=[x-w*c,y-w*s,z],b=[x+w*c,y+w*s,z];
    const u=[x-h*s,y+h*c,z],v=[x+h*s,y-h*c,z],p=[x,y,z+rise];
    patch(a,v,p,p,gilt);
    patch(v,b,p,p,brass);
    patch(b,u,p,p,ivory);
    patch(u,a,p,p,burnished);
  }
  function finish(){
    const g=new T.BufferGeometry();
    for(const [k,a,n] of [['position',pos,3],['tint',tint,3],['metal',metal,1],['groove',groove,1]])
      g.setAttribute(k,new T.Float32BufferAttribute(a,n));
    g.setIndex(idx);g.computeVertexNormals();
    return g;
  }
  return {rim,leaf,finish};
}

// Section entries are outward travel, relief, material and specular weight.
const rail=[
  [0,-.024],[0,.002,ebony,.08],[.005,.007,ivory,.25],[.009,.005,gilt],
  [.029,.005,ivory,.02],[.032,.012,brass],[.036,.017,gilt],[.04,.016,ivory],
  [.045,.009,brass],[.05,.006,ebony,.09],[.055,.009,walnut,.21],
  [.069,.028,burnished],[.078,.035,gilt],[.085,.04,brass],
  [.089,.039,ivory],[.093,.031,burnished],[.125,.04,patina,.35,1],
  [.131,.047,gilt],[.137,.05,ivory],[.141,.048,brass],[.148,.035,burnished],
  [.154,.033,ebony,.16],[.173,.018,walnut,.25],[.179,.019,gilt],
  [.183,.015,brass],[.185,-.181,walnut,.16]
];
const band=[[0,-.017],[0,.001,ebony,.16],[.003,.008,gilt],[.008,.009,ivory],
  [.012,.004,brass],[.02,.007,ebony,.15],[.024,.012,gilt],[.028,.01,brass],[.031,-.019,burnished]];

const vertex=`
  varying vec3 world,n;
  #ifdef PANE
    varying vec2 st;
  #else
    attribute vec3 tint;
    attribute float metal,groove;
    varying vec3 base;
    varying float spec,pattern;
  #endif
  void main(){
    mat4 frame=modelMatrix*instanceMatrix;
    world=(frame*vec4(position,1.)).xyz;
    n=normalize(mat3(frame)*normal);
    #ifdef PANE
      st=uv;
    #else
      base=tint;spec=metal;pattern=groove;
    #endif
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`;
const light=`
  uniform float time;
  uniform vec3 cue;
  varying vec3 world,n;
  vec3 wash(){
    return mix(mix(vec3(1.,.84,.64),vec3(.52,.76,1.),cue.x),vec3(1.,.50,.52),cue.y);
  }
  float bell(float x){return exp(-x*x);}
`;
const carvingFrag=light+`
  varying vec3 base;
  varying float spec,pattern;
  void main(){
    vec3 V=normalize(cameraPosition-world);
    vec3 R=reflect(-V,n);
    bool end=world.z>9.5;
    float span=end?world.x:world.z;
    float h=world.y;
    float arc=.5+.5*sin(.69*time+span*.75+h*.45);
    float fixture=end?bell(.42*(h-5.7)):bell(1.7*mod(span+3.,3.)-2.55)*bell(h-3.4);
    float strip=bell(5.2*(R.y-.38))+.55*bell(11.*(R.y-.77));
    float lamp=pow(max(0.,sin(span*2.1+h*.37+R.x*2.+R.z*4.+.55*time)),15.);
    float sheen=(.04+.25*arc+.55*strip+lamp*.52+.55*fixture)*spec;
    float key=.55+.22*n.y+.08*R.y+.29*fixture+.14*arc;
    float stroke=(abs(n.y)>.075?span:h)*60.;
    float cut=(1.-smoothstep(.55,2.9,fwidth(stroke)))*pattern;
    float etch=pow(.5+.5*cos(stroke),4.);
    vec3 color=base*(key+.14*cue.z)+base*sheen*1.3+wash()*sheen*sheen*.41;
    color+=cut*vec3(.7,.39,.14)*etch;
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
  }`;

// Intersect a virtual reflection ray with the opposite wall of sconces.
// At normal incidence anti-reflection glazing lets the colours read cleanly.
const glazingFrag=light+`
  varying vec2 st;
  void main(){
    vec3 V=normalize(cameraPosition-world);
    float grazing=pow(1.-max(.0,dot(V,n)),3.);
    vec3 ray=reflect(-V,n);
    vec2 edge=min(st,1.-st);
    float rim=min(edge.x,edge.y);
    float fade=1.-smoothstep(.0,.022,rim);
    float pool=bell(1.78*(st.x-.5))*bell(4.*(1.-st.y));
    float glint=0.;
    if(abs(n.x)>.9&&abs(ray.x)>.12){
      vec3 point=world+ray*(13.07/abs(ray.x));
      float dz=mod(point.z+1.5,3.)-1.5;
      glint=bell(dz*6.)*bell((point.y-2.4)*3.7)*(1.-smoothstep(9.,9.6,abs(point.z)));
    }
    float a=.56*ray.y+.46*ray.x+.42*ray.z-.065*sin(time*.48);
    float haze=bell(8.*a)+.43*bell((a-.13)*26.);
    float glass=(.009+.028*grazing)*haze+.075*glint+.011*pool;
    #ifdef MINI
      glass*=.35;
      fade*=.27;
    #endif
    float opacity=glass+.16*fade;
    gl_FragColor=vec4(wash()*glass/max(.0001,opacity),opacity);
    #include <colorspace_fragment>
  }`;

function batch(scene,shape,material,poses){
  const mesh=new T.InstancedMesh(shape,material,poses.length);
  poses.forEach(([x,y,z,angle],i)=>{
    mesh.setMatrixAt(i,new T.Matrix4().makeRotationY(angle).setPosition(x,y,z));
  });
  scene.add(mesh);
}

export function pictureLights(scene,kit,frames,halo){
  const uniforms={time:{value:0},cue:{value:new T.Vector3(0,0,1)}};
  const gold=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:carvingFrag});
  function glass(w,poses,small=false){
    const material=new T.ShaderMaterial({
      defines:small?{PANE:1,MINI:1}:{PANE:1},uniforms,vertexShader:vertex,fragmentShader:glazingFrag,
      transparent:true,depthWrite:false
    });
    const g=new T.PlaneGeometry(w,w).translate(0,0,small?.0018:.004);
    batch(scene,g,material,poses);
  }
  const side=carving();
  side.rim(0,0,.993,.993,0,rail);
  side.rim(0,-1.413,.892,.179,-.094,band);
  for(const a of [-1,1])for(const b of [-1,1]){
    const angle=-a*b*Math.PI/4;
    side.leaf(a*1.102,b*1.102,.055,angle,.062,.122,.039);
    side.leaf(a*1.102,b*1.102,.081,-angle,.031,.054,.027);
    for(let j=1;j<=3;j++){
      const d=1.05-.053*j;
      side.leaf(a*d,b*1.102,.045,0,.026,.014,.013);
      side.leaf(a*1.102,b*d,.045,Math.PI/2,.026,.014,.013);
    }
  }
  for(const a of [-1,1]){
    side.leaf(0,a*1.103,.049,0,.109,.042,.033);
    side.leaf(a*1.103,0,.049,Math.PI/2,.109,.042,.033);
    side.leaf(a*.913,-1.413,-.076,Math.PI/2,.071,.023,.015);
  }
  const positions=frames.map(({point,normal})=>[point.x,point.y,point.z,Math.atan2(normal.x,normal.z)]);
  batch(scene,side.finish(),gold,positions);
  glass(1.98,positions);
  for(const {point:p} of frames){
    const a=Math.sign(p.x);
    for(const s of [-1,1]){
      kit.box(brass,a*6.38,3.505,p.z+s*.687,.172,.134,.048);
      kit.gem(ivory,a*6.291,3.51,p.z+s*.687,.03,.03);
      halo(a*6.49,3.39,p.z+s*.49,.66,0xffdaa0,.21);
    }
    kit.lamp(gilt,a*6.31,3.49,p.z,.024,.015,1.39);
  }
  // A scalloped brass socket and wire cage around each frosted sconce.
  const shade=new T.CylinderGeometry(.075,.088,1,12);
  for(const a of [-1,1])for(let j=-3;j<=3;j++){
    const x=a*6.37,z=j*3;
    for(const [y,r,h,c] of [[2.085,.113,.026,burnished],[2.139,.117,.023,brass],
      [2.203,.123,.032,gilt],[2.253,.109,.019,burnished],[2.653,.087,.024,brass],
      [2.684,.099,.018,gilt]]){
      kit.post(c,x,y,z,r,h);
    }
    kit.add(shade,0xffefbf,x,2.45,z,1,.396,1,0,0,0,false);
    for(let k=0;k<8;k++){
      const turn=k*Math.PI/4;
      kit.post(burnished,x+.089*Math.cos(turn),2.46,z+.089*Math.sin(turn),.007,.412);
      kit.gem(gilt,x+.112*Math.cos(turn),2.211,z+.112*Math.sin(turn),.016,.032);
    }
    kit.gem(burnished,x,2.027,z,.091,.108);
    kit.gem(gilt,x,1.938,z,.036,.055);
  }
  function rear(wall){
    const {slots,rows,cols,step}=planWall(wall.geometry.attributes.position.count/4);
    const size=step*.908;
    // Rear wall illumination rises from the display header. Its moving
    // highlights stay behind the exhibition, even at grazing camera angles.
    const backlight=new T.Mesh(new T.PlaneGeometry(11.4,9.2),new T.ShaderMaterial({
      depthWrite:false,transparent:true,blending:T.AdditiveBlending,
      uniforms:{...uniforms,header:{value:5.14+rows*step/2}},
      vertexShader:`varying vec3 world,n;
        void main(){
          world=(modelMatrix*vec4(position,1.)).xyz;
          n=normal;
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`,
      fragmentShader:light+`
        uniform float header;
        void main(){
          float w=abs(world.x),height=world.y-header;
          float origin=height+.75;
          float phi=atan(w,max(.01,origin));
          float ribs=pow(.5+.5*cos(36.*phi),9.);
          float ray=bell(w/4.)*smoothstep(.3,1.25,origin);
          float light=ray*(.35+.3*ribs)*(.66+.19*sin(8.*phi+time*.42));
          light+=.48*bell((w-4.15)*2.3)*bell(height*1.27);
          light+=.22*bell((world.y-1.2)*1.6)*bell((w-3.5)*.6);
          light*=smoothstep(.42,1.14,world.y)*(1.-smoothstep(8.76,9.59,world.y));
          gl_FragColor=vec4(wash()*.82,light*(.56+.36*cue.z));
          #include <colorspace_fragment>
        }`
    }));
    backlight.rotation.y=Math.PI;backlight.position.set(0,5,9.974);scene.add(backlight);
    const placements=slots.map(({x,y})=>[x,y,9.78,Math.PI]);
    const tile=carving();
    tile.rim(0,0,size/2+.001,size/2+.001,0,band,step*1.315);
    batch(scene,tile.finish(),gold,placements);
    glass(size,placements,true);

    const crest=carving(),w=cols*step/2,h=rows*step/2;
    crest.rim(0,0,w+.066,h+.066,0,rail,1.14);
    crest.rim(0,h+1.12,3.86,.61,0,rail,.68);
    for(const s of [-1,1]){
      for(const sign of [-1,1]){
        crest.leaf(s*(w+.19),sign*(h+.19),.072,-sign*s*Math.PI/4,.083,.18,.043);
        crest.leaf(s*3.932,h+1.12+sign*.68,.045,-sign*s*Math.PI/4,.052,.115,.034);
      }
      for(let i=-2;i<=2;i++){
        const d=4.19+Math.abs(i)*.003;
        crest.leaf(s*d,h+1.12+i*.083,.07,i*s*.26,.27-Math.abs(i)*.066,.029,.023);
      }
    }
    batch(scene,crest.finish(),gold,[[0,4.02,9.802,Math.PI]]);
  }
  let ready=false;
  return (t,cue,wall)=>{
    uniforms.time.value=t;
    uniforms.cue.value.set(cue.blue,cue.rose,cue.power);
    if(wall&&!ready){rear(wall);ready=true}
  };
}
