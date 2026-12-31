// One mesh per hat, including its rolled hems, bill and trim.
// The crown unrolls over the upper atlas. The peak has its own top-down UVs.
// Designs follow the supplied portraits. Back panels and fasteners are inferred.
import * as T from 'three';

const {PI,sin,cos,abs,max,min}=Math;
const tau=2*PI,black=0x141216,white=0xffffff;
const hats=new Map();
const art=new Map();
const width=1024,height=256;
const tone={
  'GRAFFITI FONT CAP':0x100b10,'GOLD CHAIN CAP':0x201613,
  'PHC 6-PANEL DAD HAT':0xd8fd25,'PHORTY CAP':0x9a3022,
  'PSYCHEDELIC CAMP CAP':0x242225,'HIT COLOR LOGO CAMP CAP':0xfbfaff,
  'TOMORROWLAND BOONIE HAT':0x252428,'ALL PHC BUCKET HAT BK':0x353337,
  'ALL PHC BUCKET HAT KH':0xd49b40,'BLACK BEANIE':0x09080d,
  'WHITE BEANIE':0xeefaf8,'BROWN BEANIE':0xb97f5f,'WESTERN HAT':0xd3a360,
  'TOP HAT':0x19181b,'FESTIVAL HAT':0x174c92
};
const shade=(a,k)=>new T.Color(a).multiplyScalar(k).getHex();

