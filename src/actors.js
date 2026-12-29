// Original cast. Rigid, articulated cel meshes, each with its own painted expression atlas.
// Joint transforms are shared between the shaded pass and the inverted outline shell.
import * as T from 'three';

const tau = Math.PI * 2, V = T.Vector3, {sin, cos, abs, pow, min, max} = Math;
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

function expressionAtlas(iris, hair, boy, idx) {
  const c=document.createElement('canvas');
  c.width=512; c.height=1536;
  const p=c.getContext('2d');
  p.lineCap=p.lineJoin='round';
  const ink='#351e37';
  function shape(d,color,w=0) {
    const q=new Path2D(d);
    if(w){p.strokeStyle=color;p.lineWidth=w;p.stroke(q)}
    else {p.fillStyle=color;p.fill(q)}
  }
  function spot(x,y,w,h,col) {
    p.beginPath();p.ellipse(x,y,w,h,0,0,tau);p.fillStyle=col;p.fill();
  }
  for(let f=0;f<3;f++) {
    p.save();p.translate(256,512*f);
    for(const s of [-1,1]){
      p.save();p.scale(s,1);
      const shade=p.createRadialGradient(145,327,0,145,327,70);
      shade.addColorStop(0,boy?'rgba(251,91,97,.21)':'rgba(251,91,97,.39)');shade.addColorStop(1,'rgba(248,122,123,0)');
      spot(145,327,70,50,shade);
      for(let j=0;j<3;j++) shape('M'+(119+j*15)+' 342l6 -11','#c9676d80',2);
      p.translate(98,274);
      if(boy){p.scale(1,.70);p.rotate(-.115)}
      const eye='M-65 8 Q-30 -69 53 -34 Q70 -30 63 -7 Q50 46 -14 43 Q-52 40 -65 8Z';
      if(f!==1){
        p.save();p.clip(new Path2D(eye));
        spot(0,0,94,81,'#fffdf9');
        const g=p.createLinearGradient(0,-25,0,51);
        g.addColorStop(0,'#20162f');g.addColorStop(.65,'#'+iris);g.addColorStop(1,'#ffefcd');
        const r=boy?39:43;
        spot(-7,-4,r+5,55,ink); spot(-7,-4,r,51,g);
        spot(-7,-7,18,34,ink);
        shape('M-75 -8 Q-5 -48 68 -8L80 -50L-60 -80Z','#2c234c40');
        spot(-7+s*18,-17,12,13,'white'); spot(-6-s*20,18,6,6,'#fff9da');
        spot(-5,33,9,3,'#ffeba7');
        p.restore();
        shape('M-66 12 Q-43 -60 37 -48 Q55 -42 78 -53 L66 -38 L88 -39 L66 -17 Q67 6 50 21 Q71 -28 22 -33 Q-37 -40 -66 12Z',ink);
        shape('M19 40 Q38 36 46 29',ink,3.5);
        shape('M-51 -32 Q-19 -69 31 -58','#a75855aa',3);
      }else shape('M-63 15 Q-11 -34 59 2 L79 -8 L60 14 Q-7 -17 -63 23Z',ink);
      shape(boy?'M-62 -83 Q-26 -105 16 -109L69 -97 Q21 -105 -51 -72Z':
        'M-61 -73 Q-18 -107 59 -82 Q14 -91 -60 -64Z','#'+hair);
      p.restore();
    }
    shape('M-1 336 l-5 10 l7 3','#c87465',3.5);
    if(!f)shape(idx===5?'M-25 410 Q0 406 21 410':'M-30 406 Q0 424 30 404','#8f4246',5);
    else{
      p.save();p.translate(0,409);p.scale(f===1?1:.65, f===1?1:.9);
      shape('M-33 -7 Q0 -13 33 -7 Q8 39 -18 17Z','#702739');
      shape('M-16 11 Q0 4 19 10 Q2 32 -16 11','#f9908b');
      if(f===1)shape('M-30 -7 Q0 -11 30 -7L25 -1H-24Z','white');
      p.restore();
    }
    p.restore();
  }
  const tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  return tex;
}

