import * as T from 'three';
import {planWall} from './print-plan.js';
import {glazingFrag,glassFinish} from './print-glass.js';

// All dimensions in metres. The opening stays clear of the original art
// planes. Build the moulding from a mitred cross section for crisp ridges.
const brass=0xbd7839,burnished=0x703619,gilt=0xf7bb73,ivory=0xffedc6;
const ebony=0x140f20,walnut=0x572637,patina=0x193c46,opal=0x312433;
function carving(){
  const pos=[],tint=[],metal=[],groove=[],flux=[],idx=[];
  function patch(a,b,c,d,color,reflectivity=.8,engrave=0,inner=0,outer=inner){
    const start=pos.length/3,rgb=new T.Color(color);
    for(const p of d===c?[a,b,c]:[a,b,c,d]){
      pos.push(...p);tint.push(rgb.r,rgb.g,rgb.b);metal.push(reflectivity);groove.push(engrave);
      flux.push(p===a||p===d?inner:outer);
    }
    idx.push(start,start+1,start+2);
    if(d!==c)idx.push(start,start+2,start+3);
  }
  function rim(x,y,w,h,z,profile,scale=1){
    const corner=(i,r,d)=>[x+(i===0||i===3?-1:1)*(w+r*scale),y+(i<2?-1:1)*(h+r*scale),z+d*scale];
    for(let j=1;j<profile.length;j++){
      const [a,b]=profile[j-1],[r,d,color,refl,cut=0,inner,outer]=profile[j];
      for(let i=0;i<4;i++){
        const next=(i+1)%4;
        patch(corner(i,a,b),corner(i,r,d),corner(next,r,d),corner(next,a,b),color,refl,i%2?cut:-cut,inner,outer);
      }
    }
  }
  // A cut lozenge. The facets catch different chandelier reflections.
  function leaf(x,y,z,angle,w,h,rise,lit=0){
    const s=Math.sin(angle),c=Math.cos(angle);
    const a=[x-w*c,y-w*s,z],b=[x+w*c,y+w*s,z];
    const u=[x-h*s,y+h*c,z],v=[x+h*s,y-h*c,z],p=[x,y,z+rise];
    patch(a,v,p,p,gilt,.93,0,lit*.5);
    patch(v,b,p,p,brass,.79,0,lit*.25);
    patch(b,u,p,p,ivory,1,0,lit);
    patch(u,a,p,p,burnished,.82,0,lit*.13);
  }
  function finish(){
    const g=new T.BufferGeometry();
    for(const [k,a,n] of [['position',pos,3],['tint',tint,3],['metal',metal,1],['groove',groove,1],['flux',flux,1]])
      g.setAttribute(k,new T.Float32BufferAttribute(a,n));
    g.setIndex(idx);g.computeVertexNormals();
    return g;
  }
  return {rim,leaf,finish};
}

// Each row describes a mitred face from the previous point to this one.
// Radius, depth, colour, specular weight, fluting, light at start and end.
// Interpolating the light across the chamfers gives the opal a bright core
// and coloured falloff without sampling, blurring or tinting the art.
const rail=[
  // A dark gasket, a champagne lip, then the bevelled diffuser.
  [0,-.03],[0,.002,ebony,.09],[.008,.006,ebony,.13],[.012,.009,gilt],
  [.015,.009,burnished,.5,0,.12,.4],[.025,.016,opal,.1,0,.72,1.23],
  [.046,.026,opal,.06,0,1.23,1.36],[.058,.028,opal,.1,0,1.36,.64],
  [.063,.033,brass,.55,0,.52,.19],[.068,.045,gilt,.88,0,.17,.045],
  // Stepped reveal, deep green enamel channel and rolled outer rail.
  [.075,.048,ivory],[.079,.044,brass],[.083,.036,ebony,.13],
  [.098,.049,walnut,.26,0,.11,.015],[.107,.074,brass],[.112,.082,gilt],
  [.118,.084,ivory],[.122,.076,burnished],[.158,.076,patina,.24,1],
  [.163,.089,gilt],[.168,.091,ivory],[.176,.085,brass],[.184,.066,burnished],
  [.188,.056,ebony,.15],[.194,.057,gilt],[.198,.052,brass],
  // The return is visible down the aisle. A second opal strip and
  // matching brass lips sit between the raised case and the wall mount.
  [.198,.017,walnut,.21],[.198,.008,gilt],[.194,-.004,burnished,.46,0,0,.21],
  [.194,-.017,opal,.13,0,.51,1.15],[.194,-.053,opal,.15,0,1.15,.82],
  [.194,-.064,opal,.11,0,.82,.28],[.198,-.071,brass],[.198,-.08,gilt],
  [.198,-.101,ebony,.14],[.19,-.115,burnished],[.19,-.183,patina,.18],
  [.19,-.194,brass,.55,0,.04,.21],[.187,-.226,opal,.09,0,.68,.93],
  [.187,-.257,ebony,.09,0,.22,.035]
];
// The miniature rail occupies less than half the gap between atlas cells.
const band=[[0,-.021],[0,.001,ebony,.1],[.003,.002,ebony,.12],
  [.007,.004,opal,.08,0,.54,1.24],[.015,.006,opal,.07,0,1.24,.72],
  [.018,.011,gilt],[.021,.012,brass],[.024,.008,ebony,.11],[.027,.016,gilt],
  [.03,.014,brass],[.031,-.021,walnut,.17,0,.04,.17]];

