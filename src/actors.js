// Original cast. Each actor combines joint poses, flexible meshes and painted face details.
// The character, outline and contact shadows use the same vertex deformation.
import * as T from 'three';
import {visibilityGLSL} from './light.js';
import {makeEyes,sculptFace} from './eyes.js';
import {styleHair} from './hair.js';
import {makeMotion} from './motion.js';

const tau = Math.PI * 2, V = T.Vector3, {sin, cos, abs, pow, min} = Math;
const palettes = [
  // hair, shaded locks, shimmer, eyes, jacket, trim, legwear, shoes, skin
  ['ff8797','ce4c68','ffd7be','c74344','fff1d2','ed344a','292743','ce293b','ffdfc9'],
  ['2c3560','171733','536b9d','2ea4db','2464e5','95ebff','25283c','2b304d','ffdbc0'],
  ['bba5ed','8064b1','f5ddff','8653dc','483372','f9e8cf','272242','312342','ffeadb'],
  ['ee7532','ad3921','ffbc57','499662','21624f','ffa642','d5ae83','6b3f2b','f9c69f'],
  ['36cbbe','147486','baffdf','0a8a88','ffb520','fff3c4','292640','f98f1a','ffd4af'],
  ['ecebf8','9392bb','ffffff','5196da','252845','ffd481','141630','332943','ffdfd0']
];
const white='fff9ed', black='201d36', gold='ffbd44', red='dc2b38';

const springPalette=['ffc589','c17054','fff5cf','30bde7','3386a2','b0eff1','324563','204660','ffe5d4'];

function expressionAtlas(hair, boy) {
  const c=document.createElement('canvas');
  c.width=c.height=1024;
  const p=c.getContext('2d');
  p.scale(2,2);p.lineCap=p.lineJoin='round';
  function shape(d,color,w=0) {
    const q=new Path2D(d);
    if(w){p.strokeStyle=color;p.lineWidth=w;p.stroke(q)}
    else {p.fillStyle=color;p.fill(q)}
  }
  function spot(x,y,w,h,col) {
    p.beginPath();p.ellipse(x,y,w,h,0,0,tau);p.fillStyle=col;p.fill();
  }
  p.save();p.translate(256,0);
  for(const s of [-1,1]){
    p.save();p.scale(s,1);
    const shade=p.createRadialGradient(133,344,0,133,344,74);
    shade.addColorStop(0,boy?'rgba(251,91,97,.17)':'rgba(251,91,97,.30)');shade.addColorStop(1,'rgba(248,122,123,0)');
    spot(133,344,75,75,shade);
    for(let j=0;j<3;j++) shape('M'+(116+j*13)+' 358l6 -12','#c9676d64',1.7);
    p.translate(98,274);
    if(boy){p.scale(1,.70);p.rotate(-.115)}
    shape(boy?'M-62 -83 Q-26 -105 16 -109L69 -97 Q21 -105 -51 -72Z':
      'M-61 -73 Q-18 -107 59 -82 Q14 -91 -60 -64Z','#'+hair);
    p.restore();
  }
  shape('M-2 342 l-2 6 l5 2','#bf705584',1.8);
  spot(-3,337,3.4,2.2,'#fff8ecdf');
  p.restore();
  const tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  return tex;
}

