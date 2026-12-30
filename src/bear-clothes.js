// The travelling wardrobe. Metres relative to the chest and arm joints.
// The case has its own pendulum pivot at the top of the shoulder tapes.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const PI=Math.PI,tau=PI*2,signs=[-1,1];
const ivory=0xfff0d8,ink=0x201f34,jet=0x121322,gold=0xffbb46,silver=0xc1d7e6;
const mix=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t).getHex();
const vec=p=>new T.Vector3(...p);

// Radius along X and Z, optionally offsetting each ring for asymmetric cuts.
function loft(rows,n=28){
  const pos=[],ix=[];
  rows.forEach(([y,w,d,x=0,z=0],j)=>{
    for(let i=0;i<n;i++){
      const a=tau*i/n;
      pos.push(x+w*Math.sin(a),y,z+d*Math.cos(a));
      const k=i+j*n,l=j*n+(i+1)%n;
      if(j)ix.push(k-n,l-n,l,l,k,k-n);
    }
  });
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setIndex(ix);geo.computeVertexNormals();
  return geo;
}

// Small links need a bright reflection even in the unlit album studio.
// Two softboxes and a dark horizon travel over the polished metal.
function jewellery(){
  return new T.ShaderMaterial({
    vertexShader:`
      attribute vec3 color;
      varying vec3 base,eye,normalEye;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;
        normalEye=normalMatrix*normal;
        base=color;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 base,eye,normalEye;
      float band(float v){return exp(-v*v);}
      void main(){
        vec3 N=normalize(normalEye);
        vec3 R=reflect(-normalize(eye),N);
        float stripe=band((R.y+.27*R.x-.33)*5.7)+.56*band((R.y+.66)*9.);
        float flash=band(11.*(R.x-.38*R.z+.28))+.72*stripe;
        float shade=.26+.71*smoothstep(-.28,.04,R.y)+.18*N.z;
        vec3 color=base*(shade+stripe*.88)+vec3(1.,.92,.8)*flash*flash*.85;
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
}

export function dressBear({body,arms},spec){
  const {outfit,prop,coat,accent,seed}=spec;
  const hardware=seed%3===0?silver:gold;
  const shell=outfit===3?mix(0x2d5484,coat,.24):outfit===5?mix(ink,coat,.44):coat;
  const edge=mix(shell,jet,.67),tape=mix(ink,shell,.14),fade=mix(shell,ivory,.2);
  const canvas=mix(ivory,accent,.22),nylon=mix(ink,accent,.25);
  const cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.49,metalness:.04});
  const jewels=jewellery(),parts=[],metal=[];
  function put(g,c,x=0,y=0,z=0,rz=0,rx=0,ry=0){
    g.deleteAttribute('uv');
    if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
    if(rx)g.rotateX(rx);
    if(ry)g.rotateY(ry);
    if(rz)g.rotateZ(rz);
    g.translate(x,y,z);
    const count=g.attributes.position.count,col=new T.Color(c),rgb=new Float32Array(count*3);
    for(let i=0;i<count;i++)col.toArray(rgb,i*3);
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    (c===gold||c===silver?metal:parts).push(g);
  }
  function finish(parent,name){
    for(const group of [parts,metal]){
      if(!group.length)continue;
      const g=mergeGeometries(group);
      if(group===parts){
        const {position:p,color:c}=g.attributes;
        for(let i=0;i<p.count;i++){
          const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
          let shade=1;
          if(parent===body){
            shade-=.43*T.MathUtils.smoothstep(y,.08,.24);
            shade-=.26*T.MathUtils.smoothstep(Math.abs(x),.155,.253);
            if(z<-.14&&Math.abs(x)<.17)shade*=.71;
          }else if(arms.includes(parent))shade-=.29*T.MathUtils.smoothstep(y,-.012,.08);
          c.setXYZ(i,c.getX(i)*shade,c.getY(i)*shade,c.getZ(i)*shade);
        }
      }
      const mesh=new T.Mesh(g,group===parts?cloth:jewels);
      mesh.name=group===parts?name:name+' hardware';
      parent.add(mesh);
      for(const piece of group)piece.dispose();
      group.length=0;
    }
  }
  function block(c,x,y,z,w,h,d,r=.005,rz=0,rx=0,ry=0){
    put(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),c,x,y,z,rz,rx,ry);
  }
  function tube(c,r,points,loop=false,n=0){
    const path=new T.CatmullRomCurve3(points.map(vec),loop);
    put(new T.TubeGeometry(path,n||Math.max(5,points.length*2),r,6,loop),c);
  }
  function hem(c,y,w,d,r,x=0,z=0){
    tube(c,r,Array.from({length:16},(_,i)=>[x+w*Math.sin(tau*i/16),y,z+d*Math.cos(tau*i/16)]),true);
  }
  function stud(x,y,z,r=.011,c=hardware){
    put(new T.SphereGeometry(1,10,6).scale(r,r,r*.65),c,x,y,z);
  }
  function ring(x,y,z,r,t,c=hardware){
    put(new T.TorusGeometry(r,t,6,14),c,x,y,z);
  }
  // One folded paper wing, built from relief facets. The same folds appear
  // in the enamel pendant and in the stitching on the luggage.
  function wing(x,y,z,w,front=1,c=hardware,fold=ivory){
    const facet=(color,...v)=>{
      const g=new T.BufferGeometry();
      const positions=v.flatMap(([a,b,d])=>[x+a*w,y+b*w,z+d*w*front]);
      g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      // Flat, outward-facing normal on each crease.
      g.setIndex(front>0?[0,1,2]:[2,1,0]);
      g.computeVertexNormals();
      put(g,color);
    };
    const tip=[.54,.31,0],root=[-.48,.11,0],foldA=[-.14,-.11,.095];
    facet(c,root,foldA,tip);
    facet(fold,foldA,[-.13,-.32,0],tip);
    facet(c,[-.13,-.32,0],[.26,-.19,.02],tip);
  }

  // Garment panels conform to the same elliptical sections as the shell.
  // Different hems and shoulder fullness give the six cuts their silhouettes.
  const bottom=[-.222,-.236,-.249,-.217,-.227,-.247][outfit];
  const w=[.266,.273,.264,.251,.277,.249][outfit];
  const padded=outfit===0||outfit===1||outfit===4;
  const shape=[[bottom,w-.026,.178],[bottom+.016,w-.014,.195],
    [bottom+.047,w-.013,.197],[bottom+.067,w,.211],[-.079,w,.218],
    [.008,w-.004,.214],[.08,.247,.2],[.151,.227,.182],
    [.187,.211,.163],[.212,.179,.14],[.234,.129,.102],[.244,.065,.05]];
  put(loft([[bottom,0,0],...shape,[.248,0,0]],36),shell);
  function surface(x,y){
    let j=1;
    while(j<shape.length-1&&shape[j][0]<y)j++;
    const [a,b,c]=shape[j-1],[d,e,f]=shape[j];
    const t=T.MathUtils.clamp((y-a)/(d-a),0,1);
    return (c+(f-c)*t)*Math.sqrt(Math.max(.01,1-(x/(b+(e-b)*t))**2));
  }
  function seam(c,r,path,lift=.006){
    tube(c,r,path.map(([x,y])=>[x,y,surface(x,y)+lift]));
  }
  function panel(c,rows,lift=.006,side=1,n=8){
    const positions=[],ix=[];
    for(const [j,[y,a,b]] of rows.entries()){
      for(let i=0;i<=n;i++){
        const x=side*(a+(b-a)*i/n);
        positions.push(x,y,surface(x,y)+lift);
        const k=j*(n+1)+i;
        if(i&&j)ix.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
      }
    }
    // Close the sides of raised pockets, lapels and woven straps. Duplicate
    // the perimeter at each crease so the face remains rounded and smooth.
    if(lift>.008){
      const stride=n+1,top=(rows.length-1)*stride;
      function sidewall(u,v){
        const start=positions.length/3;
        for(const k of [u,v]){
          const x=positions[k*3],y=positions[k*3+1],z=positions[k*3+2];
          positions.push(x,y,z,x,y,z-lift-.004);
        }
        ix.push(start,start+1,start+3,start,start+3,start+2);
      }
      for(let k=0;k<n;k++){
        sidewall(k,k+1);sidewall(top+k+1,top+k);
      }
      for(let k=0;k<top;k+=stride){
        sidewall(k+stride,k);sidewall(k+n,k+n+stride);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    if(side<0)ix.reverse();
    g.setIndex(ix);g.computeVertexNormals();put(g,c);
  }
  function placket(c,width){
    panel(c,shape.slice(0,-2).map(([y])=>[y,-width,width]),.009,1,3);
  }
  function pocket(a,x,y,width,depth,c,lid){
    const r=width/2;
    panel(c,[[y-depth,x-r+.017,x+r-.017],[y-depth+.019,x-r,x+r],
      [y-depth*.5,x-r,x+r],[y,x-r,x+r]],.017,a);
    panel(lid,[[y-.038,x-r+.019,x+r-.019],[y-.027,x-r,x+r],[y+.01,x-r,x+r]],.025,a);
    seam(edge,.004,[[a*(x-r),y-.027],[a*x,y-.038],[a*(x+r),y-.027]],.025);
    stud(a*x,y-.022,surface(x,y-.022)+.028,.008);
  }
  hem(edge,bottom+.018,w-.014,.195,.013);
  hem(padded?accent:fade,bottom+.036,w-.012,.198,.006);
  if(padded)hem(ivory,bottom+.05,w-.011,.2,.004);

  if(outfit===0){
    // Satin flight jacket with a contrast rib collar and slashed welt pockets.
    hem(edge,.174,.209,.164,.024);
    hem(ivory,.162,.225,.18,.007);
    placket(edge,.019);
    for(let k=0;k<5;k++){
      const y=.127-.076*k;
      stud(0,y,surface(0,y)+.021,.013);
    }
    for(const a of signs){
      const slit=[[a*.093,-.147],[a*.139,-.101],[a*.177,-.06]];
      seam(edge,.019,slit);
      seam(ivory,.009,slit,.021);
      panel(fade,[[.037,.172,.205],[.102,.113,.212],[.154,.068,.207]],.006,a);
    }
  }else if(outfit===1){
    // Dropped hood, scalloped pouch and weighted drawcords.
    put(loft([[.015,0,0],[.024,.123,.063],[.086,.214,.096],[.151,.219,.09],
      [.187,.159,.056],[.19,0,0]]),edge,0,0,-.133);
    hem(shell,.149,.22,.178,.041);
    hem(accent,.133,.242,.205,.009);
    panel(fade,[[-.169,-.16,.16],[-.143,-.168,.168],[-.098,-.116,.116],[-.054,-.095,.095]],.013);
    for(const a of signs){
      seam(edge,.011,[[a*.164,-.144],[a*.124,-.099],[a*.096,-.057]],.02);
      ring(a*.085,.128,.22,.014,.004);
      const y=a<0?-.068:-.042;
      tube(ivory,.006,[[a*.085,.13,.221],[a*.095,.063,.226],[a*.086,y,.235]]);
      block(hardware,a*.086,y,.235,.014,.032,.014);
    }
  }else if(outfit===2){
    // Split storm yoke, waterproof zip and two strapped bellows pockets.
    hem(edge,.162,.222,.176,.026);
    hem(accent,.166,.244,.194,.006);
    placket(jet,.017);
    seam(silver,.004,[[0,bottom+.02],[0,-.163],[0,-.08],[0,.02],[0,.122]],.015);
    for(const a of signs){
      panel(edge,[[.048,.018,.15],[.075,.018,.212],[.134,.018,.216],[.17,.018,.17]],.012,a);
      seam(accent,.006,[[a*.021,.052],[a*.14,.052],[a*.208,.08]],.017);
      pocket(a,.114,-.041,.139,.132,edge,fade);
      for(let i=0;i<3;i++)block(tape,a*.116,-.106-.025*i,.219,.09,.011,.008,.002,0,0,a*.36);
    }
  }else if(outfit===3){
    // Cropped denim trucker with double topstitching and copper rivets.
    placket(fade,.023);
    for(const a of signs){
      for(const x of [.023,.058,.17]){
        seam(0xe9b879,.0028,[[a*x,bottom+.05],[a*x,-.09],[a*x,.014],[a*x,.106]],.011);
      }
      pocket(a,.111,.065,.113,.094,fade,shell);
      panel(edge,[[.072,.074,.084],[.128,.019,.161],[.189,.075,.169]],.022,a);
      seam(ivory,.004,[[a*.076,.077],[a*.052,.115],[a*.035,.151]],.028);
    }
    for(let i=0;i<5;i++){
      const y=.126-i*.074;
      stud(0,y,surface(0,y)+.016,.01,gold);
    }
  }else if(outfit===4){
    // Oversized athletic crewneck with curved diagonal intarsia panels.
    hem(edge,.171,.213,.168,.022);
    hem(ivory,.162,.226,.187,.006);
    for(const a of signs){
      const bend=[[0,-.151],[a*.081,-.118],[a*.155,-.061],[a*.213,.02]];
      seam(edge,.024,bend,.002);
      seam(accent,.016,bend,.018);
      seam(ivory,.006,bend.map(([x,y])=>[x,y+.037]),.009);
      seam(fade,.014,[[a*.123,.134],[a*.187,.059],[a*.231,-.006]]);
    }
  }else{
    // Double-breasted tailoring, an inset shirt, a silk tie and peak lapels.
    panel(ivory,[[-.101,-.009,.009],[.016,-.071,.071],[.11,-.113,.113],[.173,-.083,.083]],.009);
    panel(accent,[[-.074,-.009,.009],[-.036,-.034,.034],[.114,-.014,.014],[.143,-.028,.028]],.016);
    for(const a of signs){
      panel(jet,[[-.103,.002,.009],[.005,.042,.096],[.09,.077,.156],
        [.102,.079,.122],[.146,.091,.168],[.188,.072,.142]],.021,a);
      seam(fade,.004,[[a*.007,-.095],[a*.042,.005],[a*.076,.091],[a*.083,.155]],.025);
      for(const y of [-.113,-.168])stud(a*.047,y,surface(.047,y)+.015,.011);
      seam(edge,.009,[[a*.103,-.112],[a*.142,-.102],[a*.178,-.093]],.009);
    }
  }

  // Broad webbing turns over the shoulder and meets the suspended case.
  // A single diagonal strap distinguishes the two asymmetric bags.
  const cross=prop===1||prop===5;
  for(const a of signs){
    if(cross&&a>0)continue;
    const tapeRows=cross?
      [[-.157,-.177],[-.125,-.131],[-.073,-.059],[-.01,.008],[.04,.067],[.099,.117],[.149,.151]]:
      [[-.15,.176],[-.09,.183],[0,.17],[.068,.153],[.117,.14],[.149,.136]];
    panel(tape,tapeRows.map(([y,x])=>[y,x-.024,x+.024]),.037,a);
    for(const dx of [-.021,.021])seam(dx>0?accent:edge,.0045,tapeRows.map(([y,x])=>[a*(x+dx),y]),.04);
    const x=cross?.1:.145;
    block(hardware,a*x,.089,surface(x,.089)+.047,.065,.041,.015,.005,cross?.69:0,0,a*.47);
    block(tape,a*x,.089,surface(x,.089)+.059,.045,.022,.01,.001,cross?.69:0,0,a*.47);
    const strap=tapeRows.at(-1)[1];
    tube(tape,.023,[[a*strap,.144,surface(strap,.144)+.037],[a*.16,.207,.092],
      [a*.164,.214,-.012],[a*.163,.19,-.116],[a*.126,.12,-.193],[a*.114,.05,-.236],
      [a*(prop===2?.048:.093),-.04,-.287]]);
    tube(accent,.005,[[a*.163,.213,.109],[a*.169,.236,.004],[a*.165,.211,-.12],[a*.124,.139,-.212]]);
    const [y,hip]=tapeRows[0],s=Math.sign(hip)*a;
    const belt=[[a*hip,y,surface(hip,y)+.029],[s*.218,y,.125],[s*.245,y,.042],
      [s*.229,-.113,-.08],[s*.169,-.098,-.175],[s*.094,-.096,-.272]];
    if(prop===5)belt.push([-.076,-.106,-.295]);
    tube(tape,.018,belt);
  }

  // Individually tilted, interlocked curb links hang on two nested curves.
  // Their varying tangent keeps highlights broken up around the chest.
  function chain(drop,count,size,c){
    const curve=new T.CatmullRomCurve3(Array.from({length:19},(_,i)=>{
      const t=(i/9-1)*1.47,x=.152*Math.sin(t),y=.172-drop*Math.cos(t);
      return new T.Vector3(x,y,surface(x,y)+.078-.042*Math.pow(Math.abs(t/1.47),6));
    }));
    const blank=new T.TorusGeometry(size,.39*size,5,12);
    blank.scale(1.2,.86,1);
    for(let i=0;i<count;i++){
      const t=i/(count-1),p=curve.getPointAt(t),axis=curve.getTangentAt(t);
      const across=new T.Vector3(-axis.y,axis.x,0).normalize();
      const up=new T.Vector3().crossVectors(axis,across);
      const link=blank.clone().rotateX(i%2?.69:-.69);
      link.applyMatrix4(new T.Matrix4().makeBasis(axis,across,up));
      put(link,c,p.x,p.y,p.z);
    }
    blank.dispose();
  }
  chain(.158,23,.0115,hardware===silver?gold:silver);
  chain(.224,25,.014,hardware);
  ring(0,-.072,.299,.018,.006);
  wing(0,-.111,.308,.127,1,hardware,canvas);
  finish(body,'Tailored coat');

  for(const [i,arm] of arms.entries()){
    const a=signs[i],sleeve=outfit===0?ivory:outfit===4?edge:shell;
    const radius=padded?.118:.107;
    put(loft([[-.23,0,0],[-.23,.089,.089],[-.213,.094,.095],[-.183,.094,.096],
      [-.163,radius*.97,.107],[-.147,radius,.112],[-.12,radius*.96,.103],
      [-.086,radius,.108],[-.024,radius,.107],[.022,.102,.102],[.067,.071,.07],
      [.083,.035,.035],[.086,0,0]],20),sleeve);
    hem(edge,-.209,.093,.094,.016);
    hem(accent,-.199,.102,.104,.006);
    if(padded){
      hem(ivory,-.217,.102,.103,.004);
      hem(outfit===0?coat:accent,-.047,radius,.108,.012);
      hem(outfit===0?coat:ivory,-.017,radius,.108,.006);
    }
    if(outfit===2||outfit===3){
      block(edge,a*.106,-.073,0,.034,.107,.114,.012);
      block(fade,a*.121,-.046,0,.026,.045,.119,.011);
      block(accent,a*.137,-.071,.009,.013,.071,.018,.005,0,.17);
    }else if(outfit===5){
      for(let j=0;j<3;j++)block(ivory,a*.108,-.161+j*.023,0,.013,.014,.016,.005);
    }else{
      // Split-colour elbow panel with narrow piping.
      block(edge,a*.116,-.102,.006,.015,.069,.098,.007,0,-.22);
      for(const z of [-.019,.019])block(accent,a*.126,-.102,z,.009,.042,.014,.004,0,-.43);
    }
    finish(arm,'Sleeve');
  }

  const mount=new T.Group();
  mount.position.set(0,.116,-.197);
  body.add(mount);
  function buckle(x,y,z){
    block(hardware,x,y,z,.055,.048,.018,.007);
    block(tape,x,y,z-.01,.039,.027,.009,.003);
    block(hardware,x,y+.006,z-.017,.007,.026,.006,.002);
  }
  function zip(x,y,z,w){
    block(jet,x,y,z,w,.018,.011,.004);
    block(silver,x,y,z-.007,w-.006,.006,.006,.002);
    block(hardware,x-w*.32,y-.016,z-.014,.018,.042,.009,.003,-.21);
  }
  function handle(width,y,z){
    tube(tape,.014,[[-width,y,z],[-width*.8,y+.06,z],[0,y+.07,z],
      [width*.8,y+.06,z],[width,y,z]]);
    block(nylon,0,y+.065,z,width*1.35,.038,.038,.015);
  }

  if(prop===0){
    // Barrel duffel. Wrap the two webbing slings all the way underneath.
    put(loft([[-.204,0,0],[-.204,.084,.084],[-.187,.108,.108],[-.126,.115,.115],
      [.126,.115,.115],[.187,.108,.108],[.204,.084,.084],[.204,0,0]]),edge,0,-.157,-.114,PI/2);
    for(const a of signs){
      for(const [d,r,t,c] of [[.188,.108,.007,accent],[.111,.114,.016,canvas],[.111,.127,.004,accent]]){
        put(new T.TorusGeometry(r,t,6,24),c,a*d,-.157,-.114,0,0,PI/2);
      }
      block(tape,a*.11,-.091,-.216,.034,.125,.027,.009);
      buckle(a*.11,-.092,-.233);
    }
    handle(.109,-.052,-.204);
    block(nylon,0,-.171,-.219,.167,.11,.048,.016);
    zip(0,-.139,-.244,.135);
    wing(0,-.19,-.246,.089,-1,accent);
  }else if(prop===1){
    // Satchel with a full leather flap, protected gussets and twin keepers.
    block(tape,0,-.168,-.105,.371,.234,.144,.034);
    block(nylon,0,-.186,-.157,.347,.193,.076,.027);
    block(shell,0,-.122,-.168,.365,.155,.094,.032);
    block(edge,0,-.174,-.215,.322,.017,.014,.007);
    for(const a of signs){
      block(tape,a*.121,-.157,-.209,.044,.214,.032,.012);
      buckle(a*.121,-.194,-.228);
      stud(a*.121,-.082,-.228);
    }
    wing(0,-.113,-.221,.126,-1,hardware,ivory);
  }else if(prop===2){
    // Fitted hard case with a cinched waist, contrasting binding and latches.
    const contour=[[-.371,0],[-.361,.075],[-.326,.116],[-.278,.133],
      [-.225,.116],[-.168,.073],[-.124,.098],[-.087,.094],[-.062,.052],
      [-.019,.043],[.051,.046],[.093,.056],[.11,.041],[.115,0]];
    put(loft(contour.map(([y,x])=>[y,x,x?.074:0]),28),jet,0,0,-.122);
    put(loft(contour.map(([y,x])=>[y,x*.9,x?.026:0]),28),nylon,0,0,-.177);
    for(const a of signs){
      tube(accent,.006,contour.map(([y,x])=>[a*x*.88,y,-.162]));
      for(const [x,y] of [[.097,-.113],[.129,-.272]])block(hardware,a*x,y,-.127,.024,.043,.041,.006);
    }
    tube(tape,.011,[[.078,-.123,-.13],[.137,-.141,-.13],[.15,-.193,-.13],[.109,-.221,-.13]]);
    block(hardware,0,.047,-.206,.048,.012,.01,.004);
    ring(0,-.268,-.206,.065,.007);
    wing(0,-.264,-.214,.095,-1,hardware);
  }else if(prop===3){
    // Two zipped compartments, a cinch cord and side compression straps.
    handle(.058,-.018,-.105);
    block(tape,0,-.156,-.103,.335,.34,.162,.055);
    block(shell,0,-.118,-.148,.306,.228,.131,.058);
    block(nylon,0,-.237,-.188,.287,.154,.107,.032);
    zip(0,-.205,-.242,.225);
    for(const a of signs){
      block(edge,a*.164,-.194,-.117,.058,.148,.114,.018);
      block(accent,a*.166,-.167,-.161,.054,.025,.049,.008);
      tube(ivory,.005,[[a*.084,-.061,-.216],[-a*.089,-.108,-.219],[a*.084,-.15,-.216]]);
      for(const y of [-.061,-.109,-.15])stud(a*.084,y,-.217,.009);
    }
    block(tape,0,-.265,-.242,.088,.039,.012,.006);
    for(let i=-1;i<=1;i++)block(accent,i*.019,-.265,-.25,.009,.023,.006,0,-.31);
  }else if(prop===4){
    // Structured tote with contrast corners, standing handles and appliqué.
    for(const z of [-.078,-.158])handle(.095,-.103,z);
    block(edge,0,-.215,-.111,.334,.244,.119,.019);
    block(canvas,0,-.195,-.117,.344,.217,.126,.018);
    block(shell,0,-.104,-.177,.344,.03,.021,.008);
    for(const a of signs){
      block(tape,a*.095,-.203,-.189,.023,.236,.018,.006);
      stud(a*.095,-.129,-.2,.009);
      block(shell,a*.138,-.297,-.169,.069,.048,.038,.009);
    }
    wing(0,-.207,-.193,.151,-1,shell,accent);
    block(edge,0,-.266,-.184,.124,.006,.006,.002);
    block(edge,0,-.278,-.184,.069,.004,.006,.002);
  }else{
    // Teardrop sling with raised zip tape.
    put(loft([[-.311,0,0],[-.299,.069,.053],[-.265,.111,.078],[-.195,.127,.085],
      [-.093,.105,.081],[.017,.064,.049],[.068,.048,.037],[.074,0,0]]),edge,0,0,-.122);
    block(shell,0,-.212,-.185,.189,.138,.073,.034);
    tube(accent,.01,[[.016,.028,-.16],[.066,-.076,-.184],[.037,-.169,-.221],[-.051,-.267,-.216]]);
    tube(silver,.004,[[.005,.024,-.166],[.049,-.081,-.194],[.019,-.172,-.227],[-.06,-.262,-.222]]);
    ring(.035,-.142,-.227,.017,.005);
    block(tape,.04,-.177,-.232,.023,.053,.017,.006,-.16);
    block(hardware,0,.023,-.168,.078,.044,.014,.005);
    block(tape,0,.023,-.18,.053,.021,.011,.003);
  }
  finish(mount,'Travel kit');
  const offset=[-.065,.21,.25,.015,-.095,-.55][prop];
  return (t,pace,beat)=>{
    mount.rotation.z=offset+.013*Math.sin(seed+t*2.3)+pace*.082*Math.sin(beat-.68);
    mount.rotation.x=.018+pace*(.031+.036*Math.sin(2*beat+.28));
  };
}
