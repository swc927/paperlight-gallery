// One batch per joint plus a small number of textile and printed surfaces.
// Local axes are +Y up and +Z towards the viewer.
import * as T from 'three';
import {clothAndWater} from './collection-surface.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

// Shared by every joint, star lens, and the ushers' wraparound shades. The
// clock only moves the softbox, so paused/reduced-motion modes can freeze it.
const environments=[
  [1.01,1.01,1.05],[1.10,.965,.85],[.76,.82,.98],[.91,1.02,1.09],[1,1,1]
];
export const bearLightUniforms={
  bearKey:{value:new T.Vector4(1,1,1,4)},
  bearSweep:{value:new T.Vector2()},
  surfaceTime:{value:0},microSample:{value:null}
};
export function setBearLight(mode=4,time=0){
  if(!Number.isInteger(mode)||!environments[mode])mode=4;
  if(!Number.isFinite(time))time=0;
  bearLightUniforms.surfaceTime.value=time;
  const [r,g,b]=environments[mode];
  bearLightUniforms.bearKey.value.set(r,g,b,mode);
  bearLightUniforms.bearSweep.value.set(.057*Math.sin(time*.77)+.029*Math.sin(time*.33),.065*Math.sin(time*.61));
}

const vertexShader=`
  attribute float finish;
  attribute vec3 tint;
  varying vec3 normalW,point,dye,localPoint;
  varying vec2 coord;
  varying float gloss,spill,pile;
  varying vec2 water;
  uniform vec4 bearKey;
  void main(){
    normalW=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
    point=(modelMatrix*vec4(position,1.)).xyz;
    localPoint=position;
    // The finish attribute packs an extra bit for the plush head panels.
    pile=step(4.,finish);
    dye=tint;gloss=finish-4.*pile;coord=uv;
    water=vec2(0.);
    if(bearKey.w==3.){
      vec2 gap=abs(point.xz+vec2(0.,4.))-vec2(9.,6.);
      float bank=max(gap.x,gap.y);
      water.x=(1.-smoothstep(-.14,.11,bank))*(1.-smoothstep(.55,1.1,point.y));
      water.y=(1.-smoothstep(.18,3.6,bank))*(1.-smoothstep(.58,2.,point.y));
    }
    spill=0.;
    if(bearKey.w<2.5){
      // Fold each 22 m salon onto a quadrant. A single vertex calculation
      // approximates bounce from its nearest light box or corner window.
      vec2 bay=mod(point.xz+vec2(11.,0.),22.)-11.,q=abs(bay);
      vec2 frame=q.x>q.y?vec2(10.7,4.2):vec2(4.2,10.7);
      vec2 delta=frame-q,corner=vec2(8.5)-q;
      if(dot(corner,corner)<dot(delta,delta))delta=corner;
      vec3 toBox=vec3(delta.x*sign(bay.x),2.25-point.y,delta.y*sign(bay.y));
      float d2=dot(toBox,toBox);
      float facing=dot(normalW,toBox)*inversesqrt(1.+d2);
      spill=(.32+.68*max(0.,facing))*(1.-smoothstep(1.,26.,d2));
    }
    gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
  }`;