// Small shared maps are generated on first use. Nothing here depends on an
// image request, an account, the character number or the order of the album.
function textile(style){
  if(art.has(style))return art.get(style);
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const g=canvas.getContext('2d');
  const fill=(color,...bounds)=>{g.fillStyle=color;g.fillRect(...bounds)};
  fill('white',0,0,width,height);
  const dark='#151417',faint='#00000040';
  function path(color,size,points,closed=false){
    g.beginPath();
    for(const [x,y] of points)g.lineTo(x,y);
    if(closed)g.closePath();
    if(size){g.strokeStyle=color;g.lineWidth=size;g.stroke()}
    else{g.fillStyle=color;g.fill()}
  }
  function oval(x,y,rx,ry,color,stroke=0,angle=0){
    g.beginPath();g.ellipse(x,y,rx,ry,angle,0,tau);
    if(stroke){g.strokeStyle=color;g.lineWidth=stroke;g.stroke()}
    else{g.fillStyle=color;g.fill()}
  }
  function letter(text,x,y,size,span,color,face='900 40px Arial'){
    g.save();g.font=face;g.translate(x,y);g.textAlign='center';g.textBaseline='middle';
    g.scale(span/g.measureText(text).width,size/40);
    g.fillStyle=color;g.fillText(text,0,0);g.restore();
  }
  function star(x,y,r,color){
    path(color,0,Array.from({length:10},(_,i)=>{
      const a=i*PI/5,k=i%2?r*.405:r;
      return [x+k*sin(a),y-k*cos(a)];
    }));
  }
  function signature(x,y,w){
    g.save();g.translate(x,y);g.rotate(-.12);
    letter('PhantaCi',0,0,w*.26,w,'white','italic 900 40px Georgia');
    path('white',1.5,[[-w*.48,5],[w*.45,2]]);
    g.restore();
  }
  function repeatMark(){
    for(let j=0;j<6;j++)for(let i=-1;i<=7;i++)signature(i*146+(j%2)*74,26+39*j,76);
  }
  function chain(points){
    let next=0;
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1],[u,v]=points[i],a=Math.atan2(v-y,u-x),dist=Math.hypot(v-y,u-x);
      for(;next<dist;next+=11){
        const h=x+cos(a)*next,k=y+sin(a)*next;
        oval(h,k,8.6,4.4,'#7d4a0a',5,a);
        oval(h,k,8.6,4.4,'#ffe65d',2.8,a);
        oval(h,k-1,7,3.3,'#fff3a8',1,a);
      }
      next-=dist;
    }
  }
  function seam(y,color='rgba(255,255,255,.22)'){
    g.setLineDash([7,5]);path(color,1.4,[[0,y],[1024,y]]);g.setLineDash([]);
  }
  function vents(x,y,c){
    oval(x,y,10,9,c,2);oval(x,y,6,5,'#090708');oval(x-2,y-1,3.5,3,'#d1bca7');
  }
  function label(x,y,w,h){
    fill('#070709',x-w/2,y-h/2,w,h);
    letter('PHANTACi',x,y,h*.75,w*.75,'white');
  }
  // The same stitched wordmark is repeated around the entire crown.
  if(style==='GRAFFITI FONT CAP'||style.endsWith('HAT KH')){
    fill(style.endsWith('HAT KH')?'#d79b42':'#100b0e',0,10,1024,246);
    repeatMark();
    seam(145);
    if(style.endsWith('HAT KH'))fill('#c17314',0,137,1024,15);
  }else if(style==='GOLD CHAIN CAP'){
    fill('#1e1411',0,10,1024,246);
    chain([[0,34],[122,98],[173,24],[355,113],[491,40],[448,11],[381,147],[227,243]]);
    chain([[146,160],[252,49],[354,44],[402,131],[658,167],[582,99],[509,115],[400,238]]);
    chain([[448,9],[503,45],[413,154],[508,253]]);
    chain([[534,244],[727,141],[814,30],[997,172]]);
    chain([[598,9],[641,65],[919,48],[1024,36]]);
    chain([[298,155],[468,222],[574,167],[660,232]]);
    letter('PhantaCi',516,98,23,129,'white','italic 900 40px Georgia');
  }else if(style.includes('CAMP CAP')||style.startsWith('TOMORROWLAND')){
    const candy=style.startsWith('HIT'),abstract=style.startsWith('PSYCH');
    fill('#242327',0,10,1024,159);
    if(candy){
      fill('#fed840',146,10,732,156);
      fill('#c0ff9a',257,10,256,59);
      fill('#fdf8fa',513,10,258,59);
      fill('#ff809a',369,69,286,90);
      for(const p of [[[257,68],[771,68]],[[513,10],[513,68]]])path(dark,4,p);
    }else if(abstract){
      const glow=g.createLinearGradient(186,38,798,130);
      ['#dcd3db','#fff1ea','#d3b6d0','#f0ebe3','#b1b9d3','#eac2c7'].forEach((v,i)=>glow.addColorStop(i*.2,v));
      g.fillStyle=glow;g.fillRect(154,10,716,156);
      for(let i=0;i<128;i++)oval(157+i*89%705,17+i*29%137,4+i%12,3+i%5,'#ffffff25',0,i);
      fill('#212023',369,69,286,90);
    }else{
      fill('#54cee0',316,10,392,66);
      for(let i=0;i<4;i++)path(i===2?'#fefce5':'#ffd67c',0,
        [[330+i*86,10],[365+i*86,10],[419+i*86,67],[384+i*86,67]],true);
      for(const x of [292,728])fill('white',x,20,10,143);
    }
    for(const x of [367,657])path('#09090c',4,[[x,68],[x,162]]);
    path('#08070a',4,[[367,69],[657,69]]);
    letter('PHANTACi',512,103,31,154,'white');
    for(const s of [-1,1]){
      if(candy||abstract)for(const d of [203,252])vents(512+s*d,107,'#725947');
      else{
        g.setLineDash([5,4]);path('#726f72',1.5,[[512+s*155,72],[512+s*155,146]]);g.setLineDash([]);
      }
    }
    seam(151);
  }else if(style==='ALL PHC BUCKET HAT BK'){
    fill('#373638',0,10,1024,246);
    fill('#202023',0,137,1024,21);
    for(const y of [38,132,149,181,197,213,229,245])seam(y);
    const k=512;
    oval(k,89,35,26,'white',3);oval(k,89,17,26,'white',3);
    path('white',3,[[k,63],[k,89]]);path('white',3,[[k-35,82],[k+35,82]]);
    fill('#373638',466,89,92,34);
    for(const j of [-2,-1,0,1,2])star(k+25*j,51+j*j*7.5,9.5,'white');
    letter('PHANTACi',k,100,21,99,'white');letter('TOMORROW',k,117,9,76,'white');
  }else if(style.endsWith('BEANIE')){
    const ivory=style==='WHITE BEANIE',tan=style==='BROWN BEANIE';
    fill(ivory?'#f3fffb':tan?'#b67e61':'#0b0a0e',0,10,1024,245);
    if(ivory)for(let i=0;i<68;i++)oval(i*109%1024,28+i*59%212,14+i%8,8+i%9,'#d5e3e1',0,i);
    for(let i=-1;i<=19;i++){
      const x=1024*i/18;
      path('#16121696',3,[[x,12],[x,248]]);
      path('#00000036',6,[[x+5,12],[x+5,248]]);
      path('#ffffff17',3,[[x-5,12],[x-5,248]]);
    }
    if(ivory)label(514,195,138,26);
    if(tan){
      g.save();g.translate(595,197);g.rotate(-PI/2);
      fill('#0d0a0a',-54,-19,108,38);signature(0,0,67);g.restore();
    }
  }else if(style==='PHC 6-PANEL DAD HAT'||style==='PHORTY CAP'){
    const hi=style.startsWith('PHC');
    fill(hi?'#d8ff26':'#9a3023',0,10,1024,153);
    for(let i=0;i<6;i++){
      const x=(i+.5)*1024/6;
      path(faint,2,[[x,10],[x,157]]);
      for(const d of [-4,4]){
        g.setLineDash([3,3]);path(faint,1.5,[[x+d,10],[x+d,157]]);g.setLineDash([]);
      }
      oval(i*1024/6,70,10,6,faint,2);oval(i*1024/6,70,5,3,faint,2);
    }
    if(hi){
      letter('P H C',512,108,31,142,'#151415');
      for(const x of [421,603])star(x,108,13,'#151415');
    }
  }else{
    fill('#'+tone[style].toString(16).padStart(6,'0'),0,10,1024,246);
    if(style==='WESTERN HAT')path('#663c1a',3,[[447,47],[476,50],[562,42]]);
    if(style==='TOP HAT'){
      g.lineCap='round';path('#676669',12,[[601,41],[613,46],[619,56],[620,64]]);
      oval(620,78,6,5,'#676669');
    }
  }
  // The cuff follows the ribbing. Its fine V stitches are baked once and
  // mipmapped with the yarn, so no extra geometry or shimmer at a distance.
  if(style.endsWith('BEANIE')){
    g.save();g.beginPath();
    for(let i=0;i<108;i++){
      const x=i*width/108;
      for(let y=18;y<246;y+=9){
        g.moveTo(x-3,y-3);g.lineTo(x,y+2);g.lineTo(x+3,y-3);
      }
    }
    g.lineCap='round';g.lineJoin='round';g.strokeStyle='#0e091631';g.lineWidth=2.7;g.stroke();
    g.strokeStyle='#ffebce3f';g.lineWidth=.95;g.stroke();g.restore();
  }
  if(style.endsWith('CAP')||style.includes('DAD HAT')){
    g.save();
    // Reinforced eyelets, double-needle seams and four arcs of topstitching.
    if(style==='GRAFFITI FONT CAP'||style==='GOLD CHAIN CAP'){
      for(let j=0;j<6;j++){
        const x=1024*(j+.5)/6;
        path('#170d1870',5,[[x,12],[x,156]]);
        g.setLineDash([4,3]);
        for(const side of [-1,1])path('#fff5cf62',1.32,[[x+4*side,12],[x+4*side,151]]);
        g.setLineDash([]);
        if(j!==3)vents(1024*j/6,72,'#caa973a0');
      }
    }
    seam(155,'#ffedc668');
    g.setLineDash([5,3]);
    for(let j=0;j<4;j++){
      oval(512,209,184-14*j,36-4*j,'#07051288',2.8);
      oval(512,208,184-14*j,36-4*j,'#fff8d988',1.2);
    }
    g.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.userData.keep=true;
  art.set(style,map);
  return map;
}

