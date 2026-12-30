// Held pieces in the frame of the moving hand. The index finger supports
// the balancing pieces at [.04, .244, .025]. All solids share the rig batch.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const {sin,cos,PI}=Math, tau=PI*2;
const ink=0x161319,white=0xfffdf7,chrome=0xbcc4c9,gold=0xffb329,pink=0xf80072;
const vec=p=>new T.Vector3(...p);

export function heldProp(grip,spec,kit){
  const type=spec.traits.Accessories;
  const add=(g,c,shine)=>kit.add(grip,g,c,shine);
  const ball=(...args)=>kit.oval(grip,...args);
  const line=(...args)=>kit.tube(grip,...args);
  const ring=(...args)=>kit.ring(grip,...args);
  // Local coordinates along a tilted handle or shaft.
  function frame(x,y,z,a=0,turn=0){
    const q=new T.Quaternion().setFromEuler(new T.Euler(0,turn,a,'ZXY'));
    const position=new T.Vector3(x,y,z);
    const point=(i,j,k)=>vec([i,j,k]).applyQuaternion(q).add(position).toArray();
    const shape=g=>g.applyQuaternion(q).translate(x,y,z);
    const rod=(lo,hi,r,t,c,s=.2,n=20)=>
      add(shape(new T.CylinderGeometry(t,r,hi-lo,n).translate(0,(hi+lo)/2,0)),c,s);
    const box=(i,j,k,w,h,d,c,r=.003,s=.3)=>{
      const g=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d);
      add(shape(g.translate(i,j,k)),c,s);
    };
    const band=(height,r,t,c,s=.2)=>add(shape(new T.TorusGeometry(r,t,6,28)
      .rotateX(.5*PI).translate(0,height,0)),c,s);
    const path=(pts,...args)=>line(pts.map(p=>point(...p)),...args);
    return {point,shape,rod,box,band,path};
  }
  // Printed detail receives the same lighting and perspective as the object.
  function label(f,x,y,z,w,h,text,color,angle=0,font='900 90px Arial, sans-serif'){
    if(typeof document==='undefined')return;
    const el=document.createElement('canvas');el.width=512;el.height=112;
    const pen=el.getContext('2d');
    pen.font=font;pen.fillStyle=color;pen.textAlign='center';pen.textBaseline='middle';
    pen.translate(256,57);pen.scale(465/pen.measureText(text).width,1);pen.fillText(text,0,0);
    const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;
    kit.print(grip,f.shape(new T.PlaneGeometry(w,h).rotateZ(angle).translate(x,y,z)),{image:tex});
  }
  function lathe(f,profile,c,s=.3,n=28){
    add(f.shape(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),n)),c,s);
  }
  function samples(n,fn){return Array.from({length:n+1},(_,i)=>fn(i/n));}
  const balance=frame(.04,.244,.025);

  switch(type){
    case 'PAINTBRUSH':{
      for(const [x,z,a,c,paint] of [[-.037,.086,.413,0x0037bb,0xffc71e],[.03,.056,.1,0xf7008e,0xf01019]]){
        const b=frame(x,0,z,a);
        b.rod(-.244,.30,.012,.017,c,.61,12);
        ball(...b.point(0,-.241,0),.012,.017,.012,c);
        b.rod(.274,.404,.017,.03,chrome,1.35,8);
        b.rod(.388,.399,.032,.031,ink,.4,8);
        b.rod(.27,.283,.019,.019,chrome,1.5,12);
        b.rod(.40,.467,.029,.032,0xe7eee6,.12,8);
        for(let j=-1;j<=1;j++){
          ball(...b.point(j*.018,.463-.008*j*j,.001),.014,.019,.031,paint,.55,a,12);
          ball(...b.point(j*.018,.45-.009*j*j,.023),.008,.017,.008,paint,.55,a,10);
        }
        if(x>0){
          b.path([[.012,.465,.014],[-.015,.482,.01],[-.04,.471,0],[-.063,.444,0]],.009,paint,.5,9);
          ball(...b.point(-.073,.401,0),.015,.036,.015,paint,.64,-.16,14);
          ball(...b.point(-.108,.456,.005),.011,.016,.012,paint,.64,-.49,10);
        }
      }
      break;
    }
    case 'NUNCHUCKS':{
      for(const [x,y,a] of [[-.178,.13,-2.155],[-.144,.339,-1.24]]){
        const f=frame(x,y,.079,a);
        f.rod(-.008,.042,.016,.016,0x786f73,1.42);
        f.rod(.029,.11,.052,.056,0x9ca2a9,1.2);
        f.rod(.107,.682,.059,.06,0xc20019,.78);
        f.rod(.68,.716,.06,.061,chrome,1.5);
        for(const h of [.033,.107,.659,.677])f.band(h,.054,.004,ink);
      }
      for(let j=0;j<6;j++)ring(-.178+j*.0068-.017*sin(PI*j/5),.13+.0418*j,.079,.032,.011,0x6b6b75,1.2,0,j%2?.96:-.4);
      break;
    }
    case 'BOOMBOX':{
      const b=frame(.125,-.277,.03,.043);
      b.path([[-.30,.103,0],[-.228,.26,0],[-.092,.31,0],[.128,.30,0],[.24,.234,0],[.305,.11,0]],.021,0x301f1a,.37,24);
      b.box(0,0,0,.64,.35,.204,0x211d21,.035);
      b.box(0,0,.095,.584,.289,.036,0x39363a,.014);
      b.box(0,0,.112,.55,.26,.01,0x242323);
      // Crossed wire grille in front of the inset speaker cones.
      for(const side of [-1,1]){
        for(const r of [.104,.047])ball(...b.point(.147*side,0,.116),r,r,.007,r>.1?ink:0x454249,.35,0,18);
        for(let j=-9;j<=9;j++){
          const x=.042*j,lo=Math.max(-.128,-.272-x),hi=Math.min(.128,.272-x);
          b.path([[x+lo,side*lo,.125],[x+hi,side*hi,.125]],.0025,0x979594,.9,1);
        }
        b.box(.318*side,.101,0,.024,.059,.058,chrome,.005,1.5);
      }
      for(let j=-2;j<=2;j++)b.box(j*.057,.175,.029,.038,.023,.032,j===2?gold:chrome,.004,1.36);
      label(b,0,0,.13,.384,.098,'Phantaci','#fdfbfa',.06,'italic 900 90px Georgia');
      break;
    }
    case 'MICROPHONE':{
      const f=frame(0,0,.05,.393);
      f.rod(-.25,.226,.044,.067,pink,.72);
      f.band(-.242,.042,.007,0x670034);
      f.rod(.19,.218,.067,.078,gold,1.45);
      f.rod(.218,.23,.078,.09,chrome,1.55);
      ball(...f.point(0,.307,0),.12,.121,.12,gold,.72,0,24);
      for(const s of [-1,1])for(let j=-3;j<=3;j++){
        const k=j*.03;
        const g=new T.TorusGeometry(Math.sqrt(.12**2-k*k),.0029,4,22)
          .rotateX(PI/2).translate(0,k,0).rotateZ(s*.7).translate(0,.307,0);
        add(f.shape(g),0x894207,.52);
      }
      f.band(.307,.121,.013,ink);
      f.band(.307,.128,.008,pink,.61);
      break;
    }
    case 'SKATEBOARD':{
      // Tip the deck behind the head while the near truck sits on the paw.
      const d=frame(.11,.194,-.025,-.202,-.64);
      const curve=new T.Shape();
      curve.moveTo(-1.13,-.192);curve.lineTo(0,-.192);
      curve.absarc(0,0,.192,-PI/2,PI/2,false);curve.lineTo(-1.13,.192);
      curve.absarc(-1.13,0,.192,PI/2,1.5*PI,false);
      const board=new T.ExtrudeGeometry(curve,{depth:.023,bevelEnabled:false,curveSegments:12});
      add(d.shape(board),0x039962,.52);
      for(const s of [-1,1])d.box(-.565,.18*s,.024,1.124,.008,.006,0x063a28,0);
      for(const x of [-1.09,-.04]){
        d.box(x,0,.055,.108,.123,.062,0x777981,.008,1.5);
        d.box(x,0,.118,.068,.29,.052,chrome,.02,1.52);
        for(const s of [-1,1]){
          const wheel=new T.CylinderGeometry(.065,.065,.096,20).translate(x,.165*s,.117);
          add(d.shape(wheel),0xff93cf,.52);
          add(d.shape(new T.CylinderGeometry(.023,.023,.023,12).translate(x,.21*s,.117)),chrome,1.5);
        }
      }
      label(d,-.57,0,.025,.852,.237,'PHANTACi','#ffffff');
      break;
    }
    case 'HAMBURGER':{
      const tilt=-.257,b=frame(.04,.238,.025,tilt);
      lathe(b,[[0,0],[.166,0],[.212,.017],[.22,.046],[.219,.069],[0,.07]],0xe4ad45);
      ball(...b.point(0,.1,0),.228,.056,.229,0x623512,.28,tilt,22,2.75);
      b.box(0,.143,0,.335,.025,.337,0xffad00,.012,.32);
      for(let j=0;j<12;j++){
        const a=j*tau/12;
        ball(...b.point(.19*cos(a),.16+.009*sin(4*a),.19*sin(a)),.066,.028,.066,0x4a9b0c,.29,tilt+.21*sin(3*a),10);
      }
      b.rod(.175,.221,.215,.221,0xc83009,.44);
      b.band(.216,.215,.012,0xf69709);
      lathe(b,[[0,.222],[.213,.222],[.229,.236],[.21,.271],[.168,.306],[.102,.331],[0,.344]],0xeaae43);
      for(let j=0;j<18;j++){
        const a=j*2.4,r=.19*Math.sqrt((j+.5)/18);
        ball(...b.point(r*cos(a),.346-1.71*r*r,r*sin(a)),.014,.009,.007,0xffdb7f,.22,a,9);
      }
      break;
    }
    case 'PHANTACi BOTTLE':{
      const b=frame(0,.068,.022,.54,-.35);
      lathe(b,[[0,-.19],[.099,-.19],[.12,-.166],[.12,.246],[.112,.26],[.098,.271],[.098,.298],[0,.3]],0x796145,.46);
      b.rod(.29,.348,.119,.119,ink,.24);
      for(let i=0;i<24;i++){
        const a=i*tau/24;
        b.path([[.119*cos(a),.296,.119*sin(a)],[.119*cos(a),.343,.119*sin(a)]],.005,0x373334,.33,1);
      }
      b.rod(.347,.37,.04,.04,ink);
      b.path([[.02,.364,0],[.19,.389,0],[.212,.345,0],[.198,.29,0]],.012,ink);
      b.path([[.2,.305,0],[.167,.295,0],[.157,.208,0],[.201,.175,0],[.222,.195,0],[.2,.305,0]],.009,0xff851e,.6,16);
      label(b,0,.045,.123,.428,.106,'PHANTACi','#ff931e',-PI/2);
      break;
    }
    case 'CASH':
    case 'MONEY GUN':{
      // Curved paper through the fingers. Give each note a separate bend,
      // margin and seals so that the fan also reads from its narrow edge.
      function note(f,h,w,bend){
        function at(u,v){
          const a=PI*v;
          return f.point((u-.5)*w+bend*sin(a*2.1),h*(v-.35),.033*sin(a*1.8));
        }
        const pos=[],indices=[];
        for(let i=0;i<=14;i++){
          pos.push(...at(0,i/14),...at(1,i/14));
          if(i){const j=i*2;indices.push(j-2,j-1,j,j-1,j+1,j);}
        }
        const paper=new T.BufferGeometry();
        paper.setAttribute('position',new T.Float32BufferAttribute(pos,3));paper.setIndex(indices);
        paper.computeVertexNormals();
        add(paper,0xeef3cd);
        const green=0x63805a;
        for(const u of [.09,.91])line(samples(10,v=>at(u,.041+.918*v)),.0032,green);
        for(const v of [.04,.96])line([at(.09,v),at(.91,v)],.0032,green,.2,1);
        for(const v of [.147,.833]){
          for(const u of [.26,.74])ball(...at(u,v),.013,.017,.005,green,.23,0,9);
          for(const u of [.42,.52,.62])line([at(u,v-.051),at(u,v+.052)],.0032,green,.2,2);
        }
        ball(...at(.5,.574),.044,.049,.009,green);
        ball(...at(.5,.574),.039,.041,.011,0xc5d999);
      }
      if(type==='CASH'){
        for(let i=0;i<3;i++)note(frame(0,.013*i,i*.022+.004,.061+.364*i,-.24),.557,.158,-.038+i*.021);
      }else{
        const g=frame(.064,.26,.06,.838);
        g.box(0,0,0,.532,.193,.132,0xe10080,.022,.5);
        g.box(0,-.099,0,.456,.032,.09,0x96004c,.01,.46);
        g.box(-.148,-.205,0,.103,.232,.083,0xde0084,.018,.43);
        g.box(-.148,-.324,0,.144,.066,.102,0xfb008d,.012,.5);
        g.path([[-.104,-.218,0],[.037,-.215,0],[.063,-.197,0],[.064,-.094,0]],.013,0xc1006e,.41);
        g.box(.266,0,0,.004,.148,.045,ink,0);
        label(g,0,.002,.067,.49,.135,'PHANTACi','#190416');
        note(frame(...g.point(.292,0,0),-.69),.243,.165,-.011);
      }
      break;
    }
    case 'JOKER CARD':
    case 'PLAYING CARDS':{
      const joker=type==='JOKER CARD';
      // Only the uncovered card faces are sampled from the print. The
      // frame, thickness and reverse belong to each free-standing card.
      function face(f,w,h,corners,lower){
        f.box(0,0,0,w,h,.011,ink,.005);
        f.box(0,0,.004,w-.009,h-.01,.009,white,.003);
        const plane=f.shape(new T.PlaneGeometry(w*.943,h*(.97-lower))
          .translate(0,h*((.97+lower)*.5-.5),.009));
        const uv=plane.attributes.uv;
        for(let i=0;i<4;i++){
          const u=.028+uv.getX(i)*.943,v=1-(lower+uv.getY(i)*(.97-lower));
          const at=k=>((1-v)*((1-u)*corners[0][k]+u*corners[1][k])
            +v*((1-u)*corners[2][k]+u*corners[3][k]))/630;
          uv.setXY(i,at(0),1-at(1));
        }
        kit.print(grip,plane,spec);
      }
      if(joker){
        face(frame(.018,.13,.077,.18,-.31),.252,.423,[[493,201],[590,181],[521,358],[617,337]],.36);
      }else{
        for(const [x,y,z,a] of [[.157,.05,.042,-1.12],[.107,.133,.06,-.46]]){
          const f=frame(x,y,z,a,-.18);
          f.box(0,0,0,.194,.341,.012,white,.005);
          f.box(0,0,.006,.17,.311,.004,0x172435,.002);
          for(let j=-4;j<=4;j++){
            const y0=.042*j;
            for(const sign of [-1,1]){
              const x0=Math.max(-.081,-.15-y0),x1=Math.min(.081,.15-y0);
              f.path([[x0,sign*(y0+x0),.009],[x1,sign*(y0+x1),.009]],.0016,0x37485f,.22,1);
            }
          }
        }
        face(frame(-.062,.152,.085,.105,-.16),.198,.345,[[470,197],[543,184],[482,316],[553,308]],.173);
      }
      break;
    }
    case 'GOLD INGOT':{
      const pos=[],ix=[],n=34;
      const rows=[[.001,0,0],[.125,.006,0],[.183,.027,.013],[.208,.072,.039],
        [.244,.125,.11],[.24,.135,.11],[.219,.132,.11],[.155,.069,.028],[.001,.051,0]];
      rows.forEach(([r,y,b],j)=>{
        for(let i=0;i<n;i++){
          const a=tau*i/n,u=cos(a),k=j*n+i,l=j*n+(i+1)%n;
          pos.push(r*u,y+b*u*u,r*.66*sin(a));
          if(j)ix.push(k-n,k,l,l,l-n,k-n);
        }
      });
      const bowl=new T.BufferGeometry();
      bowl.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      bowl.setIndex(ix);bowl.computeVertexNormals();
      add(balance.shape(bowl),0xffa221,1.5);
      ball(...balance.point(0,.112,0),.136,.126,.13,gold,1.45);
      break;
    }
    case 'BASKETBALL':{
      ball(...balance.point(0,.236,0),.238,.238,.238,0xb12528,.45,0,38);
      const stripe=0x331721;
      for(const angle of [-.61,.96]){
        const g=new T.TorusGeometry(.238,.0047,6,46).rotateY(PI/2)
          .rotateZ(angle).translate(0,.236,0);
        add(balance.shape(g),stripe);
      }
      for(const s of [-1,1]){
        const pts=samples(48,t=>{
          const a=t*tau,x=s*(.14+.039*cos(a*2)),r=Math.sqrt(.238**2-x*x);
          return balance.point(x*cos(.55)+r*sin(a)*sin(.55),.236+r*cos(a),-x*sin(.55)+r*sin(a)*cos(.55));
        });
        line(pts,.0047,stripe,.26,48);
      }
      break;
    }
    case 'WINE':{
      const f=frame(0,0,.05,.155);
      f.band(.41,.126,.004,chrome,1.51);
      for(const x of [-.126,.126])f.path([[x,.414,0],[x,.355,0],[x*.92,.268,0]],.003,chrome,1.35);
      f.rod(-.077,.162,.009,.012,chrome,1.5);
      f.rod(-.09,-.075,.079,.03,chrome,1.45);
      lathe(f,[[0,.116],[.054,.137],[.096,.178],[.117,.242],[.127,.331],[0,.331]],0x901321,.84);
      f.path([[0,.288,0],[.08,.419,0],[.159,.469,0],[.262,.445,0],[.311,.401,0]],.048,0xa51720,.78,18);
      for(let j=0;j<3;j++)ball(...f.point(.181+.101*cos(j),.469+.079*sin(j),.013),.023,.011,.021,0xa81720,.85,j);
      f.path([[-.059,.209,.085],[-.075,.256,.091],[-.076,.295,.095]],.004,white,.79);
      break;
    }
    case 'WHIP':{
      const h=frame(.023,.095,.058,.394);
      h.rod(-.18,.173,.045,.037,ink,.32,14);
      for(let j=0;j<=9;j++)h.band(-.163+j*.035,.041-j*.0008,.004,0x353033,.32);
      line([h.point(0,.168,0),[-.134,.417,.061],[-.122,.625,.027],[.012,.762,-.005],
        [.234,.785,-.019],[.44,.692,.036],[.486,.505,.143]],.011,ink,.26,34);
      break;
    }
    case 'TEAPOT':{
      const f=balance,c=0x373538;
      lathe(f,[[0,0],[.115,0],[.167,.023],[.192,.083],[.186,.164],[.148,.221],[.084,.241],[0,.24]],c,.7);
      f.band(.237,.099,.011,ink,.64);
      lathe(f,[[0,.24],[.094,.239],[.094,.25],[.051,.276],[0,.277]],c,.63);
      ball(...f.point(0,.302,0),.035,.036,.035,c,.7);
      f.path([[.153,.186,0],[.25,.218,0],[.263,.148,0],[.211,.082,0],[.159,.064,0]],.018,c,.69,18);
      f.path([[-.117,.081,0],[-.184,.155,0],[-.201,.207,0],[-.245,.24,0]],.029,c,.7);
      f.path([[-.242,.25,0],[-.207,.322,0],[-.236,.382,0],[-.219,.443,0]],.013,white,.08,18);
      break;
    }
    case 'ICE CREAM':{
      const f=frame(.007,.028,.053,.225);
      f.rod(-.19,.268,.009,.142,0xe69543,.27);
      for(let j=0;j<9;j++)for(const s of [-1,1]){
        const pts=samples(13,u=>{
          const r=.018+.125*u,a=tau*j/9+2.2*s*u;
          return f.point(r*cos(a),-.159+.427*u,r*sin(a));
        });
        line(pts,.0045,0xfac075,.24,13);
      }
      for(const [y,r] of [[.302,.18],[.527,.186]]){
        ball(...f.point(0,y,0),r,.167,r,0x91ac2d,.75,0,24,2.3);
        ball(...f.point(-.079,y+.061,.143),.021,.051,.017,0xf6ffb5,.58,-.47,12);
      }
      for(let j=0;j<8;j++){
        const a=tau*j/8;
        ball(...f.point(.118*cos(a),.182,.118*sin(a)),.034,.059+.062*(j%3)*.5,.033,0x95b231,.7,.13*cos(a),12);
      }
      break;
    }
    default:return;
  }
}