const vert=`
  attribute vec3 color;
  attribute vec3 rig;
  attribute float finish;
  attribute vec3 flex;
  uniform vec4 hairFlow,clothFlow,lips;
  uniform float stride;
  uniform mat4 pose[20];
  varying vec3 tint,n,wp;
  varying vec2 face;
  varying float strand,kind;
  void main(){
    mat4 m = modelMatrix * pose[int(rig.x)];
    vec3 pt=position;
    vec3 N=normal;
    float w=flex.y, lane=flex.z;
    if(uv.x>=0.){
      // The mandible lowers beneath the cheeks. Keep the orbit and nose fixed.
      float jaw=smoothstep(.07,.12,-pt.y)*lips.x;
      pt.y-=.0058*jaw;
      pt.z-=.0027*jaw;
    }
    if(w>.0){
      float sway=hairFlow.x, drag=hairFlow.y, bounce=hairFlow.z, snap=hairFlow.w;
      float side=clothFlow.x, air=clothFlow.y, beat=clothFlow.z, flutter=clothFlow.w;
      if(flex.x<3.5){
        // The same centreline weights are assigned to a lock and its streaks.
        // Roots stay pinned. The leading curls are allowed less backward travel.
        float back=1.-smoothstep(-.064,.05,pt.z);
        float angle=0.;
        if(flex.x<1.5){
          angle=-w*(.43*sway+.18*(snap-sway)*lane);
          pt.z-=w*mix(.007,.114,back)*(drag+.19*bounce);
          pt.x+=w*(.013*lane*bounce+.005*flutter);
          pt.y+=w*(.016*bounce+.031*back*drag*drag);
        }else if(flex.x<2.5){
          angle=-w*.26*(sway+.60*(snap-sway));
          pt.x+=w*(.033*sway+.011*bounce*lane);
          pt.y+=w*(.022*bounce+.027*drag);
          pt.z-=w*.055*drag;
        }else{
          angle=-w*.105*snap;
          pt.y+=w*(.006*bounce+.004*drag+.003*lane*flutter);
          pt.z+=w*(.005*drag+.002*bounce);
        }
        pt.xz+=angle*vec2(pt.z,-pt.x);
        N.xz+=angle*vec2(N.z,-N.x);
      }else if(flex.x<4.5){
        // Cloth follows the leading knee. All layers share a deformation so
        // the trim and petticoat track the pleats through a turn.
        pt.z*=1.+w*stride;
        float twist=-.29*side*w;
        pt.y+=w*(.022*abs(side)+.012*air+.011*lane*flutter+.034*beat*pt.x);
        pt.z+=w*(.22*beat*pt.x-.006*air+.006*flutter*lane);
        pt.x+=w*(.014*side+pt.x*(.105*air+.033*flutter));
        pt.xz+=twist*vec2(pt.z,-pt.x);
        N.xz+=twist*vec2(N.z,-N.x);
      }else if(flex.x<5.5){
        // Loose ribbons, earrings and hoodie cords respond to the same gust.
        pt.x+=w*(.037*lane*snap+.012*bounce);
        pt.y+=w*abs(lane)*(.010*bounce+.013*air);
        pt.z+=w*lane*(.016*air+.008*flutter);
      }else if(flex.x<6.5){
        pt.x+=w*(.10*side+.022*bounce*lane);
        pt.z-=w*(.190*air+.017*bounce);
        pt.y+=w*(.13*air*air+.041*bounce+.029*lane*flutter);
      }else{
        // Jacket cuffs and the soft edge of a hood.
        pt.y+=w*(.006*flutter+.005*air);
        pt.x+=w*(.007*side+.002*lane*flutter);
        pt.z-=w*(.011*air+.006*bounce);
      }
    }
    wp=(m*vec4(pt,1.)).xyz;
    n = normalize(mat3(m)*N);
    vec4 eye = viewMatrix*vec4(wp,1.);
    #ifdef EDGE
      eye.xyz += mat3(viewMatrix)*n*rig.y*clamp(-eye.z*.29,.63,2.5);
    #endif
    gl_Position = projectionMatrix * eye;
    tint = color; face = uv; strand=max(0.,rig.z); kind=finish;
  }`;