const vert=`
  attribute vec3 color;
  attribute vec3 rig;
  uniform float stride;
  uniform mat4 pose[20];
  varying vec3 tint, n;
  varying vec2 face;
  varying float strand;
  void main(){
    mat4 m = modelViewMatrix * pose[int(rig.x)];
    vec3 pt=position;
    if(rig.z<-.5)pt.z *= 1.+stride*clamp((.025-pt.y)*3.45,0.,1.);
    vec4 eye = m * vec4(pt,1.);
    n = normalize(mat3(m)*normal);
    #ifdef EDGE
      eye.xyz += n * rig.y * clamp(-eye.z*.29,1.,2.5);
    #endif
    gl_Position = projectionMatrix * eye;
    tint = color; face = uv; strand=max(0.,rig.z);
  }`;
const frag=`
  varying vec3 tint,n;
  varying vec2 face;
  varying float strand;
  uniform sampler2D atlas;
  uniform vec2 expression;
  void main(){
    #ifdef EDGE
      gl_FragColor=vec4(.017,.011,.032,1.);
    #else
      vec3 N=normalize(n);
      float d=dot(N,normalize(vec3(-.48,.77,.45)));
      float isFace=step(-.01,face.x);
      vec3 base=tint;
      // Derivatives before frame selection avoid a seam between the eye and mouth tiles.
      vec2 dx=dFdx(face)*vec2(1.,.333333), dy=dFdy(face)*vec2(1.,.333333);
      if (isFace>.5){
        vec2 uv=face;
        float frame=uv.y<.267?expression.y:expression.x;
        uv.y=(uv.y+2.-frame)/3.;
        vec4 ink=textureGrad(atlas,uv,dx,dy);
        base=mix(base,ink.rgb,ink.a);
      }
      float light=smoothstep(-.055,.045,d+isFace*.36);
      vec3 tone=mix(vec3(.57,.49,.68),vec3(1.,.977,1.),light);
      tone+=.09*smoothstep(.63,.72,d);
      float rim=(1.-smoothstep(.08,.30,N.z))*smoothstep(.1,.66,N.y);
      vec3 outCol=base*tone+vec3(.29,.25,.19)*rim;
      float streak=1.-smoothstep(.02,.085,abs(N.y-.38));
      outCol+=strand*streak*light*(.055+base*.20);
      gl_FragColor=vec4(outCol,1.);
    #endif
    #include <colorspace_fragment>
  }`;

