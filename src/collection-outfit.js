// The front and back share a continuous textile around the waist. Each
// sleeve uses the lower portion of that fabric atlas, on its own joint.
import * as T from 'three';

const looks=new Map([
  ['CLASSIC SOUVENIR JACKET',['souvenir',0x30221d,0xe7be87]],
  ['PHC ART SWEATER',['art',0xff721c,0xfff7ed]],
  ['PHANTACi JERSEY TANK',['tank',0x211f24,0xe90094]],
  ['STICKERS COACH JACKET',['coach',0x803b44,0xddbeb2]],
  ['SPLICE ZEBRA PATTERN HOODIE',['zebra',0x1c1b1c,0xffffff]],
  ['FABRIC SPLICING HOODIE',['splice',0x155396,0xffbd41]],
  ['TMRL FUNCTIONAL M65 JACKET',['field',0x2d2c2e,0xf6800c]],
  ['HIGH VOLTAGE WORK MA-1',['paint',0xf4f4f1,0xfa5049]],
  ['NUNCHUCKS DENIM JACKET',['script',0x4278a3,0xf5ffff]],
  ['PATCHWORK DENIM JACKET',['patch',0x064189,0x8cc6ff]],
  ['ARTIST JAY ZIP THROUGH',['artist',0xf6b6c8,0x919cd1]],
  ['TANG SUIT',['tang',0xba2e08,0xe9ad70]],
  ['MAGICIAN SUIT',['magic',0x252328,0xffffff]],
  ['RACING SUIT',['race',0xffffff,0xe0383b]],
  ['SCHOOL UNIFORM',['school',0x365138,0xef9315]]
]);
const look=t=>looks.get(t.Clothes)??looks.get('CLASSIC SOUVENIR JACKET');
export const outfitPalette=t=>look(t).slice(1);
const black=0x100e14,cream=0xfffcf5,steel=0xcbd1da,gold=0xe1b256;
const {sin,cos,PI}=Math, halves=[-1,1],TAU=2*PI;
const hex=c=>'#'+c.toString(16).padStart(6,'0');
const swatches=new Map();