const frag=`
  varying vec3 tint,n,wp;
  varying vec2 face;
  varying float strand,kind;
  uniform sampler2D atlas;
  uniform samplerCube probe;
  ${visibilityGLSL}
  uniform vec4 lips,brow;
  // Draw on the curved face in local metres. The outline, lip gloss, teeth
  // and tongue share one aperture and stay attached when the jaw drops.
  vec3 lipsAt(vec3 skin,vec2 p,float aa){
    float jaw=lips.x, roundness=lips.y, wide=lips.z;
    float smile=lips.w*(1.-.82*roundness);
    float width=(.0142+.0074*wide+.0030*jaw)*(1.-.52*roundness);
    float x=p.x/width;
    float chord=max(0.,1.-x*x);
    float arc=mix(chord,sqrt(chord),.45+.54*roundness);
    float mid=smile*.0051*(1.-chord)-.0005;
    float y=p.y+.0785-mid+.002*roundness*jaw;
    float lip=.00084*sqrt(chord);
    float h=jaw*(.0172+.002*roundness-.003*wide);
    float upper=.24+.19*roundness;
    float top=lip+h*upper*arc, low=-lip-h*(1.-upper)*arc;
    float mask=max(max(y-top,low-y),abs(p.x)-width);
    float coverage=1.-smoothstep(-aa,aa,mask);
    vec3 line=vec3(.29,.066,.082);
    vec3 opening=mix(vec3(.275,.046,.066),vec3(.090,.009,.028),smoothstep(low-.001,top,y));
    float tongue=1.-smoothstep(-aa,aa,y-low-h*(.39-.42*x*x-.055*x));
    opening=mix(opening,vec3(.90,.252,.262),tongue);
    float tooth=1.-smoothstep(-aa,aa,top-y-h*(.235-.20*x*x)*(1.-roundness));
    opening=mix(opening,vec3(.99,.89,.78),tooth*smoothstep(.10,.47,jaw)*(1.-roundness));
    float inside=1.-smoothstep(-aa,aa,mask+.00083);
    vec3 mouth=mix(line,opening,inside*smoothstep(.07,.33,jaw));
    float gloss=exp(-pow(abs((y-low+.0023)/.00062),2.)-pow(abs((x+.19)/.255),2.));
    float blush=exp(-pow(abs((y-low+.0015)/.0042),2.)-1.3*x*x);
    skin*=1.-vec3(.015,.145,.128)*blush;
    skin+=vec3(.22,.31,.29)*gloss;
    return mix(skin,mouth,coverage);
  }

  float sat(float x){return clamp(x,0.,1.);}
  void main(){
    #ifdef EDGE
      gl_FragColor=vec4(vec3(.022,.011,.032)+tint*.058,1.);
    #else
      vec3 N=normalize(n),V=normalize(cameraPosition-wp);
      vec3 base=tint;
      float skin=step(.5,kind)*(1.-step(1.5,kind));
      float metal=step(1.5,kind);
      float front=0.;
      // Sample derivatives before the animated brow displacement.
      vec2 dx=dFdx(face),dy=dFdy(face);
      if(face.x>-.01){
        vec2 uv=clamp(face,vec2(.001),vec2(.999));
        vec2 p=(uv-vec2(.5,.532))*.256;
        front=1.-smoothstep(.105,.127,abs(p.x));
        float show=step(.143,uv.y);
        if(p.y>.005){
          float inside=clamp((.049-abs(p.x))/.035,-1.,1.);
          float offsetY=.0095*brow.x+.012*inside*brow.y+.009*sign(p.x)*brow.z;
          uv.y-=offsetY/.256;
        }
        vec4 ink=textureGrad(atlas,uv,dx,dy);
        base=mix(base,ink.rgb,ink.a*front*show);
        // Soft ambient contact beneath the fringe, brows, lips and eye sockets.
        vec2 f=vec2(abs(p.x),p.y);
        vec2 hollow=(f-vec2(.051,.008))/vec2(.039,.021);
        float occlusion=.31*smoothstep(.009,.079,f.y)+.23*exp(-dot(hollow,hollow));
        base*=1.-vec3(.37,.94,1.)*occlusion;
        if(abs(p.x)<.035 && p.y<-.056 && p.y>-.112){
          float aa=clamp(.11*(length(dx)+length(dy)),.00016,.0034);
          base=lipsAt(base,p,aa);
        }
        base.g*=1.-.095*brow.w*exp(-dot((f-vec2(.064,-.038))/.028,(f-vec2(.064,-.038))/.028));
      }
      // Project the same directional source through the arched bay window as the floor.
      vec3 sun=normalize(vec3(.17,.355,-1.));
      vec2 q=wp.xy+vec2(.17,.355)*(wp.z+6.35);
      float window=(1.-smoothstep(1.57,2.02,length(vec2(q.x,max(.0,q.y-3.26)))))*smoothstep(.25,.53,q.y);
      vec3 sky=normalize(vec3(0.,2.5,-6.35)-wp);
      vec3 track=normalize(vec3(wp.x<0.?-2.94:2.94,5.27,clamp(floor(wp.z/2.48+.5),-2.,2.)*2.48)-wp);
      float d=dot(N,sun), diffuse=sat(dot(N,sky)*.57+.46);
      float visibility=contact(wp,N);
      float direct=window*smoothstep(-.09,.14,d)*visibility;
      float upLight=sat(dot(N,track));
      float edge=1.-sat(dot(N,V));
      float fresnel=edge*edge;
      vec3 key=vec3(1.,.708,.42);
      vec3 tone=mix(vec3(.39,.31,.46),vec3(.77,.72,.815),N.y*.47+.52);
      tone+=vec3(.21,.197,.188)*upLight + diffuse*vec3(.26,.207,.17);
      tone+=key*direct*(.15+.43*sat(d));
      tone+=vec3(.12,.088,.10)*smoothstep(-.08,.04,d);
      tone=mix(tone,vec3(.63,.45,.49)+tone*.44,skin*.75);
      tone+=vec3(.075,.092,.095)*front;
      // A peach bounce keeps the small shadows beneath the bangs soft.
      tone*=mix(vec3(.71,.58,.63),vec3(1.),visibility);
      vec3 outCol=base*tone;
      float rim=fresnel*(.04+.36*sat(d+.42)*(.36+window)+.09*upLight);
      outCol+=vec3(1.,.73,.51)*rim*(.61+base*.58);
      vec3 h=normalize(sun+V);
      float cone=sat(dot(h,N)), top=sat(dot(N,normalize(track+V)));
      if(strand>.01){
        // Wide, broken satin band with a narrow specular core on the crown.
        float band=abs(N.y-(.31+.23*V.y+.13*dot(sky,V)));
        float satin=.40*exp(-band*band*56.)+.34*(1.-smoothstep(.015,.069,band));
        vec3 silk=(.062+sqrt(base)*.37)*(satin*(.4+.72*upLight)+.54*pow(top,18.));
        outCol+=strand*(silk+key*window*.68*visibility*pow(cone,25.)+.21*rim);
      }else if(metal>.5){
        vec3 env=textureCube(probe,reflect(-V,N)).rgb;
        outCol+=base*(.42*env+.29*fresnel)+vec3(1.,.97,.80)*(1.24*pow(top,48.)+1.45*pow(cone,68.)*window);
      }else if(skin>.5){
        float spec=pow(cone,48.)*window*.11+pow(top,32.)*.080*visibility;
        outCol+=vec3(1.,.83,.73)*spec;
      }else{
        outCol+=.073*pow(top,11.)*(.25+base)+key*.09*window*pow(cone,22.);
        // Roll off the brightest cloth highlights so the collar stays legible.
        vec3 hot=max(outCol-.66,vec3(0.));
        outCol-=hot-hot/(1.+2.55*hot);
      }
      gl_FragColor=vec4(outCol,1.);
    #endif
    #include <colorspace_fragment>
  }`;

