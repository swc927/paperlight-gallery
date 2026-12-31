// Concert grand, built at stage scale. Keyboard faces +Z, middle of keybed at Z=0.
// These six small reflection cards place warm footlights, velvet and cool skylights
// in the lacquer. Reflections shift as the viewer moves.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries,toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';

function lightCards(){
  const n=128;
  const faces=Array.from({length:6},(_,face)=>{
    const buffer=new Uint8Array(n*n*4);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const x=(i+.5)/n,y=(j+.5)/n,u=Math.abs(x-.5);
      let r=24,g=27,b=43;
      if(face===2){
        const fan=Math.abs(Math.sin(Math.atan2(y-.5,x-.5)*8));
        const light=Math.exp(-24*(u*u+(y-.5)**2));
        r=36+146*light;g=48+152*light;b=59+165*light;
        if(fan<.052){r+=24;g+=16;b+=12}
      }else if(face===3){
        r=51;g=29;b=26;
      }else{
        const band=Math.abs(y-.59),fold=Math.cos((x+.02)*Math.PI*12);
        const beam=Math.exp(-32*(x-.56)**2)*Math.max(0,1-y*1.7);
        r+=38+fold*15+60*beam;g+=7+98*beam;b+=5+140*beam;
        const line=Math.min(band,Math.abs(y-.29),u,Math.abs(u-.33));
        const warmth=.86*Math.exp(-1100*line*line)*Math.max(0,1-y*y*1.9);
        r+=warmth*128;g+=warmth*107;b+=warmth*76;
        if(y>.69){r=48;g=34;b=35}
        const rail=Math.exp(-3400*(y-.73)**2);
        r+=190*rail;g+=128*rail;b+=72*rail;
      }
      buffer.set([r,g,b,255],(j*n+i)*4);
    }
    return new T.DataTexture(buffer,n,n);
  });
  const cube=new T.CubeTexture(faces);
  cube.colorSpace=T.SRGBColorSpace;cube.needsUpdate=true;
  return cube;
}