const vertex=`
  varying vec3 world,n;
  #ifdef PANE
    varying vec2 st;
  #else
    attribute vec3 tint;
    attribute float metal,groove,flux;
    varying vec3 base;
    varying float spec,pattern,emission;
  #endif
  void main(){
    mat4 frame=modelMatrix*instanceMatrix;
    world=(frame*vec4(position,1.)).xyz;
    n=normalize(mat3(frame)*normal);
    #ifdef PANE
      st=uv;
    #else
      base=tint;spec=metal;pattern=groove;emission=flux;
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
  varying float spec,pattern,emission;
  void main(){
    vec3 V=normalize(cameraPosition-world);
    vec3 R=reflect(-V,n);
    bool end=world.z>9.5;
    float span=end?world.x:world.z;
    float h=world.y;
    float arc=.5+.5*sin(.69*time+span*.75+h*.45);
    float fixture=end?bell(.42*(h-5.7)):bell(1.7*mod(span+3.,3.)-2.55)*bell(h-3.4);
    // Long reflections of the balcony rails, with compact highlights
    // travelling over the bevels as the camera or the show's lamps move.
    float strip=bell(6.5*(R.y-.38))+.66*bell(14.*(R.y-.77));
    float angle=span*1.53+h*1.28+R.x*2.4+R.z*3.2+.55*time;
    float sweep=sin(angle);
    float lamp=pow(max(0.,sweep),14.)+.63*bell(35.*(sweep-.76));
    float sheen=(.045+.16*arc+.65*strip+lamp*.77+.28*fixture)*spec;
    float key=.44+.24*n.y+.07*R.y+.24*fixture+.19*arc;
    vec3 color=base*(key+.14*cue.z+1.18*sheen)+wash()*sheen*sheen*.52;
    // Direction follows the rail even on the flat face of the fluting.
    float stroke=(pattern<0.?span:h)*87.;
    float cut=(1.-smoothstep(.55,2.9,fwidth(stroke)))*abs(pattern);
    color+=cut*vec3(.64,.35,.14)*pow(.5+.5*cos(stroke),8.);
    vec3 diffuser=mix(vec3(1.,.94,.76),wash()*wash(),.72);
    color+=diffuser*emission*(.85+.18*cue.z+.085*arc+.1*fixture);
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
  }`;