export function makeActor(i) {
  const [hair,deep,glint,iris,jacket,trim,pants,shoe,skin]=palettes[i];
  const boy=i%2===1;
  const [rin,kai,yuna,haru,sora,rei]=[0,1,2,3,4,5].map(n=>i===n);
  const root=new T.Group(), rig=[], pos=[], colors=[], norms=[], uvs=[], data=[], indices=[];
  const scale=[.984,1.04,1.004,1.015,.96,1.067][i];
  const height=1.735*scale;
  function bone(parent,x,y,z=0) {
    const b=new T.Object3D();b.position.set(x,y,z);b.idIndex=rig.length;
    if(parent)parent.add(b);
    rig.push(b);return b;
  }
  const body=bone(null,0,0), torso=bone(body,0,.914), head=bone(torso,0,.621,.015), tail=bone(head,0,sora ? .174:.002,-.137);
  const cc=new Map();
  function add(b,geometry,c,outline=.002,strand=0,face=false) {
    if(!cc.has(c))cc.set(c,new T.Color('#'+c));
    const col=cc.get(c), p=geometry.attributes.position, n=geometry.attributes.normal;
    const first=pos.length/3;
    for(let j=0;j<p.count;j++){
      const x=p.getX(j), y=p.getY(j), z=p.getZ(j);
      pos.push(x,y,z);norms.push(n.getX(j),n.getY(j),n.getZ(j));
      colors.push(col.r,col.g,col.b);
      data.push(b.idIndex,outline,strand);
      if(face)uvs.push(z<.015?(x>0 ? .999:.001):.5+x/.256,(y+.136)/.256);
      else uvs.push(-1,-1);
    }
    for(const j of geometry.index.array)indices.push(first+j);
  }
  function ball(b,c,x,y,z,w,h,d,rx=0,ry=0,rz=0,ol=.002) {
    const g=new T.SphereGeometry(1,14,9).scale(w,h,d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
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
    const g=grid(fold?56:16,rows.length-1,(j,a,k)=>{
      const [y,x,d=x,z=0,dx=0]=rows[j], t=k%2?1:1+fold;
      return [x*sin(a)*t+dx,y,z+d*cos(a)*t];
    });
    add(b,g,c,edge,fold?-1:0);
  }
  function line(b,c,pts,r=.004,edge=0){
    add(b,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v=>new V(...v))),pts.length*2,r,6,false),c,edge);
  }
  function hoop(b,c,x,y,z,r,t,sx=1,sy=1,rx=0,ry=0){
    add(b,new T.TorusGeometry(r,t,6,28).scale(sx,sy,1).rotateX(rx).rotateY(ry).translate(x,y,z),c,.0008);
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
    add(b,g,c,.00145,shiny);
  }

  // Chin, cheeks, temples and crown. Flattening the front keeps the eye design legible at 3/4 view.
  const rings=[[-.134,.004,.006,.062],[-.123,.034,.037,.044],[-.099,.072,.075,.025],[-.071,.099,.099,.012],[-.041,.115,.114,.003],[0,.120,.120,0],[.04,.123,.12,-.004],[.081,.107,.105,-.006],[.113,.07,.072,-.006],[.119,.005,.005,0]];
  add(head,grid(40,rings.length-1,(j,a)=>{
    const [y,x,d,z]=rings[j], front=cos(a);
    return [x*sin(a),y,z+d*(front>0?pow(front,.62):front)];
  }),skin,.0019,0,true);
  for(const s of [-1,1]){
    ball(head,skin,s*.119,-.042,0,.023,.036,.021);
    ball(head,'ed9987',s*.122,-.043,.018,.011,.017,.005,0,0,0,0);
    if(!boy||rei){
      ball(head,gold,s*.127,-.073,.015,.009,.009,.008);
      if(yuna||rei)ball(head,yuna?'bd92ff':red,s*.129,-.099,.014,.007,.021,.006);
    }
  }

  // Cut-away hair cap with a high hairline and nape.
  const cap=grid(36,12,(j,a)=>{
    const n=cos(a), cut=1.23+(haru||kai||sora?1.02:1.39)*(1-T.MathUtils.smoothstep(n,.23,.77));
    const v=(1-j/12)*cut+.012;
    return [.15*sin(v)*sin(a),.01+.171*cos(v),-.01+.155*sin(v)*cos(a)];
  });
  add(head,cap,hair,.0023,1);
  // Layered rear sections and sideburns.
  for(let j=-6;j<=6;j++){
    const a=j*.258, sn=sin(a), cs=-cos(a), len=rin ? .208:yuna ? .50:rei ? .174:sora ? .155:.151,
      tip=len*(.88+.12*cos(j*4.3)), r=(sora ? .105:rin ? .151:yuna ? .179:.142)+.013*cos(j*4);
    lock(head,(j+2)%4===0?deep:hair,
      [[.038*sn,.138,.049*cs],[.122*sn,.089,.129*cs-.012],[.145*sn,-.015,.154*cs-.013],[(r+(yuna ? .019:.005))*sn,-tip*.66,r*cs-(yuna ? .041:.018)],[r*sn+(yuna ? .025:0),-tip,r*cs-(yuna ? .051:.016)]],yuna ? .067:.044,.025,[cos(a),0,sin(a)]);
  }
  for(const s of [-1,1]) {
    const len=rin ? .202:yuna ? .242:rei ? .15:sora ? .139:.08;
    for(let j=0;j<3;j++) lock(head,j===2?deep:hair,
      [[.057*s,.132,.076],[.119*s,.067,.090-j*.023],[.132*s,-.018,.065-j*.022],[s*(j===2 ? .162:boy ? .131:.11+j*.015),-len+j*.026,.095-j*.042]],
      .028,.017,[.43,0,-s]);
  }
  const ends=[
    [[-.118,-.022],[-.093,.012],[-.047,.019],[-.016,.008],[.03,.022],[.077,.008],[.119,-.039]],
    [[-.139,.005],[-.1,-.026],[-.066,.018],[-.034,-.011],[.018,-.037],[.073,.013],[.12,-.008]],
    [[-.123,-.052],[-.097,.01],[-.069,.016],[-.031,.001],[.032,.021],[.078,.008],[.117,-.046]],
    [[-.126,-.017],[-.082,.015],[-.043,.039],[.01,.002],[.054,.025],[.09,.01],[.125,-.005]],
    [[-.119,-.055],[-.09,-.002],[-.055,.026],[-.002,.012],[.042,.003],[.073,.021],[.122,-.035]],
    [[-.126,-.062],[-.105,-.015],[-.067,.023],[-.032,.029],[.023,-.028],[.081,.003],[.117,-.042]]
  ][i];
  ends.forEach(([x,y],j)=>{
    const side=x/.13, tilt=(kai ? .021:sora?-.025:rei ? .033:.008)*(j<4?1:-1), z=.15-.069*side*side;
    lock(head,hair,[[tilt,.151,.046],[x*.49+tilt,.117,z*.89],[x*.79+tilt,.063,z+.004+j%2*.005],[x,y,z-.017]],
      j===3 ? .041:.034,.017,[1,0,-side]);
    if(j%2===1)lock(head,glint,[[x*.59+tilt,.109,z*.95+.016],[x*.70+tilt,.089,z+.021],[x*.82+tilt,.069,z+.022]],.004,.001,[1,0,-side],0);
  });
  if(kai||haru){
    for(let j=-4;j<=4;j++){
      const s=j<0?-1:1,a=abs(j);
      lock(head,j%3?hair:deep,[[.011*j,.093,.01],[.035*j,.149-.016*a,.034*cos(j)],[s*(.077+a*.024),.196-.043*a+.024*sin(j*18),-.042-.018*sin(j)]],.041,.029,[0,0,1]);
    }
  }else if(!rei){
    line(head,hair,[[.006,.169,0],[.032,.207,.009],[.071,.21,.02],[.089,.188,.026]],.0045);
  }
  if(rin){
    star(head,gold,-.12,.036,.12,.035);
    star(head,white,-.12,.036,.124,.016);
    line(head,'c42b53',[[-.13,.01,.097],[-.115,.005,.108],[-.099,0,.122]],.005);
    line(head,'c42b53',[[-.129,-.002,.097],[-.115,-.007,.107],[-.099,-.012,.121]],.004);
  }
  function bow(b,c,x,y,z,k){
    for(const s of [-1,1]){
      ball(b,c,x+s*.043*k,y+.008*k,z,.045*k,.03*k,.017*k,0,0,s*.32);
      lock(b,c,[[x,y,z],[x+s*.027*k,y-.042*k,z],[x+s*.05*k,y-.094*k,z+.01*k]],.017*k,.006*k,[1,0,0],0);
    }
    ball(b,c,x,y,z+.006*k,.018*k,.02*k,.02*k);
  }
  if(yuna){
    bow(head,black,0,.102,-.175,1.57);
    for(const s of [-1,1])lock(head,black,[[0,.102,-.177],[.051*s,.03,-.202],[.085*s,-.127,-.232],[.071*s,-.263,-.242]],.026,.008,[1,0,0],0);
  }
  if(rei||sora) {
    ball(tail,trim,0,0,0,.052,.04,.048);
    for(let j=-2;j<=2;j++){
      const h=sora ? .524:.445;
      lock(tail,j===-1?deep:hair,[[0,.003,0],[j*.021,sora ? .035:-.09,-.086],[j*.039,-.22,-.135+j*.012],[j*.029+.056,-h+.029*abs(j),-.097]],sora ? .044:.029,.035);
    }
  }
  if(haru){
    for(const s of [-1,1]){
      hoop(head,'614131',.055*s,-.017,.129,.045,.0035,1,.97,0,s*.23);
      line(head,'614131',[[s*.099,-.013,.118],[s*.121,-.011,.084],[s*.135,-.013,0]],.0036);
    }
    line(head,'614131',[[-.012,-.012,.142],[0,-.009,.146],[.012,-.012,.142]],.003);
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
    loft(torso,white,[[.388,.091,.092],[.427,.072,.078],[.45,.059,.061]]);
    for(const s of [-1,1]){
      lock(torso,white,[[.044*s,.428,.071],[.073*s,.391,.099],[.058*s,.323,.128]],.046,.013,[1,0,0],0);
      for(let j=0;j<3;j++)ball(torso,gold,s*.064,.229-j*.058,.104-j*.009,.008,.008,.007);
    }
    bow(torso,rin?red:black,0,.342,.134,.89);
    ball(torso,gold,0,.345,.154,.011,.013,.005);
    const low=rin?-.23:-.342;
    loft(torso,yuna?white:pants,[[low-.016,.243,.181],[low+.015,.232,.171]],.001,.046);
    loft(torso,yuna?jacket:pants,[[low,.245,.185],[low+.116,.211,.159],[.017,.147,.101]],.002,.067);
    loft(torso,yuna?trim:'504962',[[low+.016,.243,.184],[low+.025,.24,.182]],.0006,.068);
    if(yuna){
      bow(torso,black,0,.044,-.109,1.3);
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
    ball(torso,jacket,0,.343,-.088,.173,.134,.091);
    ball(torso,jacket,0,.399,-.048,.151,.058,.104);
    hoop(torso,trim,0,.416,-.055,.113,.013,1.19,1.04,Math.PI/2);
    if(sora){
      loft(torso,white,[[.403,.073,.082],[.436,.057,.061]]);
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
    for(const s of [-1,1]){
      line(torso,white,[[.061*s,.409,.09],[.056*s,.341,.121],[.061*s,.269,.135]],.005);
      ball(torso,black,.061*s,.263,.134,.007,.014,.008);
    }
    if(kai) {
      for(let j=-3;j<=3;j++){
        const h=[.039,.016,.028,.008][abs(j)], z=-.183+.00067*j*j;
        line(torso,trim,[[j*.018,.34-h,z+.002],[j*.018,.34,z],[j*.018,.34+h,z+.002]],.0058);
      }
      hoop(torso,black,0,.423,-.007,.108,.019,1,1,.5*Math.PI);
      for(const s of [-1,1]){
        ball(torso,black,.093*s,.394,.093,.048,.055,.039);
        hoop(torso,trim,s*.093,.394,.129,.025,.005);
      }
    }
  }
  if(rei) {
    loft(torso,jacket,[[-.317,.226,.187,-.006],[-.124,.188,.153,-.003],[.04,.145,.097]],.002,.001);
    loft(torso,gold,[[-.306,.226,.188,-.006],[-.297,.225,.187,-.006]],.001,.001);
    for(const s of [-1,1]){
      add(torso,new T.TubeGeometry(new T.CatmullRomCurve3([new V(s*.085,-.306,.164),new V(s*.063,-.13,.144),new V(s*.047,.014,.099)]),10,.004,6,false),gold,0,-1);
    }
    for(let j=0;j<3;j++) ball(torso,j===0?'9d1731':red,0,.392+j*.031,.006,.139-.012*j,.041,.114,0,0,.076*(j-1));
    for(const s of [-1,1])lock(torso,red,[[.088,.423,-.05],[.114,.318,-.129],[.15+.026*s,.117,-.167],[.148+.06*s,-.148,-.224]],.046,.017,[1,0,0],0);
  }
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
    limbs.push({arm,elbow,thigh,shin,foot,s});
    ball(arm,jacket,0,-.026,0,.074,.081,.076);
    loft(arm,jacket,[[-.288,.058],[-.255,.069],[-.19,.066],[-.071,.075],[-.04,.074],[.012,.056]]);
    loft(arm,trim,[[-.153,.071],[-.127,.072]]);
    ball(arm,rei?red:boy?black:trim,.067*s,-.085,0,.013,.034,.034);
    ball(arm,gold,.078*s,-.084,0,.007,.017,.017);
    ball(elbow,jacket,0,0,0,.067,.061,.067);
    loft(elbow,jacket,[[-.234,.048],[-.194,.068],[-.154,.063],[-.055,.067],[0,.064]]);
    loft(elbow,haru?black:yuna?white:jacket,[[-.25,.049],[-.235,.055],[-.209,.059]]);
    loft(elbow,trim,[[-.242,.054],[-.234,.057]]);
    ball(elbow,skin,0,-.282,0,.033,.055,.044);
    for(let k=0;k<4;k++)ball(elbow,skin,0,-.319,-.027+.018*k,.018,.037-k%3*.003,.012,0,0,.25*s,.001);
    ball(elbow,skin,-.017*s,-.288,.034,.016,.034,.019,-.36);
    const leg=rin?skin:pants;
    const width=boy ? .075:.068;
    loft(thigh,leg,[[-.442,width*.66],[-.36,width*.73],[-.231,width*.88],[-.11,width*1.08,width*1.17],[.021,width,width*1.07]]);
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
    loft(foot,rei||yuna?black:white,[[-.072,.052,.114,.048],[-.055,.056,.117,.048],[-.045,.054,.113,.048]]);
    if(!rei&&!yuna) for(let k=0;k<3;k++)line(foot,white,[[-.032,.016-.006*k,.053+.018*k],[0,.024-.006*k,.055+.018*k],[.032,.016-.006*k,.053+.018*k]],.0045);
  }
  const geometry=new T.BufferGeometry();
  for(const [key,vals,size] of [['position',pos,3],['normal',norms,3],['color',colors,3],['rig',data,3],['uv',uvs,2]])geometry.setAttribute(key,new T.Float32BufferAttribute(vals,size));
  geometry.setIndex(indices);
  geometry.boundingSphere=new T.Sphere(new V(0,.89,0),1.12);
  const pose=rig.map(b=>b.matrixWorld);
  while(pose.length<20)pose.push(new T.Matrix4());
  const face=new T.Vector2();
  const uniforms={stride:{value:0},pose:{value:pose},atlas:{value:expressionAtlas(iris,deep,boy,i)},expression:{value:face}};
  for(const edge of [false,true]){
    const mat=new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms,defines:edge?{EDGE:1}:{},side:edge?T.BackSide:T.FrontSide});
    const mesh=new T.Mesh(geometry,mat);mesh.scale.setScalar(scale);root.add(mesh);
  }
  let last=-1, phase=0, move=0, wave=0, talk=0;
  function update(time,speed=0,talking=false,gesture=false){
    const dt=last<0?1/60:max(0,min(.1,time-last));last=time;
    const t=time+i*1.77;
    move+=(min(1,abs(speed)/1.45)-move)*(1-Math.exp(-dt*14));
    wave+=((gesture?1:0)-wave)*(1-Math.exp(-dt*6));
    talk+=((talking?1:0)-talk)*(1-Math.exp(-dt*9));
    phase+=dt*min(14,abs(speed)*3.34+1.6);
    const idle=1-move, sway=sin(t*1.65), breath=sin(t*2.7);
    face.set((t%3.85)<.113?1:0,talking?[0,1,2,1,0,2,1,2,0,1][Math.floor(t*10)%10]:0);
    uniforms.stride.value=move*(.30+.32*abs(sin(phase)))*(rin ? .86:1.11);
    body.position.y=move*(-.026-.033*cos(2*phase))+.002*breath*idle;
    body.rotation.y=.094*move*sin(phase);
    torso.rotation.set(.044*move+.008*breath,-.207*move*sin(phase)+.043*sway*idle+.12*wave,.019*sway*idle-.028*move*sin(phase));
    head.rotation.set(-.022+.026*breath*idle+.048*talk*sin(6*t),.082*move*sin(phase)+.115*sin(t*.97)*idle,.03*idle*cos(1.1*t)+.056*wave);
    tail.rotation.set(.081*breath+.095*move*cos(phase*2),0,-.09*sway+.23*move*sin(phase));
    for(const {arm,elbow,thigh,shin,foot,s} of limbs) {
      const swing=s*sin(phase), lift=max(0,s*cos(phase)), raised=s<0?wave:0;
      const knee=move*(.11+lift*.71);
      thigh.rotation.x=-.39*swing*move-.42*knee;
      shin.rotation.x=knee;
      foot.rotation.x=-thigh.rotation.x-knee+.18*move*lift;
      arm.rotation.set(.042+.36*swing*move-.42*raised-.075*talk,0,s*((yuna||rin ? .181:.142)+.024*sway+.10*move+.061*talk+.53*raised));
      elbow.rotation.set(-.168-.036*breath-.27*move-.24*talk*(1+s*sin(4*t))-1.34*raised,-s*.058,s*(.035+.11*talk+.57*raised+.25*raised*sin(t*9)));
    }
    body.updateMatrixWorld(true);
  }
  update(0);
  return {root,height,update};
}