// One texture per cut, shared even when the album repeatedly rebuilds its
// models. All marks are drawn in fabric space, so no bag, arm or character
// background can leak into the cloth when a shoulder swings forward.
function fabric(key,base,accent){
  if(swatches.has(key))return swatches.get(key);
  const atlas=document.createElement('canvas');
  atlas.width=1024;atlas.height=512;
  const ctx=atlas.getContext('2d');
  let seed=3321;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function paint(sleeve){
    ctx.save();
    ctx.translate(sleeve?214:512,sleeve?320:0);
    if(sleeve)ctx.scale(.61,.6);
    const w=sleeve?350:512;
    ctx.beginPath();ctx.rect(-w,0,w*2,320);ctx.clip();
    const rect=(x,y,a,b,c)=>{ctx.fillStyle=hex(c);ctx.fillRect(x,y,a,b)};
    function path(d,c,stroke=0){
      if(stroke){ctx.strokeStyle=hex(c);ctx.lineWidth=stroke;ctx.stroke(new Path2D(d))}
      else{ctx.fillStyle=hex(c);ctx.fill(new Path2D(d))}
    }
    function mark(x,y,a,b,c,n=5){
      ctx.beginPath();
      for(let j=0;j<2*n;j++){
        const t=PI*j/n,r=j%2?.42:1;
        ctx.lineTo(x+a*r*sin(t),y-b*r*cos(t));
      }
      ctx.fillStyle=hex(c);ctx.fill();
    }
    function label(t,x,y,h,c,style='900'){
      ctx.textAlign='center';ctx.font=style+' '+h+'px Arial, sans-serif';ctx.fillStyle=hex(c);
      ctx.fillText(t,x,y);
    }
    rect(-w,0,w*2,320,base);
    if(key==='tank'){
      for(const x of [-402,-155,20,190,410])mark(x,102+134*rand(),115,103,accent);
      label('PHANTACi',0,154,49,cream);
      label('18',0,266,119,cream);
    }else if(key==='zebra'){
      for(let j=-16;j<=16;j++){
        const x=35*j;
        ctx.save();ctx.translate(x,0);
        ctx.scale(1+rand()*.55,1);
        path('M-92 -2 C-25 98 98 87 26 240 Q4 270 4 327 L22 327 Q14 289 48 229 C111 97 -3 103 -69 -2Z',cream);
        ctx.restore();
      }
      if(sleeve)rect(-w,115,w*2,98,0);
      else label('PHANTACi',0,151,32,0xb0f665);
    }else if(key==='splice'){
      if(!sleeve){
        for(const x of [-264,264]){
          ctx.save();ctx.translate(x,0);
          path('M-180 243Q-61 76 -75 0H75Q61 76 180 243',accent);
          ctx.restore();
        }
        rect(-w,183,2*w,99,0x308ed0);
        rect(-w,167,2*w,31,cream);
        path('M-112 284 Q-52 200 -55 180H55Q52 200 112 284',base);
        label('PHANTACi',0,137,27,cream);
      }else{
        rect(-w,0,w*2,132,accent);
        rect(-w,139,w*2,111,0x3297ce);
        path('M-60 150L33 171L104 301H21Z',cream);
      }
    }else if(key==='paint'||key==='artist'||key==='art'){
      const art=key==='art',artist=key==='artist';
      if(art){
        path('M-520 92L-170 141L130 191L520 93V322H-520Z',0x414865);
        path('M-530 87L-140 123L125 167L515 72',cream,37);
        for(let j=-500;j<516;j+=131){
          ctx.save();ctx.translate(j,40+150*rand());
          path('M-24 0Q-12 -38 12 0T48 0',0x1e1d21,17);ctx.restore();
        }
      }
      const tones=artist?[0x685057,0xb52547,accent,0xe98090,0xeed885,0x211f22]:
        art?[0x24222a,cream,0xf73b10]:[accent,0x454345,0x477da5,0xf7e549,0x392f3a];
      for(let i=0;i<(art?12:46);i++){
        const x=(rand()*2-1)*w,y=rand()*320,r=15+rand()*39,c=tones[i%tones.length];
        for(let j=0;j<62;j++){
          const a=rand()*TAU,d=rand()*r;
          ctx.globalAlpha=.31+rand()*.6;
          ctx.beginPath();ctx.arc(x+sin(a)*d,y+cos(a)*d,r*(.02+rand()*.41)*(1-d/r*.64),0,TAU);
          ctx.fillStyle=hex(c);ctx.fill();
        }
      }
      ctx.globalAlpha=1;
      if(artist&&!sleeve){
        ['The world is','my canvas','and I create'].forEach((s,j)=>label(s,-84,199+j*22,17,0xffbe31,'italic bold'));
      }
    }else if(key==='script'){
      for(let i=0;i<9;i++){
        const x=rand()*w*2-w,y=rand()*320;
        for(let j=0;j<5;j++)path('M'+(x+rand()*22)+' '+(y+j*4)+'l42 -12',0xe3b980,2);
      }
      const words='雙截棍自由自在功夫手心裡';
      for(let i=0;i<6;i++)for(let j=-9;j<=9;j++){
        ctx.save();ctx.translate(j*62+rand()*14,i*60+rand()*12);ctx.rotate(rand()-.5);
        label(words[(i*4+j+9)%words.length],0,28,33,cream,'bold');ctx.restore();
      }
      if(!sleeve){
        rect(-38,20,76,300,0x0c263d);
        for(let i=0;i<7;i++)for(let j=0;j<5;j++){
          ctx.beginPath();ctx.arc((i%2?12:-12)+j,58+i*42,22-j*4,0,TAU);
          ctx.strokeStyle=hex([0x1e515c,0x865047][j%2]);ctx.lineWidth=1;ctx.stroke();
        }
      }
    }else if(key==='patch'){
      if(sleeve)rect(-w,0,w*2,320,accent);
      else{
        rect(-93,0,61,300,accent);rect(20,0,52,300,accent);
        rect(167,0,185,320,accent);rect(-460,0,160,228,accent);
        for(const x of [-96,-31,18,73])for(let j=0;j<320;j+=14)rect(x,j,3,8,0xf1b843);
      }
    }else if(key==='tang'){
      for(let j=-5;j<=5;j++)for(let k=0;k<4;k++){
        ctx.save();ctx.translate(j*122+(k%2?59:0),k*102+48);
        for(let i=0;i<4;i++){
          path('M0 0Q-28 -7 -22 -24 C-43 -34 -6 -57 -14 -34 Q-12 -27 -7 -29 C-7 -50 7 -50 7 -29 Q12 -27 14 -34 C6 -57 43 -34 22 -24 Q28 -7 0 0',accent,2.5);ctx.rotate(PI/2);
        }
        ctx.restore();
      }
    }else if(key==='race'){
      rect(-w,212,w*2,103,accent);
      if(!sleeve)label('PHANTACi',0,173,43,0x1e6ca9);
      for(const x of [-270,270])rect(x-50,0,100,320,0x2d649f);
    }else if(key==='coach'&&!sleeve){
      rect(-w,0,2*w,187,0x575759);
      for(let i=-w;i<w+24;i+=19){
        ctx.beginPath();ctx.arc(i,187+rand()*6,15,0,TAU);ctx.fillStyle=hex(accent);ctx.fill();
      }
      rect(-9,0,18,320,accent);label('PHANTACi',101,165,14,cream);
    }
    if(!sleeve&&['magic','school'].includes(key)){
      path('M-90 0H90L0 258Z',cream);
      if(key==='school'){
        path('M-26 32H26L11 79L22 168L0 197L-22 168L-11 79Z',accent);
        path('M-20 110L20 95M-20 143L20 128',cream,5);
      }
      for(const a of halves){
        ctx.save();ctx.scale(a,1);
        path('M2 269L118 127L84 112L114 69L69 30Z',base);
        path('M2 269L118 127L84 112L114 69L69 30',key==='school'?cream:black,4);ctx.restore();
      }
    }
    // Tailored panels follow the atlas around the waist and sleeves. A
    // shaded welt and interrupted topstitching stay legible at portrait zoom.
    const denim=key==='patch'||key==='script', thread=denim?0xeeb660:cream;
    function seam(d){
      ctx.globalAlpha=.32;path(d,0x0c0712,5);
      ctx.save();ctx.translate(2,2);ctx.globalAlpha=denim?.8:.48;
      ctx.setLineDash([5,3]);path(d,thread,1.6);
      ctx.restore();
    }
    for(const sign of halves){
      ctx.save();ctx.scale(sign,1);
      seam(sleeve?'M205 0 Q150 119 178 302':'M186 0 Q254 114 240 292');
      if(!sleeve)seam('M105 35 Q275 120 515 91');
      // Broad cloth folds under the arms taper towards the centre.
      for(let j=0;j<3;j++){
        const y=174+j*34;
        ctx.save();ctx.translate(0,y);
        ctx.globalAlpha=.14;
        path('M265 -33 Q190 -11 58 18 Q171 1 265 -8Z',0x100e14);
        ctx.globalAlpha=.09;
        path('M265 -8 Q171 1 58 18 Q178 6 249 5Z',cream);
        ctx.restore();
      }
      ctx.restore();
    }
    // A seam rolls into the underlying textile, with a shaded selvage,
    // then paired bars and a warm edge. Keep all strokes in fabric space.
    ctx.save();
    const fold=ctx.createLinearGradient(0,0,0,316);
    fold.addColorStop(0,'#130e21a8');fold.addColorStop(.32,'#1c132200');
    fold.addColorStop(.68,'#fdf1d509');fold.addColorStop(1,'#170b224c');
    ctx.globalAlpha=1;ctx.fillStyle=fold;ctx.fillRect(-w,0,w*2,316);ctx.restore();
    if(!sleeve&&['patch','script','coach','souvenir','field','paint','race'].includes(key)){
      for(const sign of halves){
        ctx.save();ctx.scale(sign,1);
        const line='M159 67Q208 139 195 213L186 284';
        ctx.globalAlpha=.21;path(line,black,12);ctx.globalAlpha=.32;path(line,cream,2);
        ctx.setLineDash([6,4]);ctx.globalAlpha=denim?.72:.42;
        ctx.translate(5,0);path(line,thread,1.7);
        ctx.translate(-10,0);path(line,thread,1.7);
        ctx.restore();
      }
    }
    const hem=sleeve?278:286;
    for(const y of [hem-6,hem])seam('M-'+w+' '+y+'H'+w);
    ctx.globalAlpha=.22;rect(-w,hem,2*w,42,black);
    ctx.globalAlpha=.14;
    for(let i=-w;i<w;i+=5)rect(i,hem+2,2,34,cream);
    if(!sleeve&&['souvenir','artist','paint','field','race'].includes(key)){
      ctx.globalAlpha=.8;
      for(let j=53;j<300;j+=5)rect(j%2?-6:2,j,4,2.5,steel);
    }
    ctx.restore();
  }
  paint(false);paint(true);
  const tex=new T.CanvasTexture(atlas);
  tex.colorSpace=T.SRGBColorSpace;tex.userData.keep=true;tex.anisotropy=4;
  swatches.set(key,tex);
  return tex;
}