// Light leaking onto the wall behind the cases. The rounded rectangle
// fades in wall space, so it stays attached during an oblique walk-by.
const spill=`
  float bleed(vec2 p,vec2 halfExtent){
    vec2 q=abs(p)-halfExtent+.065;
    float d=max(0.,length(max(q,0.))-.065);
    return .33*bell(d*12.)+.22*bell(d*5.);
  }
`;
const wallFrag=light+spill+`
  varying vec2 st;
  void main(){
    vec2 p=(st-.5)*vec2(3.,3.4);
    float strength=bleed(p,vec2(1.17));
    strength+=.24*bell(p.x*1.18)*bell((p.y-1.29)*5.);
    strength*=1.-smoothstep(1.39,1.5,abs(p.x));
    gl_FragColor=vec4(wash()*wash(),strength*(.69+.31*cue.z));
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
      defines:small?{PANE:1,MINI:1}:{PANE:1},uniforms:{...uniforms,finish:glassFinish},
      vertexShader:vertex,fragmentShader:glazingFrag,
      transparent:true,depthWrite:false
    });
    const g=new T.PlaneGeometry(w,w).translate(0,0,small?.0018:.004);
    batch(scene,g,material,poses);
  }
  const side=carving();
  side.rim(0,0,.993,.993,0,rail);
  side.rim(0,-1.413,.892,.179,-.098,band);
  for(const a of [-1,1])for(const b of [-1,1]){
    // A stepped fan of facets over each mitre, with an inlaid central stone.
    const angle=-a*b*Math.PI/4;
    for(let j=0;j<3;j++){
      const d=1.069-.074*j;
      side.leaf(a*d,b*1.133,.077,angle,.025,.071-.016*j,.032);
      side.leaf(a*1.133,b*d,.077,angle,.025,.071-.016*j,.032);
    }
    side.leaf(a*1.127,b*1.127,.085,angle,.056,.116,.037);
    side.leaf(a*1.127,b*1.127,.111,-angle,.025,.037,.024,.58);
  }
  for(const a of [-1,1]){
    side.leaf(0,a*1.133,.078,0,.112,.044,.041);
    side.leaf(a*1.133,0,.078,Math.PI/2,.112,.044,.041);
    side.leaf(a*.912,-1.413,-.083,Math.PI/2,.071,.023,.015);
  }
  const positions=frames.map(({point,normal})=>[point.x,point.y,point.z,Math.atan2(normal.x,normal.z)]);
  batch(scene,side.finish(),gold,positions);
  glass(1.98,positions);
  batch(scene,new T.PlaneGeometry(3,3.4).translate(0,0,-.277),new T.ShaderMaterial({
    defines:{PANE:1},uniforms,vertexShader:vertex,fragmentShader:wallFrag,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }),positions);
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
    const size=step*.908,w=cols*step/2,h=rows*step/2;
    // Rear wall illumination rises from the display header. Its moving
    // highlights stay behind the exhibition, even at grazing camera angles.
    const backlight=new T.Mesh(new T.PlaneGeometry(12,9.2),new T.ShaderMaterial({
      depthWrite:false,transparent:true,blending:T.AdditiveBlending,
      uniforms:{...uniforms,header:{value:5.14+h},extent:{value:new T.Vector2(w+.24,h+.24)}},
      vertexShader:`varying vec3 world,n;
        void main(){
          world=(modelMatrix*vec4(position,1.)).xyz;
          n=normal;
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`,
      fragmentShader:light+spill+`
        uniform float header;
        uniform vec2 extent;
        void main(){
          float w=abs(world.x),height=world.y-header;
          float origin=height+.75;
          float phi=atan(w,max(.01,origin));
          float ribs=pow(.5+.5*cos(36.*phi),9.);
          float ray=bell(w/4.)*smoothstep(.3,1.25,origin);
          float light=ray*(.35+.3*ribs)*(.66+.19*sin(8.*phi+time*.42));
          light+=.48*bell((w-4.15)*2.3)*bell(height*1.27);
          light+=.22*bell((world.y-1.2)*1.6)*bell((w-3.5)*.6);
          light+=bleed(vec2(w,world.y-4.02),extent);
          light+=bleed(vec2(w,height),vec2(3.98,.73));
          light*=1.-smoothstep(5.72,6.,w);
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

    const crest=carving();
    crest.rim(0,0,w+.046,h+.046,0,rail,1.14);
    crest.rim(0,h+1.12,3.845,.597,0,rail,.68);
    for(const s of [-1,1]){
      for(const sign of [-1,1]){
        crest.leaf(s*(w+.2),sign*(h+.2),.091,-sign*s*Math.PI/4,.083,.16,.043);
        crest.leaf(s*3.939,h+1.12+sign*.69,.057,-sign*s*Math.PI/4,.052,.09,.034);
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
