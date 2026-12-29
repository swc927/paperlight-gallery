// The tiny theatre wardrobe. All dimensions are in metres, relative to
// the bear's head, body, upper arms and a separately weighted prop pivot.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const PI=Math.PI,tau=PI*2,signs=[-1,1];
const ivory=0xffefcf,ink=0x262441,gold=0xffbf52,light=0xffe990,leather=0x9e5138;
const mix=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t).getHex();
const vec=p=>new T.Vector3(...p);

// Loft an elliptical profile, with optional offsets at each level. The
// duplicate centre rings close the cuff or crown without a separate mesh.
function loft(rows,n=24){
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

export function dressBear({head,body,arms},spec){
  const {hat,outfit,prop,coat,accent,seed}=spec;
  const edge=mix(coat,ink,.42),lilac=mix(accent,ivory,.46);
  const metal=mix(gold,ivory,.2);
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.68,metalness:.035});
  const parts=[];
  function put(g,c,x=0,y=0,z=0,rz=0,rx=0,ry=0){
    g.deleteAttribute('uv');
    if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
    if(rx)g.rotateX(rx);
    if(ry)g.rotateY(ry);
    if(rz)g.rotateZ(rz);
    g.translate(x,y,z);
    const p=g.attributes.position,col=new T.Color(c);
    const color=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++)col.toArray(color,i*3);
    g.setAttribute('color',new T.BufferAttribute(color,3));parts.push(g);
  }
  function finish(parent,name){
    const geometry=mergeGeometries(parts);
    // Soft contact darkening below the chin, behind the travel case,
    // beneath the crowns and around the gathered sleeve tops.
    const {position,color}=geometry.attributes;
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      let shade=1;
      if(parent===body){
        shade-=.34*T.MathUtils.smoothstep(y,.07,.243);
        shade-=.21*T.MathUtils.smoothstep(Math.abs(x),.142,.247);
        if(z<-.13&&Math.abs(x)<.167)shade*=.84;
      }else if(parent===head){
        shade-=.16*(1-T.MathUtils.smoothstep(y,.25,.412));
      }else if(arms.includes(parent)){
        shade-=.25*T.MathUtils.smoothstep(y,-.02,.082);
      }
      color.setXYZ(i,color.getX(i)*shade,color.getY(i)*shade,color.getZ(i)*shade);
    }
    const mesh=new T.Mesh(geometry,mat);
    mesh.name=name;parent.add(mesh);
    parts.forEach(g=>g.dispose());parts.length=0;
    return mesh;
  }
  function bead(c,x,y,z,w,h=w,d=w,rz=0,n=10){
    put(new T.SphereGeometry(1,n,Math.max(5,n/2|0)).scale(w,h,d),c,x,y,z,rz);
  }
  function block(c,x,y,z,w,h,d,r=.005,rz=0,rx=0){
    put(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),c,x,y,z,rz,rx);
  }
  function tube(c,r,points,loop=false,n=0){
    const path=new T.CatmullRomCurve3(points.map(vec),loop);
    put(new T.TubeGeometry(path,n||Math.max(4,points.length*2),r,6,loop),c);
  }
  function hem(c,y,w,d,r,x=0,z=0){
    tube(c,r,Array.from({length:16},(_,i)=>[x+w*Math.sin(tau*i/16),y,z+d*Math.cos(tau*i/16)]),true);
  }
  function button(x,y,z,r=.014){
    bead(ink,x,y,z,r*1.08,r*1.08,.008);
    bead(gold,x,y,z+.006,r,r,.008);
    bead(light,x-r*.2,y+r*.24,z+.012,r*.49,r*.35,.003);
  }
  function ribbon(x,y,z,c,s=.085){
    for(const a of signs){
      bead(c,x+a*s*.52,y+.004,z,s*.49,s*.36,s*.25,a*.28);
      bead(mix(c,ink,.25),x+a*s*.46,y,z+s*.18,s*.22,s*.09,s*.07,a*.27);
    }
    bead(mix(c,ivory,.27),x,y,z+.009,s*.26,s*.28,s*.28);
  }
  function blossom(x,y,z,c,r=.051){
    for(let j=0;j<5;j++){
      const a=j*tau/5;
      bead(c,x+Math.sin(a)*r*.57,y+Math.cos(a)*r*.57,z,r*.34,r*.5,r*.22,-a,8);
    }
    bead(gold,x,y,z+.011,r*.34,r*.34,r*.28);
  }

  // Loose, rounded hems leave space for the plush belly and walking legs.
  const w=outfit===4 ? .296 : outfit===0 ? .27 : .246;
  const bottom=outfit===4 ? -.19 : outfit===0 ? -.256 : -.237;
  const shell=outfit===5?ivory:coat;
  put(loft([[bottom,0,0],[bottom,w-.018,.184],[bottom+.012,w,.19],
    [-.1,w-.001,.209],[0,.251,.205],[.085,.244,.197],[.15,.224,.179],
    [.193,.198,.156],[.215,.181,.137],[.237,.143,.116],[.258,.128,.094],[.272,0,0]],32),shell);
  hem(edge,bottom+.017,w,.19,.012);
  hem(outfit===1?ivory:accent,bottom+.036,w-.001,.193,.006);
  hem(edge,.166,.216,.168,.022);
  for(const a of signs){
    if(outfit===0){
      // Apron shoulder tapes, patch pockets and paint daubs.
      tube(edge,.022,[[a*.105,.19,-.111],[a*.118,.196,0],[a*.122,.17,.148],[a*.118,.07,.181]]);
      block(edge,a*.091,-.1,.201,.125,.099,.037,.015);
      block(lilac,a*.091,-.057,.226,.121,.015,.012);
      bead(a<0?accent:ivory,a*.094,-.1,.222,.023,.017,.008);
      button(a*.119,.081,.194);
    }else if(outfit===1){
      tube(edge,.012,[[a*.171,-.06,.154],[a*.134,-.1,.179],[a*.099,-.146,.194]]);
      if(a<0)hem(ivory,.168,.236,.189,.006);
    }else if(outfit===2){
      tube(ink,.04,[[a*.155,.126,-.114],[a*.172,.189,0],[a*.172,.128,.141],[a*.085,.063,.192],[0,.018,.199]]);
      tube(ivory,.008,[[a*.178,.139,.178],[a*.091,.079,.23],[a*.022,.031,.231]]);
    }else if(outfit===3){
      bead(edge,a*.105,-.122,.184,.08,.058,.025);
      block(accent,a*.105,-.099,.207,.126,.028,.022,.01);
      button(a*.103,-.105,.216,.01);
    }else if(outfit===4){
      tube(ivory,.012,[[a*.22,.034,.101],[a*.17,.009,.156],[a*.085,-.038,.195],[0,-.092,.212]]);
      tube(accent,.014,[[a*.23,.009,.096],[a*.17,-.027,.159],[a*.088,-.077,.203],[0,-.133,.201]]);
      for(let j=0;j<7;j++){
        const angle=(j+.25)*PI/7;
        bead(j%2?accent:ivory,a*.286*Math.sin(angle),bottom-.014,.18*Math.cos(angle),.017,.031,.018);
      }
    }else{
      bead(coat,a*.084,-.052,.145,.144,.184,.079,a*-.21,18);
      tube(edge,.023,[[a*.131,.161,.153],[a*.103,.092,.202],[a*.024,-.027,.216]]);
      tube(gold,.005,[[a*.161,-.062,.214],[a*.09,-.102,.227],[a*.012,-.075,.22]]);
    }
  }
  if(outfit===0){
    ribbon(0,.108,.204,accent,.078);
    for(const a of signs){
      for(let j=0;j<5;j++){
        block(lilac,a*.09+(j-2)*.019,-.134,.22,.011,.004,.003,0);
      }
    }
  }
  if(outfit===1){
    tube(edge,.011,[[0,.154,.183],[0,.034,.206],[0,-.107,.21],[0,-.219,.193]]);
    for(let i=0;i<4;i++)button(0,.1-i*.09,.215,.011);
    blossom(-.113,.052,.18,ivory,.045);
  }
  if(outfit===2){
    ribbon(0,.041,.236,accent,.093);
    for(const a of signs)block(accent,a*.031,-.016,.232,.035,.107,.016,.006,.35*a);
  }
  if(outfit===3){
    hem(accent,.157,.21,.164,.042);
    hem(lilac,.151,.244,.205,.007);
    for(let i=0;i<3;i++){
      const y=.07-.09*i;
      block(ink,0,y,.211,.14,.016,.016,.004);
      block(metal,0,y,.218,.075,.026,.021,.01,.08);
    }
  }
  if(outfit===4)blossom(0,.094,.2,accent,.066);
  if(outfit===5){
    ribbon(0,.1,.208,accent);
    for(let j=0;j<2;j++)button(0,-.073-.068*j,.222,.011);
  }
  for(const sign of signs){
    tube(leather,.015,[[sign*.179,.135,.044],[sign*.18,.19,.036],
      [sign*.18,.19,-.047],[sign*.157,.121,-.147],[sign*.133,.066,-.20],
      [sign*.11,.007,-.211],[sign*.083,-.061,-.204]]);
    tube(metal,.003,[[sign*.161,.135,-.147],[sign*.154,.111,-.173],[sign*.144,.082,-.202]],false,4);
    block(metal,sign*.135,.082,-.192,.044,.029,.032,.004);
  }
  finish(body,'Tailored coat');
  for(const arm of arms){
    const side=arm===arms[0]?-1:1;
    const sleeve=outfit===1||outfit===5?ivory:coat;
    put(loft([[-.232,0,0],[-.232,.09,.092],[-.207,.102,.102],[-.105,.11,.106],
      [.006,.103,.097],[.064,.082,.078],[.081,.033,.04],[.085,0,0]],16),sleeve);
    hem(outfit===1?coat:edge,-.21,.097,.097,.014);
    hem(outfit===2?ivory:accent,-.181,.103,.101,.007);
    // Round cuff patch faces outwards when the arm swings forward.
    bead(edge,.106*side,-.071,0,.011,.045,.046,0,14);
    bead(lilac,.113*side,-.071,0,.009,.035,.036,0,14);
    block(coat,.123*side,-.071,0,.004,.033,.033,.001,0,PI/4);
    finish(arm,'Sleeve');
  }

  // Offset crowns clear both ears. Each silhouette can be read from behind.
  const crown=hat===2?lilac:coat;
  if(hat===0){
    put(loft([[.299,0,0],[.301,.237,.224],[.328,.248,.23],
      [.367,.301,.265,-.038],[.408,.282,.252,-.07],[.447,.183,.181,-.079],
      [.468,.081,.09,-.08],[.471,0,0,-.082]],30),crown);
    hem(edge,.317,.241,.225,.014);
    hem(accent,.33,.25,.233,.006);
    bead(edge,-.078,.479,0,.019,.033,.02,-.24);
    button(-.155,.385,.243,.026);
    bead(metal,-.189,.409,.234,.042,.012,.012,-.68);
  }else if(hat===1){
    put(loft([[.252,0,0],[.251,.282,.279],[.289,.285,.274],
      [.321,.25,.251],[.366,.235,.222],[.432,.174,.181],[.485,.109,.103],
      [.503,.049,.05],[.515,0,0]],28),crown);
    hem(edge,.285,.27,.263,.038);
    hem(lilac,.34,.241,.236,.013);
    hem(accent,.373,.226,.216,.01);
    for(let i=0;i<22;i++){
      const a=tau*i/22;
      tube(mix(edge,crown,.55),.006,[[.301*Math.sin(a),.266,.292*Math.cos(a)],
        [.31*Math.sin(a),.284,.3*Math.cos(a)],[.305*Math.sin(a),.304,.292*Math.cos(a)]],false,3);
    }
    bead(lilac,0,.524,0,.091,.084,.085,0,18);
    for(let i=0;i<10;i++){
      const a=tau*i/10;
      bead(i%4?lilac:accent,.073*Math.sin(a),.524+.027*Math.sin(a*3),.069*Math.cos(a),.026);
    }
    block(ivory,0,.285,.303,.089,.058,.016);
    block(accent,0,.285,.315,.028,.028,.007,.003,.785);
  }else if(hat===2){
    // Wreath follows the curve of the skull, flowers face both aisles.
    hem(0x497d57,.269,.323,.287,.019);
    for(const a of signs){
      for(let i=-2;i<=2;i++){
        const x=i*.105,z=a*.284*Math.sqrt(1-(x/.323)**2),y=.265+.01*Math.cos(i*4);
        const color=[ivory,accent,lilac,accent,ivory][i+2];
        bead(0x57976c,x-.043,y+.039,z,.054,.019,.023,-.68,8);
        bead(0x8ac471,x+.046,y+.027,z,.046,.018,.023,.35,8);
        blossom(x,y,z+a*.023,color,i%2?.064:.057);
        if(a<0)bead(gold,x,y,z-.038,.023);
      }
    }
    for(const a of signs){
      bead(0x4f9364,a*.272,.275,.189,.068,.027,.03,a*.21);
      bead(0x80b85f,a*.275,.296,.182,.063,.019,.02,a*.65);
    }
  }else if(hat===3){
    put(loft([[.243,0,0],[.249,.289,.273],[.284,.291,.276],[.327,.273,.256],
      [.38,.221,.211],[.413,.173,.155],[.45,.093,.081],[.462,0,0]],32),crown);
    for(let j=0;j<6;j++){
      const a=(j+.5)*tau/6;
      tube(edge,.004,[[0,.463,0],[.158*Math.sin(a),.424,.147*Math.cos(a)],
        [.227*Math.sin(a),.38,.214*Math.cos(a)],[.274*Math.sin(a),.329,.257*Math.cos(a)],
        [.292*Math.sin(a),.253,.275*Math.cos(a)]]);
    }
    bead(edge,0,.458,0,.033,.018,.033);
    hem(edge,.26,.29,.27,.013);
    bead(edge,0,.245,.227,.264,.019,.193,0,28);
    bead(accent,0,.253,.242,.255,.018,.182,0,28);
    bead(edge,0,.349,.24,.07,.065,.022,0,16);
    bead(ivory,0,.35,.248,.056,.053,.02,0,16);
    block(coat,0,.349,.266,.048,.048,.008,.004,.785);
    block(leather,0,.268,-.275,.142,.042,.016);
    for(const a of signs)bead(gold,a*.053,.267,-.286,.008);
  }else if(hat===4){
    bead(ink,0,.324,0,.312,.022,.28,0,28);
    hem(metal,.323,.302,.27,.008);
    put(loft([[.321,0,0],[.323,.228,.207],[.425,.207,.191],
      [.558,.237,.213],[.571,.238,.214],[.58,.223,.202],[.58,0,0]],32),edge);
    hem(ink,.565,.237,.21,.009);
    put(loft([[.342,.234,.213],[.408,.22,.201]]),accent);
    hem(metal,.406,.218,.2,.006);
    for(const a of signs){
      block(light,0,.374,a*.219,.058,.058,.008,.004,.785);
      block(edge,0,.374,a*.226,.036,.036,.009,.004,.785);
    }
    bead(lilac,-.192,.428,.145,.024,.113,.025,.51);
    bead(ivory,-.209,.395,.135,.024,.084,.024,.91);
    button(-.15,.373,.16,.038);
  }else if(hat===5){
    // The aviator lenses rest well above the brow.
    hem(leather,.186,.347,.293,.03);
    hem(ink,.178,.363,.312,.013);
    tube(leather,.027,[[-.062,.2,.28],[0,.224,.324],[.062,.2,.28]]);
    for(const a of signs){
      put(new T.TorusGeometry(.102,.023,8,24),leather,a*.13,.224,.28,0,-.32,a*.3);
      put(new T.TorusGeometry(.09,.013,8,24),gold,a*.133,.23,.295,0,-.32,a*.3);
      put(new T.SphereGeometry(1,20,12).scale(.091,.091,.029),0x29627e,a*.134,.232,.296,0,-.32,a*.3);
      bead(0x7bdeeb,a*.131-.024,.266,.311,.035,.019,.012,.52);
      bead(ivory,a*.131+.036,.249,.321,.009);
      bead(metal,a*.242,.194,.237,.017);
    }
    block(metal,0,.185,-.321,.111,.071,.018);
    block(leather,0,.185,-.333,.089,.047,.016);
  }else if(hat===6){
    // Paired folds of a paper boat, each facet has its own normal.
    function fold(c,a,b,d){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...d,...b,...a,...d],3));
      g.computeVertexNormals();put(g,c);
    }
    for(const a of signs){
      const peak=[0,.568,0],base=[0,.311,a*.168];
      for(const k of signs){
        const end=[k*.397,.436,0],chine=[k*.218,.309,a*.093];
        fold(k===a?ivory:0xe7c59e,peak,[k*.257,.345,0],base);
        fold(k===a?0xffdfaa:ivory,base,chine,end);
        fold(k===a?0xffe2b9:0xffeeda,base,[0,.414,a*.211],end);
        tube(accent,.007,[[0,.383,a*.2],[k*.156,.396,a*.121],[k*.351,.422,a*.023]]);
        tube(0xda9b61,.004,[[0,.414,a*.211],[k*.125,.421,a*.145],end]);
      }
      block(edge,0,.365,.195*a,.058,.058,.009,.003,.785);
      block(gold,0,.365,.206*a,.04,.04,.013,.003,.785);
    }
  }else{
    bead(0xca864b,0,.289,0,.382,.023,.345,0,32);
    hem(0xf5c071,.287,.375,.338,.009);
    for(let i=0;i<5;i++)hem(0xffd797,.307,.252+i*.024,.223+i*.023,.009);
    put(loft([[.293,.239,.214],[.4,.236,.21],[.427,.211,.191],[.43,0,0]],28),0xf5bd73);
    for(let i=0;i<3;i++)hem(0xffda8d,.382+.014*i,.234-i*.005,.209-i*.005,.007);
    put(loft([[.31,.245,.221],[.368,.244,.217]]),accent);
    hem(edge,.367,.245,.219,.006);
    ribbon(.115,.343,.228,coat,.072);
  }
  // Five crossed stitches curve behind the left ear. Place each endpoint
  // on the local ellipsoid so the seam stays fixed as the head nods.
  function stitch(x,y){
    return [x,y,-.344*Math.sqrt(1-(x/.414)**2-(y/.369)**2)-.002];
  }
  const thread=mix(spec.fur,ivory,.62);
  for(let i=0;i<5;i++){
    const x=-.308+.025*i,y=.08-.038*i;
    for(const a of signs){
      const u=.014*a+.005,v=.006*a-.015;
      tube(thread,.0042,[stitch(x-u,y-v),stitch(x,y),stitch(x+u,y+v)],false,2);
    }
  }
  finish(head,'Headpiece');

  // Tools and travel accessories hang from tapes stitched to the shoulders.
  const mount=new T.Group();
  mount.position.set(0,.118,-.18);body.add(mount);
  const chestnut=mix(leather,ink,.22);
  function buckle(x,y,z){
    block(gold,x,y,z,.057,.049,.019,.005);
    block(chestnut,x,y,z-.01,.039,.028,.01,.003);
    block(metal,x,y+.008,z-.018,.007,.024,.006,0);
  }
  if(prop===0){
    // Three loaded brushes in a leather folio.
    for(let j=0;j<3;j++){
      const x=(j-1)*.077,a=(1-j)*.225;
      block(j===1?gold:chestnut,x,-.076,-.082,.026,.268,.021,.005,a);
      block(metal,x+(j-1)*.032,.057,-.082,.03,.052,.025,.004,a);
      bead([0xff7666,0x38c4c7,0xfec649][j],x+(j-1)*.038,.103,-.082,.023,.044,.02,a);
    }
    block(chestnut,0,-.207,-.071,.339,.227,.125,.025);
    block(leather,0,-.178,-.141,.346,.133,.032,.018);
    for(let i=-5;i<=5;i++)block(metal,i*.025,-.292,-.134,.015,.004,.004,0);
    block(accent,0,-.159,-.161,.337,.022,.012,.006);
    block(chestnut,0,-.212,-.16,.05,.133,.022);
    buckle(0,-.22,-.182);
    for(const a of signs)bead(gold,a*.137,-.212,-.159,.011);
  }else if(prop===1){
    // Enamel rangefinder with a raised shutter, milled dial and lens rings.
    block(ink,0,-.15,-.085,.336,.199,.108,.024);
    block(ivory,0,-.091,-.089,.337,.061,.115,.014);
    block(accent,.031,-.18,-.134,.204,.124,.023,.006);
    block(ink,-.089,-.093,-.145,.095,.035,.019,.006);
    block(light,-.089,-.093,-.156,.059,.018,.01,.002);
    block(ink,.046,-.06,-.071,.096,.069,.076,.008);
    for(const a of signs){
      put(new T.CylinderGeometry(.026,.026,.018,12),metal,a*.123,-.056,-.085);
      put(new T.CylinderGeometry(.022,.022,.012,12),a<0?accent:ink,a*.123,-.043,-.085);
    }
    for(const [r,z,c] of [[.093,-.151,ink],[.083,-.168,ivory],[.071,-.186,ink],[.057,-.198,0x36609a],[.037,-.207,0x242442]]){
      put(new T.CylinderGeometry(r,r,.021,24),c,.029,-.158,z,0,PI/2);
    }
    bead(0xa2ede9,.047,-.134,-.216,.017,.017,.009);
    bead(ivory,-.001,-.183,-.214,.007);
  }else if(prop===2){
    block(chestnut,0,-.19,-.069,.297,.24,.127,.028);
    block(accent,0,-.21,-.126,.237,.145,.062,.019);
    block(gold,0,-.181,-.164,.19,.012,.012,0);
    put(new T.CylinderGeometry(.076,.076,.368,22),ivory,0,-.067,-.112,PI/2);
    for(const a of signs){
      for(const [r,l,c] of [[.058,.185,leather],[.043,.187,ivory],[.028,.189,gold],[.016,.191,chestnut]]){
        put(new T.CylinderGeometry(r,r,.003,20),c,a*l,-.067,-.112,PI/2);
      }
      put(new T.CylinderGeometry(.081,.081,.035,16),leather,a*.102,-.067,-.112,PI/2);
      block(leather,a*.102,-.176,-.171,.035,.154,.017);
      buckle(a*.102,-.216,-.18);
    }
  }else if(prop===3){
    tube(ink,.014,[[-.065,-.064,-.059],[-.048,.016,-.059],[.048,.016,-.059],[.065,-.064,-.059]]);
    block(ink,0,-.166,-.097,.322,.316,.156,.054);
    block(accent,0,-.115,-.131,.309,.179,.118,.046);
    block(leather,0,-.228,-.164,.257,.14,.091,.029);
    block(metal,0,-.201,-.21,.212,.011,.011,0);
    block(gold,.075,-.217,-.216,.018,.038,.012,.003,.27);
    block(ivory,0,-.104,-.19,.084,.084,.014,.007,PI/4);
    for(const a of signs)block(ink,a*.015,-.104,-.2,.011,.042,.008,.002);
  }else if(prop===4){
    block(edge,0,-.15,-.051,.263,.313,.077,.01);
    block(0xffe2a6,0,-.15,-.054,.249,.293,.073,.005);
    block(mix(ivory,accent,.23),0,-.15,-.093,.262,.308,.019,.01);
    block(accent,-.079,-.153,-.107,.015,.311,.01,.003);
    for(let j=0;j<7;j++){
      put(new T.TorusGeometry(.031,.006,6,10),metal,.132,j*.04-.271,-.077,0,PI/2);
    }
    blossom(.017,-.119,-.11,accent,.054);
    bead(gold,.017,-.119,-.126,.019);
    block(ink,.017,-.216,-.104,.109,.01,.008,0);
    block(ink,.017,-.231,-.104,.075,.005,.008,0);
    block(gold,.036,-.324,-.064,.026,.072,.012,.004,.1);
  }else{
    block(chestnut,0,-.177,-.066,.244,.276,.127,.022);
    // Fitted velvet case, with brass piping and two clasps.
    const profile=[[-.361,0,0],[-.353,.075,.067],[-.324,.118,.074],
      [-.258,.127,.076],[-.197,.09,.076],[-.172,.114,.076],[-.097,.109,.069],
      [-.064,.056,.062],[.081,.053,.058],[.103,.04,.045],[.105,0,0]];
    put(loft(profile,22),ink,0,0,-.156);
    put(loft(profile.map(([y,w,d])=>[y,w*.89,d*.97]),22),edge,0,0,-.168);
    for(const a of signs){
      tube(gold,.005,profile.map(([y,w,d])=>[a*w*.78,y,-.167-d*.69]));
      block(metal,a*.115,-.157,-.18,.028,.036,.014,.004);
    }
    block(0xffe5bd,0,-.267,-.25,.056,.056,.009,.005,.785);
    block(accent,0,-.267,-.256,.031,.031,.006,0,.785);
  }
  finish(mount,'Travel kit');
  const offset=[-.07,.045,-.09,0,.24,-.39][prop];
  return (t,pace,beat)=>{
    mount.rotation.z=offset+.018*Math.sin(seed+t*2.3)+pace*.136*Math.sin(beat-.68);
    mount.rotation.x=.04+pace*(.07+.061*Math.sin(2*beat+.28));
  };
}