function build(style){
  const positions=[],uv=[],colors=[],indices=[],seams=[];
  const base=tone[style],shadow=shade(base,.43),rgb=new T.Color();
  // Each row of a revolved piece specifies height, two radii, image row and
  // tint. Solid trim samples the neutral line along the top of the atlas.
  function shell(rows,deform,n=56){
    let prev;
    for(const [y,w,d,v=3,c=white] of rows){
      rgb.setHex(c);
      const start=positions.length/3;
      for(let i=0;i<=n;i++){
        const u=i/n,a=(u-.5)*tau;
        const p=[w*sin(a),y,d*cos(a),u,v];
        deform?.(p,a,w,v);
        positions.push(p[0],p[1],p[2]);uv.push(p[3],1-p[4]/height);
        colors.push(rgb.r,rgb.g,rgb.b);
        if(prev!=null&&i>0){
          const b=prev+i,k=start+i;
          indices.push(b-1,b,k,k,k-1,b-1);
        }
      }
      seams.push([start,start+n]);prev=start;
    }
  }
  function skin(rows,deform,n){
    shell(rows.map(([y,w,d,c])=>[y,w,d,3,c]),deform,n);
  }
  function stud(y,c=base){
    skin([[y-.007,.032,.032,shadow],[y+.001,.033,.033,c],
      [y+.011,.026,.026,c],[y+.014,.001,.001,c]],null,20);
  }
  function band(y,w,d,h,c){
    skin([[y,w-.018,d-.018,shadow],[y,w,d,shadow],[y+.005,w+.004,d+.004,c],
      [y+h-.005,w+.004,d+.004,c],[y+h,w,d,c],[y+h,w-.016,d-.016,shadow]]);
  }
  // Round ear slots into the back of each broad brim. The outer radius
  // rolls inwards on each side while the front edge clears the star tips.
  function notch(p,a,w){
    const cut=max(0,1-((cos(a)+.115)/.44)**4);
    p[0]-=max(0,w-.283)*sin(a)*cut;
  }
  if(style.endsWith('BEANIE')){
    const rib=(p,a,w)=>{
      const ripple=.0055*cos(a*18+PI)*min(1,w/.1);
      p[0]+=sin(a)*ripple+.025*(p[1]-.33);
      p[2]+=cos(a)*ripple;
      p[1]+=.023*cos(a)*min(1,w/.22);
    };
    shell([[.246,.329,.306,137],[.338,.327,.298,111],[.424,.309,.277,85],
      [.507,.27,.24,63],[.57,.205,.187,44],[.61,.127,.116,30],
      [.626,.06,.055,20],[.629,.001,.001,14]],rib,108);
    shell([[.248,.29,.256,249,0x898989],[.233,.334,.298,248,0x909090],
      [.238,.354,.322,243,0xc6c6c6],[.25,.363,.334,236],[.286,.367,.341,214],
      [.34,.355,.329,172],[.357,.342,.318,155],[.362,.323,.293,143,0xe5e5e5],
      [.347,.296,.267,140,0x909090]],rib,108);
  }else if(style.includes('BUCKET')){
    const kh=style.endsWith('KH');
    const ripple=(p,a,w)=>{
      p[1]+=.055*max(0,cos(a))*min(1,w/.26)+max(0,w-.32)*.064*sin(a*3);
      notch(p,a,w);
    };
    if(kh){
      shell([[.306,.341,.311,158],[.36,.327,.299,109],[.418,.293,.268,81],
        [.48,.221,.208,45],[.502,.143,.129,26],[.508,.001,.001,11]],ripple);
      stud(.51);
    }else{
      shell([[.292,.338,.31,159],[.346,.324,.295,129],[.45,.303,.282,59],
        [.465,.297,.274,38],[.473,.29,.268,32],[.48,.259,.246,22],
        [.489,.156,.143,18],[.49,.001,.001,15]],ripple);
    }
    const w=kh?.399:.463;
    skin([[.3,.285,.265,shadow],[.224,w-.018,w-.046,shadow],
      [.225,w-.004,w-.027,shadow],[.23,w,w-.024,black],[.237,w,w-.024,black]],ripple);
    shell([[.237,w,w-.024,248],[.245,w-.009,w-.033,238],
      [.27,(w+.32)*.5,(w+.264)*.5,210],[.301,.345,.316,178],[.315,.338,.31,167]],ripple);
  }else if(style==='TOP HAT'){
    const tip=(p,a,w)=>{p[0]-=(p[1]-.22)*.19;p[1]+=.067*p[0]+.038*max(0,cos(a))*min(w/.32,1)};
    shell([[.258,.34,.31,158],[.313,.327,.295,146],[.447,.316,.292,101],
      [.56,.308,.284,53],[.603,.296,.273,31],[.62,.275,.247,24],
      [.633,.204,.19,20],[.638,.001,.001,15]],tip);
    const curl=(p,a,w)=>{
      p[1]+=.024+.068*max(0,cos(a))+.013*sin(a);
      notch(p,a,w);
    };
    skin([[.219,.29,.257,black],[.21,.414,.377,black],
      [.217,.44,.393,black],[.234,.45,.406,black],[.255,.447,.405,base],
      [.267,.428,.388,base],[.275,.334,.307,base],[.277,.309,.285,base]],curl);
    skin([[.244,.35,.327,black],[.284,.341,.316,black],[.328,.329,.298,0x302d34],[.342,.325,.298,black]],tip);
  }else if(style==='WESTERN HAT'){
    const crease=(p,a,w)=>{
      const t=max(0,(p[1]-.39)/.22);
      p[1]+=t*(.028*sin(a)**2-.012*cos(a)**2);
      p[2]-=t*.024*max(0,cos(a))**6*min(w/.11,1);
    };
    shell([[.258,.353,.317,163],[.348,.331,.307,123],[.447,.31,.29,83],
      [.528,.275,.252,55],[.575,.238,.216,36],[.593,.179,.155,27],
      [.576,.124,.118,21,0xd0d0d0],[.544,.04,.046,16,0xb5b5b5],
      [.543,.001,.001,15,0x909090]],crease);
    band(.284,.35,.324,.049,0x905d35);
    const curl=(p,a,w)=>{
      const turn=max(0,(w-.34)/.188);
      p[1]+=.02+.038*max(0,cos(a))+turn*(.076*sin(a)**4-.018*cos(2*a));
      notch(p,a,w);
    };
    skin([[.277,.278,.267,shadow],[.264,.37,.325,shadow],[.25,.43,.372,shadow],
      [.242,.475,.404,shadow],[.238,.511,.426,shadow],[.242,.521,.434,0x915126],
      [.25,.529,.442,0x915126],[.263,.528,.44,base],[.268,.517,.431,base],
      [.272,.47,.399,base],[.277,.426,.373,base],[.285,.368,.321,base],
      [.295,.323,.29,base]],curl);
  }else if(style==='FESTIVAL HAT'){
    // Two fabric lengths overlap in a V beneath the cast emblem.
    for(const side of [-1,1]){
      const fold=(p,a)=>{
        const level=p[1],y=level+.071*side*sin(a)+.042*cos(a);
        const k=(1-(abs(y)/.409)**2.23)**(1/2.23);
        p[0]*=k;p[2]*=k;p[1]=y;
      };
      const w=side===1?.436:.449,d=w-.036;
      skin([[.15,w-.032,d-.032,black],[.15,w,d,black],[.159,w,d,base],
        [.227,w,d,base],[.235,w+.002,d+.002,shadow],[.246,w,d,base],
        [.28,w,d,base],[.285,w,d,black],[.285,w-.046,d-.046,black]],fold);
    }
  }else{
    const camp=style.includes('CAMP')||style.startsWith('TOMORROWLAND');
    const candy=style.startsWith('HIT'),acid=style.startsWith('PSYCH');
    const patterned=style==='GOLD CHAIN CAP'||style==='GRAFFITI FONT CAP';
    const highVis=style.startsWith('PHC');
    const shape=(p,a,w)=>{p[1]+=.027*max(0,cos(a))*min(w/.24,1)};
    if(camp){
      shell([[.242,.345,.313,160],[.301,.337,.308,128],[.406,.302,.273,75],
        [.432,.282,.252,67],[.473,.222,.192,45],[.49,.151,.126,26],
        [.496,.001,.001,13]],shape);
    }else{
      shell([[.25,.338,.315,159],[.309,.33,.303,126],[.397,.296,.271,90],
        [.474,.238,.211,56],[.513,.167,.149,36],
        [.531,.09,.082,21],[.536,.001,.001,12]],shape);
      stud(.535);
    }
    const w=camp?.38:.352,d=camp?.239:.23;
    const bill=(p,a,r,v)=>{
      p[2]+=.269;
      p[1]+=.024+.10*(p[2]-.3)-.05*(p[0]/w)**2;
      if(v!==3){p[3]=.5+p[0]*.53;p[4]=170+(p[2]-.03)*166}
    };
    const under=candy?0xdedce0:shade(base,.57),edge=acid?0xf8d7df:shade(base,.68);
    const underside=[.001,.36,.7,.87,.977].map(k=>[.28,k*w,k*d,under]);
    skin([...underside,[.286,w,d,edge],[.296,w,d,edge]],bill);
    if(patterned){
      shell([1,.96,.84,.68,.47,.26,.001].map(k=>[.296+.009*(1-k),k*w,k*d,190]),bill);
    }else{
      const rim=candy?white:highVis?0xf2ff6e:base;
      skin([[.296,w,d,rim],[.301,w*.965,d*.965,rim],[.303,w*.9,d*.9,base],
        [.304,w*.87,d*.87,edge],[.305,w*.85,d*.85,base],[.306,w*.67,d*.67,base],
        [.306,w*.4,d*.4,base],[.306,.001,.001,base]],bill);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  // The wrap seam needs two UV values but a single lighting normal.
  const n=geo.attributes.normal,vec=new T.Vector3();
  for(const [a,b] of seams){
    vec.set(n.getX(a)+n.getX(b),n.getY(a)+n.getY(b),n.getZ(a)+n.getZ(b)).normalize();
    for(const v of [a,b])n.setXYZ(v,vec.x,vec.y,vec.z);
  }
  return geo;
}

function festival(head,kit){
  // Feather clusters stand above the folded blue band.
  kit.oval(head,0,.377,.222,.066,.052,.083,0x981434,.16,0,14);
  for(let i=-2;i<=2;i++){
    const x=.091*i,y=.494-.019*i*i;
    kit.oval(head,x,y,.161,.043,.108,.026,0xc42143,.14,-.44*i,14);
    for(let j=0;j<5;j++){
      const a=i*.44,r=j*.022-.038;
      kit.oval(head,x+r*sin(a),y+r*cos(a),.184,.053-j*.004,.045,.012,0xb41d42,.15,-a,10);
    }
  }
  const crest=new T.Shape();
  crest.moveTo(0,-.129);
  crest.bezierCurveTo(-.025,-.07,-.217,.021,-.077,.11);
  crest.bezierCurveTo(-.103,.063,-.08,.029,-.06,.021);
  crest.bezierCurveTo(-.043,.081,.053,.088,.069,.057);
  crest.quadraticCurveTo(.09,.089,.062,.112);
  crest.bezierCurveTo(.218,.089,.039,-.022,0,-.129);
  for(const [scale,z,col] of [[1.07,.284,black],[1,.299,0xffb716]]){
    const plaque=new T.ExtrudeGeometry(crest,{depth:.018,bevelSize:.006,bevelThickness:.005,bevelSegments:2,curveSegments:9});
    plaque.scale(scale,scale,1);plaque.translate(0,.377,z);
    kit.add(head,plaque,col,col===black?.5:1.52);
  }
  for(const s of [-1,1])kit.box(head,s*.043,.387,.324,.033,.041,.009,0x53300f,.004,.45,.68);
}

export function collectionHat(head,spec,kit){
  const style=spec.traits.Head;
  if(!Object.hasOwn(tone,style))return;
  if(!hats.has(style))hats.set(style,build(style));
  const geometry=hats.get(style).clone();
  if(typeof document==='undefined')kit.add(head,geometry,tone[style],.17);
  else kit.print(head,geometry,{image:textile(style)},.17);
  if(style==='FESTIVAL HAT')festival(head,kit);
  if(style.endsWith('CAP')||style.includes('DAD HAT')){
    const strap=shade(tone[style],.45);
    kit.box(head,0,.282,-.304,.186,.042,.026,strap,.01,.19);
    kit.box(head,.049,.282,-.317,.045,.054,.012,0xc8b395,.005,1.4);
    kit.box(head,.049,.282,-.324,.027,.031,.008,strap,.003,.22);
    for(const x of [-.064,-.036,-.008])kit.oval(head,x,.282,-.318,.006,.006,.003,black,.18,0,8);
  }
}