export function makePiano(){
  const root=new T.Group();root.name='Recital • concert grand';
  const PI=Math.PI,V=(...xyz)=>new T.Vector3(...xyz);
  const black=0x141428,gold=0xf3bf63,brass=0xa55c23,cream=0xfff2d5,ruby=0x941d34;
  const parts=[[],[],[]]; // lacquer / satin metal / matte
  function add(geometry,color,finish=0,lid=false){
    if(lid)geometry.translate(1.3,-1.438,0).rotateZ(.403).translate(-1.3,1.438,0);
    const geo=geometry.index?geometry.toNonIndexed():geometry;
    geo.deleteAttribute('uv');
    const count=geo.attributes.position.count,paint=new T.Color(color);
    const colors=new Float32Array(count*3);
    for(let i=0;i<count;i++)paint.toArray(colors,3*i);
    geo.setAttribute('color',new T.BufferAttribute(colors,3));
    parts[finish].push(geo);
  }
  function box(x,y,z,w,h,d,c=black,finish=0,r=0,tilt=0){
    const shape=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d);
    add(shape.rotateX(tilt).translate(x,y,z),c,finish);
  }
  function strut(a,b,r,c=gold,end=r,segments=10,finish=1){
    const dir=V(...b).sub(V(...a)),len=dir.length();
    const rotation=new T.Quaternion().setFromUnitVectors(V(0,1,0),dir.normalize());
    const mid=V(...a).lerp(V(...b),.5);
    add(new T.CylinderGeometry(end,r,len,segments).applyQuaternion(rotation)
      .translate(...mid.toArray()),c,finish);
  }
  function oval(x,y,z,w,h,d,c,finish=1){
    add(new T.SphereGeometry(1,12,6).scale(w,h,d).translate(x,y,z),c,finish);
  }
  // A continuous bent rim. Its inner and outer rails share the same silhouette.
  const outline=new T.Shape().moveTo(-1.30,.38).lineTo(1.3,.38).lineTo(1.3,.64)
    .bezierCurveTo(1.3,1.43,.61,1.12,.24,1.79)
    .bezierCurveTo(-.07,2.42,-.16,2.39,-.69,2.39)
    .bezierCurveTo(-1.13,2.39,-1.30,2.16,-1.30,1.91).lineTo(-1.30,.38);
  function points(scale){
    return outline.getPoints(14).map(p=>new T.Vector2(p.x*scale,1.33+(p.y-1.33)*scale));
  }
  function shell(y,h,c,outer=1,inner=0,edge=0,finish=0,lid=false,round=edge){
    const shape=new T.Shape(points(outer));
    if(inner)shape.holes.push(new T.Path(points(inner).reverse()));
    const geo=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:edge>0,
      bevelSize:edge,bevelThickness:round,bevelSegments:2});
    add(toCreasedNormals(geo,.61).rotateX(-PI/2).translate(0,y,0),c,finish,lid);
  }
  shell(.905,.22,black,1,0,.016);
  shell(1.127,.268,black,1,.944,.01);
  shell(.959,.011,gold,1,.986,.021,1,false,.002);
  shell(1.357,.008,gold,1,.98,.015,1,false,.002);
  shell(1.127,.087,0xa65f31,.94,0,0,2);
  shell(1.219,.069,brass,.94,.89,.006,1);
  shell(1.415,.046,black,1.015,0,.013,0,true);
  shell(1.398,.008,gold,.962,.946,0,1,true);
  shell(1.401,.005,brass,.925,.918,0,1,true);
  // Long stick, sockets and three barrel hinges.
  const endX=-1.3+2.30*Math.cos(.403),endY=1.438+2.30*Math.sin(.403)-.045;
  strut([1.17,1.29,-.63],[endX,endY,-.89],.028,black,.02,12,0);
  oval(endX,endY,-.89,.046,.031,.046,gold);
  for(const z of [-.58,-1.13,-1.76])
    strut([-1.31,1.416,z-.075],[-1.31,1.416,z+.075],.025);

  // Cast frame, overstrung bass, red felt, hitch pins and diagonally braced harp.
  box(0,1.265,-.53,2.32,.06,.10,brass,1,.018);
  box(0,1.302,-.58,2.14,.016,.035,ruby,2);
  for(let i=0;i<46;i++){
    const x=-1.06+i*.047,bass=i<15;
    const ex=x+(bass?.22:-.08);
    const z=ex<-.22?-2.16:ex<.17?-1.96+.90*(ex+.22):-1.53+.62*(ex-.17);
    const y=bass?1.337:1.318;
    for(const dx of (bass?[0,.014]:[-.011,0,.011])){
      strut([x+dx,y,-.54],[ex+dx,y,z],bass?.004:.0025,bass?0xffae69:cream,
        bass?.004:.0025,3);
    }
    strut([x,1.29,-.52],[x,1.338,-.52],.01,gold,.01,6);
    strut([ex,1.21,z],[ex,y,z],.012,brass,.012,6);
  }
  for(const [x,z] of [[-.75,-2.21],[-.28,-2.12],[.12,-1.73],[.62,-1.28]]){
    strut([x,1.365,-.48],[x-.13,1.365,z],.033,gold,.02,8);
    strut([x-.13,1.23,z],[x-.13,1.365,z],.044,brass);
  }

  // The keyboard covers A0 to C8. Each black key falls at a semitone gap.
  box(0,.957,-.06,2.65,.132,.82,black,0,.028);
  box(0,.998,.351,2.6,.009,.006,gold,1);
  box(0,1.141,-.235,2.49,.257,.089,black,0,.022,-.13);
  box(0,1.26,-.27,2.55,.025,.22,black,0,.01);
  box(0,1.103,-.165,2.39,.019,.064,ruby,2);
  for(const s of [-1,1]){
    box(s*1.25,1.094,-.043,.151,.156,.77,black,0,.029);
    box(s*1.25,1.214,-.273,.15,.228,.35,black,0,.024);
    box(s*1.25,1.117,.341,.123,.01,.005,gold,1);
    box(s*1.095,1.13,-.182,.105,.032,.012,gold,1,.005);
  }
  // Both ranks pivot behind the felt. The two buffers share a pivot line
  // and stay in the instrument's local frame as the grand rotates.
  const ranks=[];
  for(const dark of [false,true]){
    const mesh=new T.InstancedMesh(
      dark?new RoundedBoxGeometry(.026,.049,.29,1,.004):new T.BoxGeometry(.0425,.064,.446),
      new T.MeshPhongMaterial({specular:dark?0x464454:0x997c56,shininess:55}),dark?36:52);
    mesh.name=dark?'Ebony keys':'Ivory keys';
    root.add(mesh);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    ranks.push({mesh,keys:[],color:new T.Color(dark?0x101020:cream)});
  }
  let white=0;
  const key=2.34/52;
  for(let i=0;i<88;i++){
    if([1,3,6,8,10].includes((i+9)%12)){
      ranks[1].keys.push({x:(white-26)*key,y:1.118,z:-.006});
    }else{
      ranks[0].keys.push({x:(white++-25.5)*key,y:1.064,z:.066});
    }
  }
  // A silent visual action for the player piano. The two clusters travel
  // independently with a quick strike, dwell and gentle spring return.
  const dummy=new T.Object3D(),tint=new T.Color(),light=new T.Color(0xffb650);
  let previous=-1;
  root.userData.moveKeys=(t,active)=>{
    const time=active?t:0;
    if(time===previous)return;
    previous=time;
    const left=-.48+.31*Math.sin(.83*time),right=.38+.38*Math.sin(.54*time+.37);
    for(const {mesh,keys,color} of ranks){
      keys.forEach(({x,y,z},i)=>{
        const travel=Math.min(Math.abs(x-left),Math.abs(x-right));
        const phase=(time*2.13+i*.422+z*4+.392)%1;
        const depth=active?Math.max(0,1-5.65*travel)*Math.min(1,phase*8,Math.max(0,2-3.2*phase)):0;
        const tilt=depth*.072;
        dummy.rotation.x=tilt;
        dummy.position.set(x,y-(z+.159)*Math.sin(tilt),(z+.159)*Math.cos(tilt)-.159);
        dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
        mesh.setColorAt(i,tint.copy(color).lerp(light,depth*.55));
      });
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    }
  };
  root.userData.moveKeys(0,false);
  // Small gilded lyre and pinstripes on the fallboard.
  for(const s of [-1,1]){
    box(.58*s,1.194,-.198,1.01,.004,.009,gold,1);
    const curve=new T.CatmullRomCurve3([V(0,1.14,-.182),V(.05*s,1.18,-.189),
      V(.036*s,1.22,-.193),V(.055*s,1.235,-.193)]);
    add(new T.TubeGeometry(curve,10,.0042,5),gold,1);
    strut([s*.018,1.151,-.18],[s*.018,1.212,-.19],.002);
  }
  strut([-.042,1.212,-.19],[.042,1.212,-.19],.003);
  strut([0,1.141,-.18],[0,1.232,-.193],.003);
  // Legs with turned profiles, decorative ferrules, brass castors.
  for(const [x,z] of [[-1.144,.093],[1.144,.093],[-.659,-2.03]]){
    const profile=[[0,.106],[.055,.106],[.06,.18],[.071,.20],[.064,.23],
      [.09,.60],[.108,.636],[.107,.675],[.084,.707],[.127,.776],[.127,.888],[0,.91]];
    add(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),16).translate(x,0,z),black);
    for(const [y,r] of [[.129,.063],[.18,.067],[.63,.111],[.67,.11],[.789,.13]])
      strut([x,y-.009,z],[x,y+.009,z],r,gold,r,16);
    box(x,.866,z,.307,.103,.303,black,0,.015);
    strut([x,.061,z],[x,.125,z],.034,brass);
    for(const dx of [-.034,.034]){
      strut([x+dx-.014,.057,z],[x+dx+.014,.057,z],.057,gold,.057,14);
    }
  }
  box(0,.87,.008,.47,.106,.223,black,0,.017);
  box(0,.165,.011,.376,.153,.244,black,0,.022);
  box(0,.224,.011,.373,.011,.249,gold,1);
  for(const s of [-1,1]){
    strut([s*.134,.195,.02],[s*.195,.83,.02],.035,black,.047,12,0);
    strut([s*.135,.18,-.06],[s*.255,.935,-.73],.014);
  }
  for(const x of [-.082,0,.082]){
    strut([x,.19,0],[x,.87,0],.011);
    strut([x,.154,.08],[x,.107,.278],.017);
    oval(x,.108,.268,.036,.016,.078,gold);
  }

  // Tufted velvet artist's bench.
  box(0,.574,1.013,1.14,.137,.548,black,0,.023);
  box(0,.623,1.013,1.148,.016,.556,gold,1,.007);
  box(0,.682,1.013,1.15,.126,.565,0x72182c,2,.048);
  for(let i=-2;i<=2;i++)for(const z of [.876,1.013,1.15]){
    oval(i*.204,.745,z,.025,.007,.024,0x46142a,2);
    oval(i*.204,.749,z,.012,.007,.013,gold);
  }
  for(const s of [-1,1]){
    strut([s*.56,.572,1.013],[s*.62,.572,1.013],.048,gold);
    for(const z of [.83,1.198]){
      const x=s*.484;
      box(x,.285,z,.092,.488,.092,black,0,.008);
      for(const y of [.032,.47])box(x,y,z,.095,.064,.095,gold,1,.006);
    }
  }
  const reflection=lightCards();
  const finishes=[
    new T.MeshPhongMaterial({vertexColors:true,specular:0x82879a,shininess:100,
      envMap:reflection,combine:T.AddOperation,reflectivity:.23}),
    new T.MeshPhongMaterial({vertexColors:true,specular:0xffdfa9,shininess:45,
      envMap:reflection,combine:T.AddOperation,reflectivity:.29}),
    new T.MeshPhongMaterial({vertexColors:true,specular:0x442b21,shininess:19})
  ];
  for(const [i,batch] of parts.entries()){
    const mesh=new T.Mesh(mergeGeometries(batch),finishes[i]);
    root.add(mesh);
  }
  // Soft contact at each foot keeps the instrument grounded even without shadow maps.
  const shadows=[];
  function pool(x,z,w,d,opacity){
    const patch=new T.PlaneGeometry(w,d,10,10).rotateX(-PI/2).translate(x,.003,z);
    const colors=[];
    for(let j=-5;j<=5;j++)for(let i=-5;i<=5;i++){
      const falloff=Math.max(0,1-(i*i+j*j)/25);
      colors.push(.01,.002,.012,opacity*falloff*falloff);
    }
    patch.setAttribute('color',new T.Float32BufferAttribute(colors,4));
    shadows.push(patch);
  }
  pool(0,-.5,4.8,4.38,.46);pool(-.57,-1.79,2.46,2.41,.34);
  pool(0,1.02,2.32,1.53,.38);pool(0,.06,1.1,.87,.53);
  pool(-.659,-2.03,.48,.44,.92);
  for(const s of [-1,1]){
    pool(s*1.144,.093,.48,.44,.92);
    for(const z of [.83,1.198])pool(s*.484,z,.33,.31,.95);
  }
  root.add(new T.Mesh(mergeGeometries(shadows),new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false
  })));
  return root;
}