const fragmentShader=`
  varying vec3 normalW,point,dye,localPoint;
  varying vec2 coord;
  varying float gloss,spill,pile;
  varying vec2 water;
  uniform vec4 bearKey;
  uniform vec2 bearSweep;
  uniform samplerCube probe;
  uniform sampler2D decal,microSample;
  uniform float surfaceTime;
  void main(){
    // Each batch moves with its joint. Measure the pixel footprint there
    // before any alpha discard, so close-up grain fades out in the gallery.
    vec3 span=fwidth(localPoint);
    float footprint=max(span.x,max(span.y,span.z));
    float detail=1.-smoothstep(.0016,.0046,footprint);
    float cloth=step(0.,gloss)*(1.-smoothstep(.18,.29,gloss));
    float metal=smoothstep(.98,1.38,gloss);
    float glossiness=min(abs(gloss),1.);
    vec3 base=dye;
    #ifdef DECAL
      vec4 fabric=texture2D(decal,coord);
      base*=fabric.rgb;
    #endif
    // Joint-space coordinates stop the weave and wet highlights sliding
    // when an animated arm turns. The two projections have different scales.
    vec2 sampleUV=vec2(localPoint.x+.57*localPoint.z,localPoint.y-.38*localPoint.z);
    vec4 material=texture2D(microSample,sampleUV*vec2(1.67,1.42));
    float nap=material.r-.5,threadRelief=material.g-.5;
    float closeUp=1.-smoothstep(.003,.012,footprint);
    float bead=water.x*closeUp*material.a;
    float velvet=pile*(1.-.63*water.x);
    float fleck=(material.b-.5)*bead;
    vec3 N=normalize(normalW)*(gl_FrontFacing?1.:-1.);
    vec3 V=isOrthographic?normalize(vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z)):normalize(cameraPosition-point);
    vec3 bent=normalize(N+vec3(-.113,.149,.026)*fleck);
    vec3 R=reflect(-V,bent),L=normalize(vec3(-.59,.85,.56)+.48*V);
    float nv=clamp(dot(N,V),0.,1.),nl=dot(N,L);
    float rim=pow(1.-nv,3.);
    // A twill crossing, satin tool marks or the much finer grain of
    // lacquer. These use joint coordinates even on geometry without UVs.
    float grain=0.;
    if(detail>0. && gloss<2.){
      vec3 p=localPoint;
      if(gloss<0.){
        // Pebbled rubber, fixed to the spinning ball and the deck grip.
        vec3 bead=sin(p*479.+sin(p.yzx*123.)*.44);
        float pebble=smoothstep(-.35,.79,dot(bead,bead.yzx));
        grain=detail*(pebble-.47);
        base*=1.+.48*grain;
      }else if(cloth>0.){
        float fold=sin(dot(p,vec3(31.,39.,-16.)));
        vec3 thread=sin(706.*p+vec3(48.,-67.,40.)*p.yzx+fold);
        float twill=sin(dot(p,vec3(398.,346.,-294.))+.55*thread.y+fold);
        grain=(.38*thread.y+.27*(thread.x+thread.z)+.42*twill)*detail*cloth;
        base*=1.+.19*grain;
      }else if(metal>0.){
        float across=dot(p,vec3(57.,679.,-123.));
        grain=detail*(.62*sin(across)+.38*sin(across*1.28+p.x*71.))*metal;
        base*=1.+.13*grain;
      }else{
        vec3 pores=sin(p*791.+p.yzx*412.);
        grain=dot(pores,pores.yzx)*.14*detail;
        base*=1.+.043*grain;
      }
    }
    float wool=velvet*nap+.7*cloth*threadRelief;
    base*=1.+.52*wool-.13*water.x-.2*bead;
    vec3 bounce=vec3(.29,.31,.37)*smoothstep(-.3,.82,R.y);
    #ifdef PROBE
      // Small curved fittings span many probe texels within one pixel.
      // Transition to a broad studio reflection there to avoid sparkle.
      vec3 spread=fwidth(R);
      float blur=smoothstep(.024,.12,max(spread.x,max(spread.y,spread.z)));
      bounce=mix(min(textureCube(probe,R).rgb,vec3(1.2)),bounce,blur);
    #endif
    #ifdef DECAL
      if(fabric.a<.38)discard;
    #endif
    // A soft second band follows the painted shadows in the references.
    float light=.50+.21*smoothstep(-.22,.34,nl)+.28*max(0.,nl)+.10*N.y;
    vec3 shade=mix(vec3(.86,.78,1.02),vec3(1.03,.99,.97),smoothstep(-.45,.42,nl));
    vec3 col=base*shade*light;
    float highlight=pow(max(0.,dot(bent,normalize(L+V))),mix(48.,155.,glossiness));
    float sheen=(.02+.26*rim)*(.42+.58*max(nl,0.));
    col+=velvet*(.63+nap)*sheen*(.3+base*1.4);
    col+=cloth*(.7+threadRelief)*sheen*vec3(.67,.74,.89);
    float soft=pow(max(0.,dot(R,normalize(vec3(.89,.49,.04)))),29.);
    float strip=exp(-abs(R.x+.61)*42.)*smoothstep(.07,.38,R.y);
    // Warm key and cool softbox. Polished pieces pick up a narrow white
    // streak, whereas rough fibres catch a broad grazing light.
    float panel=(1.-smoothstep(.035,.20,abs(R.x-.47+.16*R.y-bearSweep.x)))*smoothstep(-.26,.32,R.y);
    panel+=.58*(1.-smoothstep(.022,.093,abs(R.x+.72+.07*R.y)))*smoothstep(.17,.62,-R.z);
    float polished=smoothstep(.16,.91,gloss);
    vec3 spec=vec3(1.,.94,.84)*(.35*highlight+.21*strip)
      +vec3(.68,.84,1.)*(.27*soft+(.073+.17*polished)*panel);
    col+=glossiness*(spec*(1.+.28*grain)+bounce*(.055+.21*rim)*(.12+.88*polished));
    col+=cloth*(.018+.071*rim)*(.76+.56*grain)*(.35+max(0.,nl));
    col+=rim*vec3(.07,.085,.115);
    col=mix(col,col*.52+base*(.24+.9*bounce+.40*smoothstep(.05,.21,R.y))
      +(.26*strip+.33*panel+.24*highlight)*(1.+.29*grain),metal);
    // The shoulders and edges of the metal fittings catch a narrow warm
    // light. A broader cool ribbon tracks the glazing and lower horizon.
    float streak=1.-smoothstep(.012,.077,abs(R.y-.17+.135*R.x-bearSweep.y));
    float shoulder=1.-smoothstep(.015,.28,abs(R.x+.63+.17*R.z-bearSweep.x));
    float frost=(.14+.66*rim)*(.65*soft+.47*panel+.35*shoulder);
    float plating=smoothstep(.95,1.17,gloss);
    col+=plating*(vec3(.85,.70,.48)*(.22*streak+.27*shoulder)+.32*bounce)*(.34+base);
    col+=glossiness*(.19+.44*polished)*frost*vec3(.81,.9,1.);
    col*=bearKey.rgb;
    col+=spill*vec3(1.,.85,.64)*(.26*base+.013+rim*.087+glossiness*.16*panel);
    if(bearKey.w==3.){
      col+=vec3(.035,.146,.204)*(.91*rim+.33*max(-N.y,0.));
      if(water.y>.001){
        // Irradiance from the pool sweeps across low and downward-facing
        // surfaces in world space. Drops stay attached in joint space.
        vec3 p=point*vec3(17.,21.,15.);
        vec3 phase=p+p.yzx*.41+surfaceTime*vec3(2.1,-1.72,1.54);
        float line=dot(sin(phase),vec3(.57,.39,.47));
        float net=1.-smoothstep(.04,.31,abs(line));
        float caustic=water.y*(.26+.74*max(0.,-N.y))*(.27+net);
        col+=vec3(.038,.34,.43)*caustic*(.47+base);
        float drop=bead*smoothstep(.09,.37,material.b-.5+.04*R.y);
        col+=water.x*(.44*bounce+.93*highlight+.24*panel)*(.16+rim)*vec3(.76,.97,1.);
        col+=vec3(.58,.9,1.)*(.81*drop+.13*bead*rim);
      }
    }
    if(gloss>2.){
      // A twin studio reflection over the deep star inserts. Local UVs
      // keep the stripe on the optical surface as the camera moves.
      float d=coord.x-.61*coord.y-.18+.13*R.x-bearSweep.x;
      float flares=1.-smoothstep(.073,.089,abs(d));
      flares+=.86*(1.-smoothstep(.020,.031,abs(d-.145)));
      float band=1.-smoothstep(.018,.084,abs(coord.y-.63-bearSweep.y+.08*R.y));
      vec3 lens=base*(.58+.56*coord.y)+bounce*(.25+.19*spill+.17*rim)+.095*rim;
      float curve=1.-smoothstep(.09,.42,dot(coord-.5,coord-.5));
      lens+=vec3(.21,.32,.47)*(.22*shoulder+.39*streak+.18*(1.-curve));
      if(bearKey.w==3.){
        float glow=1.-smoothstep(.012,.18,abs(R.y+.13-.28*R.x));
        lens+=vec3(.014,.22,.28)*(.25+glow+.49*water.y);
      }
      lens+=vec3(.055,.078,.1)*band*(.48+spill);
      col=mix(lens*bearKey.rgb,vec3(1.,.99,.95),min(.94,flares));
    }
    col*=.22+.78*smoothstep(.025,.18,nv);
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`;