// The rear seam is duplicated so interpolation never crosses the artwork.
function shell(rows,n=28,sleeve=false,folds=false){
  const pos=[],uv=[],idx=[];
  for(const [j,[y,w,d]] of rows.entries()){
    const v=(y-rows[0][0])/(rows.at(-1)[0]-rows[0][0]);
    for(let i=0;i<=n;i++){
      const u=i/n,a=(u-.5)*TAU,k=pos.length/3;
      // Slight gathering above the cuff or waistband. Fixed collar and hems
      // keep the textile closed where it meets the solid trim.
      const gather=folds&&v>.14&&v<.8?sin((v-.14)*PI/.66)**2:0;
      const wave=sin((sleeve?6:10)*a+v*7),pleat=sin(v*31+2*cos(a*3));
      const bulge=gather*(.008*wave+.006*pleat);
      pos.push((w+bulge)*sin(a),y+gather*wave*.007,(d+bulge)*cos(a));
      if(sleeve)uv.push((2+u*424)/1024,(2+v*188)/512);
      else uv.push(u,(194+v*316)/512);
      if(i&&j)idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();
  const normals=g.getAttribute('normal');
  for(let i=0;i<pos.length/3;i+=n+1){
    const v=new T.Vector3().fromBufferAttribute(normals,i).add(new T.Vector3().fromBufferAttribute(normals,i+n)).normalize();
    normals.setXYZ(i,v.x,v.y,v.z);normals.setXYZ(i+n,v.x,v.y,v.z);
  }
  return g;
}

// The portraits with raised hoods have a cloth silhouette around the
// cheeks. Roll the fabric over the rear half of the same superellipsoid
// as the skull. Leave a face opening and a piped edge beneath the hat.
function raisedHood(head,key,atlas,{print,tube,add}){
  const zebra=key==='zebra',denim=key==='script',base=zebra?black:denim?0x102b46:0x0d477e;
  const n=52,rings=16,pos=[],uv=[],indices=[],rim=[];
  for(let j=0;j<=rings;j++)for(let i=0;i<=n;i++){
    const a=i*TAU/n,u=j/rings,phi=u*(1.92+.09*cos(a));
    const x=sin(a)*sin(phi),y=cos(a)*sin(phi),z=-cos(phi);
    const k=(Math.abs(x)**2.23+Math.abs(y)**2.23+Math.abs(z)**2.23)**(-1/2.23);
    const cheek=.049*Math.exp(-((y+.49)**2)/.089);
    const p=[(.441+cheek)*k*x,.423*k*y-.003,.414*k*z];
    const v=pos.length/3;
    pos.push(...p);
    uv.push(.186+.171*x*u,.672+.282*y*u);
    if(j===rings)rim.push(p);
    if(i&&j)indices.push(v-n-2,v-n-1,v,v-n-2,v,v-1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  if(zebra&&atlas)print(head,g,{image:atlas},.12);
  else add(head,g,base,.13);
  tube(head,rim,.015,zebra?black:base,.12,n);
  tube(head,rim.map(([x,y,z])=>[x,y,z+.012]),.004,zebra?cream:0x527aa0,.19,n);
}

export function collectionOutfit({head,body,arms},spec,kit){
  const [key,base,trim]=look(spec.traits);
  const {add,box,oval,tube,print}=kit;
  // Model in coat space and pivot the batches around real attachment points.
  // Nested hinges let a pull tab or charm lag behind its bag or chain.
  const parts={};
  function hinge(parent,name,x,y,z){
    const joint=new T.Group();
    joint.name=name;joint.pivot=new T.Vector3(x,y,z);
    parent.add(joint);
    parts[name]=joint;
    return joint;
  }
  const atlas=typeof document==='undefined'?null:fabric(key,base,trim);
  const printed=(joint,g)=>atlas?print(joint,g,{image:atlas},.12):add(joint,g,base,.12);
  if(head&&['splice','zebra','script'].includes(key))raisedHood(head,key,atlas,kit);
  const vest=key==='tank',hood=['splice','zebra','artist'].includes(key);
  const trimColor=vest?cream:hood?base:key==='coach'?trim:key==='race'?trim:black;
  const rows=[[-.30,.001,.001],[-.30,.262,.195],[-.289,.283,.212],[-.25,.286,.216],
    [-.222,.308,.225],[-.17,.32,.236],[-.088,.321,.239],[-.03,.315,.232],
    [.065,.301,.219],[.114,.292,.198],[.165,.257,.178],[.192,.203,.151],[.23,.115,.109],[.23,.001,.001]];
  printed(body,shell(rows,48,false,!vest));
  const seam=(pts,r,c,gloss=.14)=>tube(body,pts,r,c,gloss);
  const dot=(x,y,z,r,c)=>oval(body,x,y,z,r,r,r,c,1.48,0,10);
  function edge(y,w,d,r,c){
    const g=new T.TorusGeometry(1,1,6,32);
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const a=i%33*TAU/32,b=Math.floor(i/33)*TAU/6;
      p.setXYZ(i,(w+r*cos(b))*sin(a),y+r*sin(b),(d+r*cos(b))*cos(a));
    }
    g.computeVertexNormals();add(body,g,c,.16);
  }
  edge(-.284,.279,.207,.012,trimColor);
  if(key==='souvenir')edge(-.282,.29,.217,.004,cream);
  edge(.171,.231,.17,hood?.043:.023,trimColor);
  if(hood){
    oval(body,0,.086,-.154,.248,.127,.133,base,.15);
    const cords=hinge(body,'drawstrings',0,.12,.213);
    for(const a of halves){
      const end=a===1?-.063:-.042;
      seam([[a*.18,.141,.141],[a*.13,.134,.184],[a*.096,.119,.213]],.009,black);
      kit.ring(body,a*.096,.119,.213,.015,.004,steel,1.45,0,a*.34);
      tube(cords,[[a*.096,.119,.213],[a*.098,.052,.239],[a*.116,end,.254]],.008,black,.17,7);
      add(cords,new T.CylinderGeometry(.01,.01,.031,9).translate(a*.116,end-.01,.254),steel,1.47);
    }
  }else if(key==='coach'){
    for(let i=0;i<15;i++)oval(body,.227*sin((i-7)*.22),.153,.174*cos((i-7)*.22),.041,.04,.044,trim,.1,0,12);
  }else if(key==='souvenir'||key==='race')edge(.162,.252,.188,.006,cream);
  if(!['tank','art','splice','zebra','script','school','magic'].includes(key)){
    const zip=rows.slice(1,-2).map(([y,,d])=>[0,y,d+.003]);
    seam(zip,key==='field'?.014:.006,key==='tang'?trim:black);
  }
  for(const a of halves){
    if(['field','patch'].includes(key)){
      const cloth=key==='field'?0x202024:a===1?base:trim;
      box(body,a*.137,-.025,.211,.138,.132,.044,cloth,.014,.15,0,0,a*.37);
      box(body,a*.146,.018,.226,.143,.048,.026,base,.009,.17,0,0,a*.37);
      dot(a*.151,.009,.24,.011,key==='patch'?gold:black);
      if(key==='field')box(body,a*.135,-.13,.219,.078,.009,.019,trim,.003,.46,0,0,a*.38);
    }
    if(['souvenir','coach','script','paint','field'].includes(key)){
      const slit=[[a*.192,-.205,.189],[a*.161,-.154,.214],[a*.124,-.098,.226]];
      seam(slit,.014,black);
      seam(slit.map(([x,y,z])=>[x,y,z+.009]),.007,base);
    }
    if(key==='magic')oval(body,a*.045,.11,.21,.058,.034,.024,0xa51c1c,.23,-a*.39,14);
    if(key==='tang')for(let j=0;j<3;j++){
      const y=.064-j*.111,z=.23+(j?.018:0);
      seam([[0,y,z],[a*.085,y+.016,z],[a*.092,y-.008,z],[0,y,z]],.006,0x381609);
    }
  }
  if(key==='script')for(let j=0;j<5;j++)dot(.074,.093-.076*j,.233,.009,gold);
  const sleeves=[[-.332,.001,.001],[-.331,.089,.089],[-.315,.097,.097],
    [-.28,.098,.098],[-.258,.11,.11],[-.222,.116,.116],[-.183,.11,.11],[-.15,.115,.115],
    [-.108,.11,.11],[-.051,.117,.117],[-.005,.121,.121],[.041,.109,.109],
    [.078,.078,.078],[.097,.048,.048],[.104,.001,.001]];
  for(const [i,arm] of arms.entries()){
    const cloth=vest?spec.fur:key==='souvenir'?trim:base;
    const g=shell(sleeves,24,true,!vest);
    if(vest||key==='souvenir')add(arm,g,cloth,.16);else printed(arm,g);
    if(vest)continue;
    const rib=key==='souvenir'?base:key==='race'?0x2d649f:key==='magic'?cream:key==='patch'?i?base:trim:base;
    add(arm,new T.CylinderGeometry(.099,.098,.047,20).translate(0,-.306,0),rib,.17);
    for(const y of [-.292,-.321]){
      add(arm,new T.TorusGeometry(.097,.005,5,20).rotateX(PI/2).translate(0,y,0),key==='souvenir'?cream:black,.13);
    }
    if(key==='field'||key==='coach'){
      const s=halves[i];
      box(arm,s*.108,-.082,0,.03,.111,.135,0x212122,.013,.16);
      box(arm,s*.12,-.052,.004,.016,.051,.116,0x383738,.008,.13);
      if(i&&key==='field')add(arm,new T.CylinderGeometry(.118,.117,.105,21).translate(0,-.09,0),trim,.18);
    }
  }
  const bag=spec.traits.Bag,neck=spec.traits.Necklace;
  jewellery(body,neck,kit,hinge);
  luggage(body,bag,kit,hinge);
  const {chain,charm,drawstrings,casework,pull}=parts;
  const side=bag==='PHANTACi DUFFEL BAG'||bag==='GOLD FONT TOTE';
  const rear=casework.pivot.z<-.1;
  const tabFacing=-Math.sign(pull.pivot.z);
  const offset=((spec.seed??0)%37)*.39;
  // The shoulder swings once per stride, while footfall impulses happen
  // twice. Light tags lag the heavier case and keep settling during pauses.
  return (t,pace,phase,speech)=>{
    const now=t+offset;
    const sway=pace*sin(phase-.71),step=pace*sin(phase*2-1.13);
    const idle=sin(now*2.51-.63),nod=speech*sin(now*6.25);
    chain.rotation.x=-(.045+.033*idle+.043*step+.035*nod);
    if(charm)charm.rotation.set(-.09-.085*step,.115*sin(now*2.8)+.21*sway,
      .087*sin(now*2.6-.44)+.30*pace*sin(phase-1.16)+.134*nod);
    if(drawstrings)drawstrings.rotation.set(-.057-.064*step,0,.044*idle+.129*sway);
    casework.rotation.z=(rear?.027:.042)*idle+(side?.055:.097)*sway;
    casework.rotation.y=.022*sin(now*2.14)+.062*pace*cos(phase-.59);
    casework.rotation.x=side?.038*idle+.16*pace*cos(phase-.51):
      (rear?1:-1)*(.04+.035*idle+.06*step);
    pull.rotation.set(tabFacing*(.27+.11*idle+.16*step),.18*sin(now*3.1),
      .21*sin(now*3.27)+.49*pace*sin(phase-1.44)+.16*nod);
  };
}

// Interlocking links alternate in pitch, preserving changing glints as the
// player turns. Cords and charms sit in front of the actual garment panels.
function jewellery(mount,name,{add,box,ring,tube,oval},hinge){
  let body=hinge(mount,'chain',0,.15,.068);
  const pink=0xfa1078;
  const line=(pts,r,c,g=1.48)=>tube(body,pts,r,c,g,Math.max(6,pts.length*2));
  if(name==='HEADPHONE'){
    line([[-.213,.011,.223],[-.275,.14,.068],[-.184,.181,-.117],[0,.171,-.187],[.193,.168,-.131],[.26,.138,.082],[.221,.006,.229]],.029,black,.49);
    for(const a of halves){
      const phi=a*.72+.15;
      const shift=(d)=>[a*.207+d*sin(phi),.004,.221+d*cos(phi)];
      for(const [r,h,d,c] of [[.127,.092,0,0x231f25],[.119,.02,.049,pink],[.104,.025,.067,a<0?pink:0x3e3b3c],[.071,.013,.083,a<0?0xe9146f:black]]){
        add(body,new T.CylinderGeometry(r,r,h,24).rotateX(PI/2).rotateY(phi).translate(...shift(d)),c,.62);
      }
      ring(body,...shift(.044),.121,.009,black,.45,0,phi);
      ring(body,...shift(.077),.1,.012,a<0?pink:0x322d32,.62,0,phi);
    }
    return;
  }
  const silver=/CROSS|LOGO|SKULL|BALL NECKLACE/.test(name)&&!name.startsWith('BASKETBALL');
  const c=silver?steel:gold;
  const cord=/BEAR|SKULL|BASKETBALL/.test(name),beads=name==='BALL NECKLACE';
  const drop=beads?.025:.066;
  const curve=new T.CatmullRomCurve3(Array.from({length:13},(_,i)=>{
    const a=(i-6)*.225,x=.245*sin(a),y=.172-(.172-drop)*cos(a);
    const turn=(Math.abs(a)/1.35)**6;
    return new T.Vector3(x-.019*Math.sign(a)*turn,y,.068+.187*cos(a*.95)-.058*turn);
  }));
  if(cord||beads)line(curve.points.map(p=>p.toArray()),beads?.009:.012,beads?black:name.startsWith('BEAR')?0x9b0023:name.startsWith('SKULL')?steel:0x154623,.45);
  else{
    const blank=new T.TorusGeometry(.018,.0068,5,12).scale(1.23,.81,1);
    for(let i=0;i<=22;i++){
      const u=i/22,p=curve.getPointAt(u),x=curve.getTangentAt(u);
      const y=new T.Vector3(-x.y,x.x,0).normalize(),z=new T.Vector3().crossVectors(x,y);
      const g=blank.clone().rotateX(i%2?-.65:.65);
      add(body,g.applyMatrix4(new T.Matrix4().makeBasis(x,y,z)).translate(...p.toArray()),c,1.5);
    }
    blank.dispose();
  }
  if(beads){
    for(let i=0;i<=12;i++){
      const p=curve.getPointAt(i/12);
      oval(body,p.x,p.y,p.z,.031,.031,.031,steel,1.5,0,12);
    }
    return;
  }
  if(name==='CHAIN NECKLACE')return;
  const z=.286;
  ring(body,0,.048,.263,.017,.006,c,1.45);
  body=hinge(body,'charm',0,.045,.267);
  ring(body,0,.039,.277,.016,.005,c,1.49,0,PI/2);
  if(name==='BEAR NECKLACE'){
    for(const a of halves)ring(body,a*.072,.034,z,.021,.01,0x1bcd4e,.76);
    oval(body,0,-.019,z,.107,.078,.022,0x12a648,.66,.11,20);
    oval(body,0,-.012,z+.016,.094,.066,.016,0x31ed5d,.73,.11,20);
    add(body,new T.TorusGeometry(.019,.006,6,14).scale(1.4,.74,1).rotateZ(.11).translate(0,-.012,z+.034),0x043317,.55);
  }else if(name==='CROSS NECKLACE'){
    box(body,0,-.027,z,.022,.148,.023,steel,.006,1.5);
    box(body,0,-.011,z,.117,.022,.023,steel,.006,1.5);
    for(const [x,y] of [[.058,-.011],[-.058,-.011],[0,-.096],[0,.037]])box(body,x,y,z,.028,.028,.026,steel,.002,1.5,.785);
  }else if(name==='MONEY NECKLACE'){
    line([[.048,.016,z],[.017,.032,z],[-.037,.025,z],[-.044,-.009,z],[.039,-.037,z],[.043,-.073,z],[.009,-.085,z],[-.043,-.07,z]],.014,0xffa71b);
    for(const a of halves)box(body,a*.014,-.023,z-.008,.009,.168,.016,gold,.002,1.51);
  }else if(name==='PHC NECKLACE'){
    const letters=[[[0,0],[0,7],[4,7],[4,4],[0,4]],[[6,0],[6,7]],[[6,3],[10,3]],[[10,0],[10,7]],[[16,5],[16,7],[12,7],[12,0],[16,0],[16,2]]];
    for(const path of letters)for(let i=1;i<path.length;i++){
      const [x,y]=path[i-1],[b,d]=path[i];
      box(body,((x+b)*.5-8)*.012,((y+d)*.5-5)*.012,z,Math.abs(b-x)*.012+.015,Math.abs(d-y)*.012+.015,.018,gold,.003,1.5);
    }
  }else if(name==='STAR NECKLACE'){
    const star=new T.Shape();
    for(let j=0;j<10;j++){
      const a=j*PI/5-.11,r=j%2?.037:.083;
      if(j)star.lineTo(r*sin(a),r*cos(a));else star.moveTo(r*sin(a),r*cos(a));
    }
    star.closePath();
    add(body,new T.ExtrudeGeometry(star,{depth:.012,bevelThickness:.008,bevelSize:.006,bevelSegments:1}).translate(0,-.026,z),gold,1.46);
  }else if(name==='SKULL NECKLACE'){
    oval(body,0,-.015,z,.057,.062,.038,steel,1.38,0,16);
    for(const a of halves)oval(body,a*.024,-.018,z+.03,.019,.022,.011,black,.18,a*.24,10);
    for(let i=-2;i<=2;i++)box(body,i*.014,-.069,z+.005,.012,.031,.022,steel,.003,1.4);
    oval(body,0,-.042,z+.036,.007,.009,.005,black,.22,0,8);
  }else if(name==='BASKETBALL NECKLACE'){
    oval(body,0,-.02,z,.066,.066,.066,0xf72c31,.45,0,16);
    for(const phi of [-.61,.61])ring(body,0,-.02,z,.066,.004,black,.22,0,phi,0);
    ring(body,0,-.02,z,.066,.004,black,.22,PI/2);
  }else{
    for(const [y,a] of [[.019,-.47],[-.053,-.47]])box(body,0,y,z,.116,.029,.021,steel,.002,1.5,a);
    box(body,0,-.017,z+.003,.151,.026,.023,steel,.003,1.5);
  }
}

// Bags are anchored to the upper body. Shoulder tapes turn from the front of
// the coat over the shoulder and meet the case on the other side.
function luggage(mount,bag,{add,box,oval,tube,ring,print},hinge){
  let body=mount;
  const graphite=0x242327,umber=0x543f32;
  const strap=(pts,r,c=black)=>tube(body,pts,r,c,.22,9);
  const pad=(x,y,z,w,h,d,c,r=.018,rz=0,ry=0)=>box(body,x,y,z,w,h,d,c,r,.23,rz,0,ry);
  function zipper(x,y,z,c=steel){
    const sign=Math.sign(z);
    box(body,x,y,z,.026,.025,.018,c,.006,1.41);
    ring(body,x,y-.009,z+.012*sign,.011,.003,c,1.48,0,PI/2);
    const tab=hinge(body,'pull',x,y-.015,z+.012*sign);
    ring(tab,x,y-.023,z+.012*sign,.011,.004,c,1.4);
    box(tab,x,y-.058,z+.012*sign,.024,.056,.011,0x413941,.005,.36);
    box(tab,x,y-.081,z+.012*sign,.025,.012,.012,c,.003,1.4);
    box(tab,x,y-.051,z+.018*sign,.006,.024,.002,c,0,.84);
  }
  function label(text,color,w,h,x,y,z,rz=0,ry=0){
    if(typeof document==='undefined')return;
    // The gold tote and the cream shoulder patch share lettering.
    // Loading a different visitor first must never change the ink.
    const key=text+'@'+hex(color);
    if(!swatches.has(key)){
      const board=document.createElement('canvas');
      board.width=256;board.height=64;
      const ctx=board.getContext('2d');
      ctx.textAlign='center';ctx.fillStyle=hex(color);
      ctx.font=(text==='PHANTACi'?'italic ':'')+'900 54px Arial, sans-serif';
      ctx.fillText(text,128,53,251);
      const tex=new T.CanvasTexture(board);
      tex.colorSpace=T.SRGBColorSpace;tex.userData.keep=true;swatches.set(key,tex);
    }
    const panel=new T.PlaneGeometry(w,h).rotateY(ry).rotateZ(rz).translate(x,y,z);
    print(body,panel,{image:swatches.get(key)},.12);
  }
  function shoulder(a,c){
    strap([[a*.227,.012,.17],[a*.236,.122,.118],[a*.245,.192,.013],[a*.218,.149,-.134],[a*.151,.067,-.237]],.037,c);
    pad(a*.223,.068,.165,.048,.066,.017,black,.007,a*.08,a*.58);
    pad(a*.228,.068,.172,.026,.042,.012,c,.003,a*.08,a*.58);
  }
  if(bag==='GIG BAG'){
    const x=-.196;
    shoulder(-1,umber);shoulder(1,umber);
    body=hinge(mount,'casework',x,.082,-.257);
    strap([[-.10,.126,-.245],[.021,.031,-.264],[.14,.077,-.239]],.019,umber);
    const rows=[[-.342,.018,.037],[-.329,.112,.069],[-.289,.161,.079],[-.226,.166,.079],
      [-.147,.11,.076],[-.11,.1,.074],[-.058,.127,.075],[.009,.121,.072],[.061,.063,.066],[.342,.061,.061],[.354,.049,.049],[.358,.001,.001]];
    const profile=rows.map(([y,w,d])=>[y,w,d*.65]);
    add(body,shell(profile,20).rotateZ(.43).translate(x,0,-.297),umber,.3);
    for(const a of halves){
      const edge=profile.map(([y,w])=>[x+a*w*cos(.43)-y*sin(.43),y*cos(.43)+a*w*sin(.43),-.308]);
      strap(edge,.009);
      const welt=profile.slice(1,-1).map(([y,w,d])=>[x+a*w*.73*cos(.43)-y*sin(.43),y*cos(.43)+a*w*.73*sin(.43),-.297-d*.74]);
      strap(welt,.004,0xb4875f);
    }
    pad(-.281,.192,-.346,.044,.086,.014,black,.005,.43);
    pad(-.10,-.20,-.348,.195,.135,.032,0x654b39,.015,.43);
    pad(-.125,-.146,-.367,.169,.011,.01,black,.004,.43);
    zipper(-.063,-.117,-.374,gold);
    strap([[-.309,.008,-.297],[-.366,-.02,-.297],[-.293,-.148,-.297],[-.24,-.138,-.297]],.015,graphite);
    for(const y of [-.224,-.072])pad(x+.129-y*.44,y,-.295,.025,.041,.057,gold,.006,.43);
    return;
  }
  if(['OUTDOOR BACKPACK','TRAVEL BAGPACK','DAY PACK'].includes(bag)){
    const hiking=bag==='OUTDOOR BACKPACK',day=bag==='DAY PACK';
    const c=hiking?0x486339:day?graphite:0x906a4d,edging=hiking?0x87613b:day?black:umber;
    for(const a of halves)shoulder(a,c);
    body=hinge(mount,'casework',0,.081,-.233);
    strap([[-.085,.11,-.284],[-.072,.192,-.283],[.072,.192,-.283],[.085,.112,-.284]],.018,edging);
    pad(0,-.066,-.311,.492,.462,.232,c,.078);
    pad(0,-.131,-.427,.34,.211,.092,c,.046);
    pad(0,-.062,-.477,.298,.017,.011,edging,.004);
    strap([[-.151,-.087,-.472],[-.145,-.197,-.468],[0,-.223,-.468],[.145,-.197,-.468],[.151,-.087,-.472]],.005,edging);
    zipper(.042,-.063,-.485);
    for(const x of [-.071,.071]){
      pad(x,-.234,-.426,.089,.031,.009,edging,.005);
      oval(body,x,-.234,-.432,.009,.009,.006,gold,1.3,0,9);
    }
    for(const a of halves){
      pad(a*.247,-.121,-.308,.114,.219,.163,c,.038);
      pad(a*.247,-.03,-.317,.119,.075,.167,edging,.028);
      oval(body,a*.31,-.039,-.306,.012,.016,.016,gold,1.2,0,10);
      if(!day)strap([[a*.124,.133,-.38],[a*.104,.056,-.451],[a*.105,-.123,-.484]],.013,edging);
      pad(a*.106,-.035,-.488,.043,.041,.011,steel,.005);
      pad(a*.106,-.035,-.495,.03,.02,.01,black,.003);
    }
    if(hiking){
      pad(0,.089,-.363,.467,.143,.176,c,.048);
      strap([[-.216,.049,-.446],[0,.022,-.455],[.216,.049,-.446]],.009,edging);
    }
    return;
  }
  if(bag==='GOLD FONT TOTE'||bag==='PHANTACi DUFFEL BAG'){
    const tote=bag==='GOLD FONT TOTE',c=tote?0x171414:graphite;
    body=hinge(mount,'casework',-.263,.214,.045);
    for(const z of [0,.033]){
      strap([[-.275,-.115,-.218+z],[-.267,.143,-.093+z],[-.263,.227,.035+z],[-.234,.138,.169+z],[-.192,-.121,.234+z]],.018,c);
    }
    // The two ends of the bag pass behind and in front of the hanging
    // arm, leaving a channel for the hand instead of a solid block.
    pad(-.269,-.226,-.21,.258,.27,.13,c,.028,0,-.18);
    pad(-.251,-.225,.014,.095,.266,.37,c,.019);
    // Reinforced rear pocket, visible in follow camera.
    pad(-.275,-.239,-.28,.213,.167,.029,0x37313a,.012,0,-.18);
    pad(-.277,-.171,-.297,.192,.014,.009,black,.004,0,-.18);
    zipper(-.324,-.171,-.308,tote?gold:steel);
    if(tote){
      pad(-.217,-.229,.218,.237,.279,.067,0x171414,.012,0,-.21);
      for(const a of halves){
        const x=-.219+a*.098,z=.252+a*.021;
        pad(x,-.232,z,.013,.246,.009,0x39302d,.003,0,-.21);
        for(const y of [-.127,-.334])oval(body,x,y,z+.006,.006,.006,.004,gold,1.48,0,8);
      }
      pad(-.215,-.107,.255,.222,.014,.011,0x342d29,.004,0,-.21);
      label('PHANTACi',0xffad17,.21,.063,-.212,-.169,.258,0,-.21);
    }else{
      pad(-.192,-.198,.216,.296,.291,.127,graphite,.028,.012,-.27);
      pad(-.194,-.134,.276,.296,.172,.033,0x323135,.023,.012,-.27);
      pad(-.249,-.154,.298,.046,.152,.044,black,.021,.012,-.27);
      pad(-.128,-.161,.322,.041,.031,.014,black,.004,.012,-.27);
      box(body,-.128,-.161,.33,.026,.018,.006,steel,.003,1.36,.012,0,-.27);
      ring(body,-.205,-.067,.289,.018,.004,steel,1.45,0,-.27);
      pad(-.179,-.212,.305,.253,.008,.01,0x504952,.003,0,-.27);
      label('PHANTA',cream,.163,.049,-.182,-.266,.288,.012,-.27);
    }
    return;
  }
  if(bag==='MULTIFUNCTION SHOULDER BAG'){
    strap([[-.25,.099,-.061],[-.23,.202,.048],[-.176,.121,.201],[-.051,.04,.252],[.101,-.032,.284]],.013);
    strap([[.246,.149,-.068],[.258,.07,.132],[.225,-.079,.211]],.013);
    body=hinge(mount,'casework',.131,-.051,.268);
    pad(.142,-.174,.259,.19,.272,.087,graphite,.026,-.067,.31);
    pad(.154,-.195,.302,.16,.199,.041,black,.012,-.067,.31);
    for(let i=-3;i<4;i++)pad(.165+i*.017,-.217,.325-i*.0055,.005,.093,.004,graphite,0,-.3,.31);
    pad(.157,-.123,.322,.118,.038,.014,graphite,.008,-.07,.31);
    label('PHANTA',cream,.084,.021,.161,-.123,.331,-.07,.31);
    for(const y of [-.063,-.182])pad(.037,y,.334,.016,.065,.019,black,.004,-.93);
    pad(.151,-.071,.305,.161,.011,.014,black,.004,-.067,.31);
    zipper(.092,-.069,.331);
    return;
  }
  const cat=bag==='MEOW BAG',mesh=bag==='SPLICE MESH SHOULDER BAG';
  const c=cat?0xb5af88:mesh?cream:graphite;
  strap([[-.237,.064,-.129],[-.239,.205,.021],[-.206,.13,.181],[-.151,-.012,.256],[-.106,-.091,.293]],cat?.024:.016,c);
  strap([[.217,-.126,.221],[.304,-.073,.074],[.243,.026,-.146]],.018,cat?c:black);
  body=hinge(mount,'casework',.01,-.079,.258);
  if(cat){
    pad(.043,-.209,.259,.477,.251,.128,c,.058,-.182);
    strap([[-.185,-.054,.308],[.011,-.108,.326],[.26,-.13,.305]],.01,0x837c59);
    strap([[-.157,-.103,.323],[-.134,-.27,.317],[0,-.304,.32],[.233,-.331,.317],[.255,-.179,.316]],.004,0x877a52);
    zipper(-.131,-.073,.329,gold);
    const x=.117,y=-.029,z=.31;
    const honey=0xff9a16,lens=0xf80caf;
    for(const a of halves){
      pad(x+a*.075,y+.07,z,.058,.058,.036,honey,.007,.77);
      strap([[x+a*.062,y-.044,z],[x+a*.08,y-.083,z+.023],[x+a*.071,y-.119,z+.047]],.022,honey);
      oval(body,x+a*.071,y-.118,z+.049,.029,.024,.024,0xffd99b,.26,0,10);
    }
    oval(body,x,y,z,.111,.078,.058,honey,.45,.04,16);
    oval(body,x,y-.021,z+.043,.062,.04,.026,0xffde98,.16,0,12);
    pad(x,y+.011,z+.06,.095,.011,.012,lens,.003);
    for(const a of halves){
      const pts=Array.from({length:11},(_,j)=>{
        const r=j%2?.017:.043,t=j*PI/5;
        return [x+a*.057+r*sin(t),y+.011+r*cos(t),z+.067];
      });
      oval(body,x+a*.057,y+.011,z+.063,.021,.022,.009,black,.52,0,10);
      tube(body,pts,.006,lens,.76,20);
    }
    oval(body,x,y-.024,z+.069,.011,.007,.008,black,.25,0,8);
    strap([[-.079,-.084,.319],[-.107,-.023,.317],[-.068,-.019,.325],[.028,-.091,.334]],.021,honey);
  }else{
    pad(0,-.092,.266,.444,.171,.102,c,.049,-.256);
    pad(.011,-.127,.307,.302,.114,.073,c,.026,-.256);
    for(const y of [-.03,-.068])strap([[-.196,y+.044,.312],[-.03,y-.013,.327],[.163,y-.049,.323]],.006,mesh?gold:black);
    ring(body,-.145,.004,.324,.022,.005,mesh?gold:steel,1.4);
    zipper(.143,-.08,.338,mesh?gold:steel);
    label(mesh?'TMRL19FW':'PHANTACi',mesh?0x0879da:cream,.205,.046,.01,-.133,.345,-.256);
  }
}