export function makeActor(i,{probe,shade},spring=false) {
  const [hair,deep,glint,iris,jacket,trim,pants,shoe,skin]=spring?springPalette:palettes[i];
  const boy=i%2===1;
  const [rin,kai,yuna,haru,sora,rei]=[0,1,2,3,4,5].map(n=>i===n);
  const root=new T.Group(), rig=[], pos=[], colors=[], norms=[], uvs=[], finish=[], flex=[], data=[], indices=[];
  const scale=[.984,1.04,1.004,1.015,.96,1.067][i];
  const height=1.735*scale;
  function bone(parent,x,y,z=0) {
    const b=new T.Object3D();b.position.set(x,y,z);b.idIndex=rig.length;
    if(parent)parent.add(b);
    rig.push(b);return b;
  }
  const body=bone(null,0,0), torso=bone(body,0,.914), head=bone(torso,0,.621,.015), tail=bone(head,0,sora ? .174:.002,-.137);
  // Flex channels 1–3 belong to the hair builder. Clothing and accessories
  // carry their own continuous weights, independent of the skeletal pose.
  const cc=new Map();
  let soft=null;
  const pendulum=(top,length,direction=1)=>((x,y)=>[5,T.MathUtils.smoothstep(top-y,0,length),direction]);
  const scarf=(x,y,z)=>[6,T.MathUtils.smoothstep(.394-y,0,.552),T.MathUtils.clamp((x-.15)/.058,-1,1)];
  const hood=(x,y,z)=>[7,T.MathUtils.smoothstep(-z,.03,.182),x*6];
  const cuff=(x,y,z)=>[7,T.MathUtils.smoothstep(-y,.15,.25),x*14];
  function add(b,geometry,c,outline=.002,strand=0,face=false) {
    if(!cc.has(c))cc.set(c,new T.Color('#'+c));
    const col=cc.get(c), p=geometry.attributes.position, n=geometry.attributes.normal;
    const first=pos.length/3;
    const {weights,channel,lane}=geometry.userData;
    for(let j=0;j<p.count;j++){
      const x=p.getX(j), y=p.getY(j), z=p.getZ(j);
      pos.push(x,y,z);norms.push(n.getX(j),n.getY(j),n.getZ(j));
      const tone=geometry.attributes.tone?.getX(j)??1;
      colors.push(col.r*tone,col.g*tone,col.b*tone);
      finish.push(c===skin?1:c===gold||c==='614131'||c==='69e1e6'?2:0);
      data.push(b.idIndex,outline,strand);
      if(weights)flex.push(channel,weights[j],lane);
      else if(strand<0){
        const hem=rin ? .239:yuna ? .35:.317;
        flex.push(4,T.MathUtils.smoothstep(-y,0,hem*.89),sin(Math.atan2(x,z)*5+.74));
      }else if(soft)flex.push(...soft(x,y,z));
      else flex.push(0,0,0);
      if(face)uvs.push(z<.015?(x>0 ? .999:.001):.5+x/.256,(y+.136)/.256);
      else uvs.push(-1,-1);
    }
    for(const j of geometry.index.array)indices.push(first+j);
  }
  function ball(b,c,x,y,z,w,h,d,rx=0,ry=0,rz=0,ol=.002) {
    const g=new T.SphereGeometry(1,b===head?20:16,b===head?13:10).scale(w,h,d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    add(b,g,c,ol);
  }
  function grid(m,n,point) {
    const a=[],f=[];
    for(let j=0;j<=n;j++)for(let k=0;k<m;k++){
      const k0=j*m+k, k1=j*m+(k+1)%m;
      a.push(...point(j,k*tau/m,k));
      if(j<n)f.push(k0,k1,k0+m,k1,k1+m,k0+m);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setIndex(f);
    g.computeVertexNormals();return g;
  }
  // Profiles run upwards. Rows describe y, half width, depth, optional forward offset and x.
  function loft(b,c,rows,edge=.002,fold=0) {
    if(fold){
      const profile=[rows[0]];
      for(let k=1;k<rows.length;k++){
        const a=rows[k-1],b=rows[k],n=Math.ceil((b[0]-a[0])/.048);
        for(let j=1;j<=n;j++){
          profile.push(a.map((v,h)=>T.MathUtils.lerp(v,b[h]??0,j/n)));
        }
      }
      rows=profile;
    }
    const g=grid(fold?56:26,rows.length-1,(j,a,k)=>{
      const [y,x,d=x,z=0,dx=0]=rows[j], t=k%2?1:1+fold;
      return [x*sin(a)*t+dx,y,z+d*cos(a)*t];
    });
    add(b,g,c,edge,fold?-1:0);
  }
  function line(b,c,pts,r=.004,edge=0){
    add(b,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v=>new V(...v))),pts.length*2,r,6,false),c,edge);
  }
  function hoop(b,c,x,y,z,r,t,sx=1,sy=1,rx=0,ry=0){
    add(b,new T.TorusGeometry(r,t,9,52).scale(sx,sy,1).rotateX(rx).rotateY(ry).translate(x,y,z),c,.0008);
  }
  function star(b,c,x,y,z,r,back=false){
    const g=grid(10,1,(j,a,k)=>{
      const rr=j ? .001:r*(k%2 ? .43:1);
      return [x+sin(a)*rr*(back?1:-1),y+cos(a)*rr,z+(j ? .002:0)*(back?-1:1)];
    });
    add(b,g,c,0);
  }
  // A lock or ribbon is an elliptical swept section with a tapered tip.
  function lock(b,c,pts,w,d=w*.45,axis=[1,0,0],shiny=1) {
    const path=new T.CatmullRomCurve3(pts.map(v=>new V(...v)));
    const m=9, frames=[];
    for(let j=0;j<=m;j++) {
      const t=j/m, dir=path.getTangent(t), z=new V().crossVectors(new V(...axis),dir).normalize(), x=new V().crossVectors(dir,z).normalize();
      frames.push([path.getPoint(t), x, z, (j===m ? .012:pow(1-t, .67))*(.74+sin(t*2.98)*.79)]);
    }
    const g=grid(8,m,(j,a)=>{
      const [p,x,z,s]=frames[j];
      return p.clone().addScaledVector(x,w*s*sin(a)).addScaledVector(z,d*s*cos(a)).toArray();
    });
    if(b===head||b===tail){
      const weights=[], high=pts[0][1], length=high-pts.at(-1)[1];
      if(length>.1){
        for(let j=0;j<=m;j++)
          for(let k=0;k<8;k++)weights.push((j/m)**1.9*min(1,length/.49));
        g.userData={channel:b===head?1:2,weights,lane:Math.sign(pts.at(-1)[0])};
      }
    }
    add(b,g,c,.00145,shiny);
  }

  add(head,sculptFace(grid),skin,.0017,0,true);
  const eyes=makeEyes(root,scale,i,iris,probe,shade);
  for(const s of [-1,1]){
    ball(head,skin,s*.119,-.042,0,.023,.036,.021);
    ball(head,'ed9987',s*.122,-.043,.018,.011,.017,.005,0,0,0,0);
    if(!boy||rei){
      ball(head,gold,s*.127,-.073,.015,.009,.009,.008);
      soft=pendulum(-.074,.061,.27);
      if(yuna||rei)ball(head,yuna?'bd92ff':red,s*.129,-.099,.014,.007,.021,.006);
      soft=null;
    }
  }

  const bow=styleHair({head,tail,hair,deep,glint,trim,i,add,ball,line,star,grid,lock,hoop,spring});
  if(haru){
    for(const s of [-1,1]){
      hoop(head,'614131',.055*s,-.014,.140,.045,.0026,1,.97,0,s*.23);
      line(head,'614131',[[s*.099,-.013,.129],[s*.121,-.011,.084],[s*.135,-.013,0]],.0036);
    }
    line(head,'614131',[[-.012,-.012,.15],[0,-.009,.154],[.012,-.012,.15]],.003);
  }

  const w=boy ? .173:.144;
  loft(torso,skin,[[.354,.07,.064],[.468,.05,.051],[.55,.052,.051]]);
  loft(torso,jacket,[[.009,.144,.098],[.094,w*.83,.087],[.196,w*.91,.103],[.304,w,.114],[.365,w+.023,.091],[.391,w+.008,.088],[.424,.102,.077],[.434,.058,.058]]);
  const inner=yuna?jacket:rei?black:white;
  if(!yuna) {
    loft(torso,inner,[[.042,.057,.022,.081],[.119,.047,.016,.076],[.211,.055,.018,.094],[.308,.066,.021,.104],[.403,.086,.016,.076],[.426,.052,.014,.062]]);
    for(const s of [-1,1]){
      line(torso,rei?gold:boy?black:trim,[[s*.044,.045,.098],[s*.035,.133,.089],[s*.047,.283,.117],[s*.077,.39,.084],[s*.052,.425,.072]],.0045);
      line(torso,rei?gold:inner,[[s*.071,.115,.079],[s*.095,.148,.071],[s*.115,.172,.059]],.006);
    }
  }
  loft(torso,yuna?gold:rei?trim:boy?black:jacket,rei?
    [[.013,.16,.114],[.031,.159,.114],[.053,.15,.109]]:
    [[.013,.148,.099],[.031,.15,.101],[.053,.143,.095]]);
  if(rei){
    hoop(torso,gold,0,.031,.117,.023,.005,1.22,.91);
    ball(torso,black,0,.031,.117,.021,.017,.005);
  }
  if(rin||yuna){
    loft(torso,white,[[.388,.101,.096],[.427,.072,.081],[.45,.059,.061],[.451,.048,.05]]);
    hoop(torso,gold,0,.437,0,.067,.0015,.99,1.12,Math.PI/2);
    for(const s of [-1,1]){
      lock(torso,white,[[.044*s,.428,.071],[.073*s,.391,.099],[.058*s,.323,.128]],.046,.013,[1,0,0],0);
      for(let j=0;j<3;j++)ball(torso,gold,s*.064,.229-j*.058,.104-j*.009,.008,.008,.007);
    }
    soft=pendulum(.342,.095);
    bow(torso,rin?red:black,0,.342,.134,.89);
    soft=null;
    ball(torso,gold,0,.345,.154,.011,.013,.005);
    const low=rin?-.23:-.342;
    loft(torso,yuna?white:pants,[[low-.016,.243,.181],[low+.015,.232,.171]],.001,.046);
    loft(torso,yuna?jacket:pants,[[low,.245,.185],[low+.116,.211,.159],[.017,.147,.101]],.002,.067);
    loft(torso,yuna?trim:'504962',[[low+.016,.243,.184],[low+.025,.24,.182]],.0006,.068);
    if(yuna){
      soft=pendulum(.044,.136,-1);
      bow(torso,black,0,.044,-.109,1.3);
      soft=null;
      for(const s of [-1,1]) {
        star(torso,gold,s*.067,.079,-.082,.015,true);
        star(torso,white,s*.084,.103,-.073,.009,true);
      }
    }
    else{
      star(torso,trim,0,.271,-.116,.074,true);
      star(torso,white,0,.271,-.119,.047,true);
      star(torso,gold,.075,.311,-.098,.026,true);
      star(torso,trim,-.077,.223,-.098,.014,true);
      line(torso,gold,[[-.078,.282,-.099],[-.084,.248,-.099],[-.035,.232,-.117],[.051,.258,-.117],[.091,.293,-.098]],.003);
    }
  }else{
    loft(torso,pants,[[-.082,.13,.085],[-.025,.148,.099],[.013,.143,.095]]);
  }
  if(kai||sora){
    soft=hood;
    ball(torso,jacket,0,.343,-.088,.173,.134,.091);
    ball(torso,jacket,0,.399,-.048,.151,.058,.104);
    hoop(torso,trim,0,.416,-.055,.113,.013,1.19,1.04,Math.PI/2);
    soft=null;
    if(sora){
      loft(torso,white,[[.399,.094,.095],[.421,.086,.091],[.454,.064,.072],[.465,.063,.068],[.465,.049,.052]]);
      hoop(torso,trim,0,.448,0,.068,.0026,1,1.1,Math.PI/2);
      if(spring){
        for(const s of [-1,1]){
          line(torso,gold,[[s*.051,.438,.062],[s*.042,.424,.083],[s*.027,.406,.096],[s*.018,.396,.102],[s*.004,.384,.107]],.00155);
        }
        ball(torso,gold,0,.38,.107,.012,.014,.006);
        ball(torso,'0e8288',0,.38,.111,.008,.010,.005);
        ball(torso,'b2fffd',-.002,.385,.115,.002,.002,.001,0,0,0,0);
      }
      for(const s of [-1,1]){
        line(torso,black,[[s*.074,.423,.019],[s*.09,.371,.102],[s*.059,.21,.125]],.009);
      }
      add(torso,new T.BoxGeometry(.158,.108,.068).translate(0,.19,.152),black,.002);
      add(torso,new T.BoxGeometry(.159,.031,.069).translate(0,.224,.152),white,.001);
      ball(torso,black,0,.188,.185,.053,.053,.045);
      hoop(torso,'69e1e6',0,.188,.218,.034,.005);
      ball(torso,'204a64',0,.188,.222,.029,.029,.01);
      ball(torso,white,-.008,.197,.232,.007,.007,.003);
      add(torso,new T.BoxGeometry(.034,.011,.021).translate(-.047,.248,.151),black,.001);
    }
    soft=pendulum(.411,.168);
    for(const s of [-1,1]){
      line(torso,white,[[.061*s,.409,.09],[.056*s,.341,.121],[.061*s,.269,.135]],.005);
      ball(torso,black,.061*s,.263,.134,.007,.014,.008);
    }
    soft=hood;
    if(kai) {
      for(let j=-3;j<=3;j++){
        const h=[.039,.016,.028,.008][abs(j)], z=-.183+.00067*j*j;
        line(torso,trim,[[j*.018,.34-h,z+.002],[j*.018,.34,z],[j*.018,.34+h,z+.002]],.0058);
      }
      soft=null;
      hoop(torso,black,0,.423,-.007,.108,.019,1,1,.5*Math.PI);
      for(const s of [-1,1]){
        ball(torso,black,.093*s,.394,.093,.048,.055,.039);
        hoop(torso,trim,s*.093,.394,.129,.025,.005);
      }
    }
  }
  soft=null;
  if(rei) {
    loft(torso,jacket,[[-.317,.226,.187,-.006],[-.124,.188,.153,-.003],[.04,.145,.097]],.002,.001);
    loft(torso,gold,[[-.306,.226,.188,-.006],[-.297,.225,.187,-.006]],.001,.001);
    for(const s of [-1,1]){
      add(torso,new T.TubeGeometry(new T.CatmullRomCurve3([new V(s*.085,-.306,.164),new V(s*.063,-.13,.144),new V(s*.047,.014,.099)]),10,.004,6,false),gold,0,-1);
    }
    for(let j=0;j<3;j++) ball(torso,j===0?'9d1731':red,0,.392+j*.031,.006,.139-.012*j,.041,.114,0,0,.076*(j-1));
    soft=scarf;
    for(const s of [-1,1])lock(torso,red,[[.088,.423,-.05],[.114,.318,-.129],[.15+.026*s,.117,-.167],[.148+.06*s,-.148,-.224]],.046,.017,[1,0,0],0);
  }
  soft=null;
  if(haru) {
    line(torso,'8e5334',[[-.156,.39,-.05],[-.071,.304,-.116],[.043,.201,-.101],[.133,.113,-.041],[.149,.089,.046]],.021);
    hoop(torso,black,0,.421,0,.081,.017,1.19,1.1,Math.PI/2);
    line(torso,'8e5334',[[-.155,.394,.051],[-.066,.301,.12],[.046,.199,.112],[.152,.107,.061]],.02);
    ball(torso,'8f513b',.128,.072,.089,.077,.063,.044);
    ball(torso,gold,.127,.083,.133,.014,.012,.005);
  }

  const limbs=[];
  for(const s of [-1,1]) {
    const arm=bone(torso,(w+.018)*s,.346), elbow=bone(arm,0,-.259), thigh=bone(body,.078*s,.87), shin=bone(thigh,0,-.414), foot=bone(shin,0,-.383);
    const wrist=bone(elbow,0,-.259);
    limbs.push({arm,elbow,wrist,thigh,shin,foot,s});
    ball(arm,jacket,0,-.026,0,.074,.081,.076);
    loft(arm,jacket,[[-.288,.058],[-.255,.069],[-.19,.066],[-.071,.075],[-.04,.074],[.012,.056]]);
    loft(arm,trim,[[-.153,.071],[-.127,.072]]);
    ball(arm,rei?red:boy?black:trim,.067*s,-.085,0,.013,.034,.034);
    ball(arm,gold,.078*s,-.084,0,.007,.017,.017);
    ball(elbow,jacket,0,0,0,.067,.061,.067);
    soft=cuff;
    loft(elbow,jacket,[[-.234,.048],[-.194,.068],[-.154,.063],[-.055,.067],[0,.064]]);
    loft(elbow,haru?black:yuna?white:jacket,[[-.25,.049],[-.235,.055],[-.209,.059]]);
    loft(elbow,trim,[[-.242,.054],[-.234,.057]]);
    soft=null;
    ball(wrist,skin,0,-.023,0,.028,.049,.041);
    for(let k=0;k<4;k++){
      const h=[.028,.034,.036,.033][k];
      ball(wrist,skin,-.005*s,-.038-h*.77,-.029+.019*k,.012,h,.0106,.13-.07*k,0,-.22*s,.00056);
    }
    ball(wrist,skin,-.019*s,-.028,.032,.0135,.033,.016,-.55,0,-.18*s,.0008);
    const leg=rin?skin:pants;
    const width=boy ? .075:.068;
    const covered=rin||yuna||rei;
    const legProfile=[[-.442,width*.66],[-.36,width*.73],[-.231,width*.88]];
    // Taper the hidden upper thigh so a high knee can move under the coat.
    if(covered)legProfile.push([-.167,width*.80,width*.78],[-.108,width*.34,width*.36],[-.087,.005,.005]);
    else legProfile.push([-.11,width*1.08,width*1.17],[.021,width,width*1.07]);
    loft(thigh,leg,legProfile);
    if(sora){
      loft(thigh,black,[[-.176,.085,.096],[-.052,.084,.097],[.034,.075,.088]]);
      loft(thigh,white,[[-.164,.087,.097],[-.152,.086,.098]]);
    }
    ball(shin,leg,0,0,0,.05,.052,.051);
    const sock=rin?'2e2a46':leg;
    loft(shin,sock,[[-.394,.034],[-.28,boy ? .052:.04],[-.13,boy ? .061:.056],[-.084,.054],[0,.05]]);
    if(rin)loft(shin,skin,[[-.097,.057],[-.053,.054],[.007,.051]]);
    if(rin||sora)loft(shin,white,[[-.128,.059],[-.116,.058]]);
    if(rei||yuna)loft(shin,shoe,[[-.39,.044],[-.204,.061],[-.193,.059]]);
    ball(foot,shoe,0,.001,.01,.049,.061,.071);
    ball(foot,shoe,0,-.023,.048,.056,.046,.111,-.08);
    loft(foot,rei||yuna?black:white,[[-.072,.0001,.0001,.048],[-.072,.052,.114,.048],[-.055,.056,.117,.048],[-.045,.054,.113,.048]]);
    if(!rei&&!yuna) for(let k=0;k<3;k++)line(foot,white,[[-.032,.016-.006*k,.053+.018*k],[0,.024-.006*k,.055+.018*k],[.032,.016-.006*k,.053+.018*k]],.0045);
  }
  const geometry=new T.BufferGeometry();
  for(const [key,vals,size] of [['position',pos,3],['normal',norms,3],['color',colors,3],['rig',data,3],['finish',finish,1],['flex',flex,3],['uv',uvs,2]])geometry.setAttribute(key,new T.Float32BufferAttribute(vals,size));
  geometry.setIndex(indices);
  geometry.boundingSphere=new T.Sphere(new V(0,.89,0),1.12);
  const pose=rig.map(b=>b.matrixWorld);
  while(pose.length<20)pose.push(new T.Matrix4());
  const uniforms={...shade,stride:{value:0},pose:{value:pose},probe:{value:probe},atlas:{value:expressionAtlas(deep,boy)},
    hairFlow:{value:new T.Vector4()},clothFlow:{value:new T.Vector4()},
    lips:{value:new T.Vector4(0,0,0,0)},brow:{value:new T.Vector4()}};
  for(const edge of [false,true]){
    const mat=new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms,defines:edge?{EDGE:1}:{},side:edge?T.BackSide:T.FrontSide});
    const mesh=new T.Mesh(geometry,mat);mesh.scale.setScalar(scale);root.add(mesh);
  }
  const update=makeMotion({root,body,torso,head,tail,limbs,eyes,uniforms,i,springLook:spring});
  update(0);
  function headPoint(){
    const center=new V(0,-.011,.107).applyMatrix4(head.matrixWorld).multiplyScalar(scale);
    return root.localToWorld(center);
  }
  return {root,height,update,headPoint};
}