export function collectionKit(probe,shell){
  bearLightUniforms.microSample.value??=clothAndWater();
  const groups=new Map();
  function surface(map){
    const mat=new T.ShaderMaterial({
      vertexShader,fragmentShader,side:T.DoubleSide,
      uniforms:{...bearLightUniforms,probe:{value:probe},decal:{value:map}},
      defines:{...(probe?{PROBE:1}:{}),...(map?{DECAL:1}:{})}
    });
    // The actor's normal disposal path releases per-instance maps.
    if(map)mat.map=map;
    return mat;
  }
  const solid=surface(null);
  function prepare(g,color,gloss){
    if(!g.attributes.normal)g.computeVertexNormals();
    const count=g.attributes.position.count;
    const data=g.attributes.color;
    const rgb=new Float32Array(count*3),c=new T.Color(color);
    for(let i=0;i<count;i++){
      if(data)c.fromBufferAttribute(data,i);
      c.toArray(rgb,3*i);
    }
    g.setAttribute('tint',new T.BufferAttribute(rgb,3));
    g.setAttribute('finish',new T.BufferAttribute(new Float32Array(count).fill(gloss),1));
  }
  function add(parent,g,color,gloss=.22){
    prepare(g,color,gloss);
    for(const name in g.attributes)if(!['position','normal','finish','tint'].includes(name))g.deleteAttribute(name);
    if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
    if(!groups.has(parent))groups.set(parent,[]);
    groups.get(parent).push(g);
  }
  function print(parent,g,{image},gloss=.22){
    prepare(g,0xffffff,gloss);
    parent.add(new T.Mesh(g,surface(image)));
  }
  function oval(p,x,y,z,w,h,d,c,f=.22,rz=0,n=24,power=2){
    add(p,shell(w,h,d,power,n).rotateZ(rz).translate(x,y,z),c,f);
  }
  function box(p,x,y,z,w,h,d,c,r=0,f=.22,rz=0,rx=0,ry=0){
    const geo=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d);
    add(p,geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z),c,f);
  }
  function tube(p,pts,r,c,f=.22,segments=12){
    const path=new T.CatmullRomCurve3(pts.map(a=>new T.Vector3(...a)));
    add(p,new T.TubeGeometry(path,segments,r,7,false),c,f);
  }
  function ring(p,x,y,z,r,d,c,f=.22,rx=0,ry=0,rz=0){
    add(p,new T.TorusGeometry(r,d,7,28).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z),c,f);
  }
  function finish(){
    for(const [parent,pieces] of groups){
      parent.add(new T.Mesh(mergeGeometries(pieces),solid));
      for(const part of pieces)part.dispose();
    }
    groups.clear();
  }
  return {add,oval,box,ring,tube,print,finish};
}
