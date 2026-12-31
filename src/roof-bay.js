// An original wraparound view from the water. The pool traces into
// the same cylindrical skyline, so lights stay aligned as the camera moves.
import * as T from 'three';

const {PI,sin,cos}=Math,tau=2*PI;
export const bayRadius=88;
const width=8192,height=1536,horizon=1008;
export function randomSequence(n){
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
}
export function paint(w,h,draw){
  const board=document.createElement('canvas');
  board.width=w;board.height=h;
  draw(board.getContext('2d'));
  const map=new T.CanvasTexture(board);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=T.RepeatWrapping;
  return map;
}
export function halo(c,x,y,w,h,color){
  c.save();c.translate(x,y);c.scale(w,h);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
export function shade(c,x,y,w,h,colors){
  const g=c.createLinearGradient(x,y,x+w,y+h);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}
export function bayPanorama(mobile,day=false,weather='clear',reuse){
  const seed=randomSequence(762);
  const scale=mobile?.5:.75;
  const wet=weather==='rain',snow=weather==='snow',clear=!wet&&!snow;
  function draw(c){
    c.save();
    c.scale(scale,scale);
    c.translate(width/2,horizon);
    function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
    function line(color,stroke,...a){
      c.beginPath();
      for(let i=0;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);
      c.strokeStyle=color;c.lineWidth=stroke;c.stroke();
    }
    function polygon(color,...a){
      c.beginPath();for(let i=0;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);
      c.fillStyle=color;c.fill();
    }
    function circle(color,x,y,r,stroke=0){
      c.beginPath();c.arc(x,y,r,0,tau);
      if(stroke){c.strokeStyle=color;c.lineWidth=stroke;c.stroke()}
      else{c.fillStyle=color;c.fill()}
    }
    function beacon(x,y,color,size){
      halo(c,x,y,size*5,size*5,color+'62');
      circle(color,x,y,size);
    }
    function aura(color,strength,fn){
      c.save();c.shadowColor=color;c.shadowBlur=strength*scale;fn();c.restore();
    }
    const x0=-width/2;
    const dusk=c.createLinearGradient(0,-horizon,0,70);
    const sky=day?(clear?
      ['#246cbd','#58b2ee','#87cdf3','#b9e5fa','#c5ebf8','#ffe2b4','#ffd49b']:
      ['#446786','#849dbd','#a3b8d2','#bccce1','#d4dee9','#f9dfc8','#fdd4a2']):
      clear?['#030a21','#111845','#212e67','#465092','#915f99','#eb8e98','#ffb784']:
      ['#0d142d','#1f2845','#394465','#55567a','#756887','#b97a96','#ed9e82'];
    sky
      .forEach((color,i)=>dusk.addColorStop([0,.48,.69,.82,.88,.94,1][i],color));
    rect(x0,-horizon,width,1190,dusk);
    halo(c,70,-7,850,420,day?'#fff1c87a':'#ff90896c');
    for(let i=0;i<1600;i++){
      const x=x0+seed()*width,y=-180-seed()*845;
      const radius=.4+seed()*.96;
      if(!day&&clear)circle(['#abf2ff95','#feccbf99','#ffffff66'][i%3],x,y,radius);
    }
    for(let i=0;i<132;i++){
      const x=x0+seed()*width,y=-338+seed()*320,w=16+seed()*295;
      halo(c,x,y,w,5+seed()*18,day?'#ffffff57':i%2?'#e19fb832':'#43145442');
    }
    const mx=-295,my=-349;
    c.save();
    if(!clear)c.globalAlpha=.17;
    if(day)halo(c,mx,my,450,388,'#fff8cfed');
    halo(c,mx,my,212,212,'#fdc8db4b');
    halo(c,mx,my,84,84,'#ffc98d6e');
    aura('#ffe7b6',20,()=>circle(day?'#fffefa':'#fff6d5',mx,my,day?37:26));
    for(let i=0;i<18;i++){
      const a=seed()*tau,r=seed()*18;
      const radius=seed()*5;
      if(!day)circle('#ffd6ab30',mx+cos(a)*r,my+sin(a)*r,radius);
    }
    c.restore();
    // The cloud seed is separate from the skyline so changing the weather
    // never moves a building, cabin, boat or window.
    if(day||!clear){
      const cloud=randomSequence(391);
      for(let k=0;k<(clear?45:93);k++){
        const x=x0+cloud()*width,y=-142-cloud()*645,w=65+cloud()*187;
        for(let j=0;j<7;j++){
          const dx=x+cloud()*w*1.4,r=w*(.22+cloud()*.6);
          const py=y-r*.36,fill=clear?'#fffef9c4':day?'#d7dcec81':'#4b526d7a';
          for(const cx of [dx,dx-width,dx+width]){
            if(Math.abs(cx)>width*.5+r)continue;
            halo(c,cx,py,r,r*.58,fill);
            halo(c,cx,py+r*.09,r,r*.32,clear?'#aecff64d':day?'#687b9b47':'#30375450');
            halo(c,cx,py-r*.18,r*.7,r*.42,clear?'#fffef992':day?'#d7e9f240':'#565a7424');
          }
        }
      }
    }
    // Distant waterfront resolves into cyan, violet and amber office ribbons.
    const ribbons=day?['#bceaf6','#ffddb6','#d6e4ef','#97e3f6','#7dcae7','#b9d9df']:['#8eaffc','#fee2a1','#61dbff','#ff8abc','#f4ab5d','#80e7d2'];
    const windows=day?['#6bb6e1','#deeff8','#5188b6','#ffddbb','#d4e9f9']:['#bef6ff','#ffd496','#87c6f4','#fff1bb','#e2d5f7'];
    function tower(x,y,w,h,tier){
      const top=y-h,r=ribbons[Math.floor(seed()*ribbons.length)];
      const delta=w*(.18+.24*seed()),unit=tier?6+seed()*4:9;
      rect(x,top,w,h,day?(tier?'#456c93':'#99b6ce'):tier?'#241e46':'#4d4875');
      rect(x,top,delta,h,day?(tier?'#9fc6d9':'#b3d1e2'):tier?'#323359':'#585585');
      if(tier){
        rect(x+delta,top,w-delta,h,shade(c,x+delta,top,w-delta,h,day?['#83badb','#42628e','#7594ae']:['#323d69','#111a38','#283461']));
        for(let i=0;i<3;i++){
          const m=seed()*w;
          rect(x+m,top-i*3,(w-m)*seed(),3+i*3,day?'#6a92ad':'#242148');
        }
        if(h>190){
          rect(x+w*.34,top-16,1.4,16,r);
          circle('#ff656d',x+w*.34,top-17,1.85);
        }
        if(seed()<.5){
          line(r+'ce',1.6,x+delta,y,x+delta,top,x+w,top,x+w,y);
          rect(x+delta,top+5,w-delta,1.7,r);
        }
        if(seed()<.65)rect(x,top,w,4,r);
      }
      for(let i=4;i<h-3;i+=unit){
        const tint=seed()<.27?r:windows[~~(seed()*windows.length)];
        c.globalAlpha=(tier?.3:.17)+seed()*.43;
        if(i>10&&seed()<.11)rect(x+3,top+i,w-5,2.3,tint);
        else for(let u=3;u<w-3;u+=7)if(seed()<.56)rect(x+u,top+i,4.65,unit*.39,tint);
      }
      c.globalAlpha=1;
    }
    for(let x=x0-5;x<width/2;){
      const w=26+seed()*63;
      tower(x,108,w,95+seed()*96,0);x+=w*.91;
    }
    halo(c,0,8,1380,167,'#ff24901f');
    for(let x=x0-45;x<width/2;){
      const w=37+seed()*96;
      const cove=x<530&&x> -228,side=x<-488&&x> -780;
      const size=cove?24:side?62:109+127*(.5+.5*cos(x*.0078))+seed()*93;
      tower(x,124,w,size,1);x+=w-3;
    }
    // The Singapore Flyer. Splayed legs, tension cables and individual capsules.
    function wheel(x,y,r){
      aura('#aa63ec',10,()=>{
        circle('#916deb',x,y,r+6,2);
        circle('#ffdfef',x,y,r,3);
        circle('#f3b7ff',x,y,r-5,2.5);
      });
      for(let i=0;i<28;i++){
        const a=tau*i/28,x1=x+cos(a)*r,y1=y+sin(a)*r;
        line('#ead9ea79',1.05,x1,y1,x+cos(a-.5)*8,y+sin(a-.5)*8);
        line('#ffdfdf7d',1,x1,y1,x+cos(a+.5)*9,y+sin(a+.5)*9);
        c.save();c.translate(x1,y1);c.rotate(a+PI/2);
        rect(-7,-3.5,14,7,'#5a4479');rect(-5,-2,10,4,'#ffceea');
        c.restore();
      }
      for(const j of [-1,1]){
        line('#876ab2',10,x,y,x+64*j,y+r+21);
        line('#ffcaed',3,x,y,x+64*j-3,y+r+21);
      }
      beacon(x,y,'#facbeb',8);
    }
    wheel(-464,-38,109);
    // Garden conservatories and the elevated trees beyond the podium.
    for(let i=0;i<7;i++){
      const x=485+i*26,y=22+sin(i*1.4)*19;
      polygon('#933980',x-21,y,x+21,y,x+3,y+28,x+7,110,x-6,110,x-4,y+28);
      for(let j=-2;j<=2;j++)line('#ffa6c7',1,x+j*9,y,x+j*1.8,y+27,x+j*1.8,95);
      line('#ffb7db',3,x-22,y,x+22,y);
    }
    // The cantilevered sky park and three pairs of curved, glazed towers.
    c.save();c.translate(97,95);
    for(let k=-1;k<=1;k++){
      const center=k*166,h=328-k*3;
      c.save();c.translate(center,0);
      polygon(day?'#537795':'#111c3c',-71,0,-51,-h,-12,-h,-15,0);
      for(let i=0;i<7;i++){
        const t=i/7;
        line('#a7bdf2',1.5,-71+t*53,0,-51+t*39,-h);
      }
      const edge=t=>-27-27*t*t;
      const glass=shade(c,-45,0,107,0,day?['#b2d8e1','#588dc2','#3e6890','#86c6e3','#486c9f']:['#3e5a88','#1a2b54','#192749','#364378','#233662']);
      c.fillStyle=glass;c.beginPath();c.moveTo(-52,0);c.quadraticCurveTo(-27,-130,-27,-h);
      c.lineTo(50,-h);c.lineTo(56,0);c.fill();
      for(let j=0;j<55;j++){
        const t=j/55,x=edge(t),w=50+6*t-x;
        const y=-h+j*h/55;
        rect(x,y,w,.97,'#acbaf491');
        for(let i=0;i<14;i++)if(seed()<.66){
          c.globalAlpha=.31+seed()*.66;
          rect(x+1+w*i/14,y+1.4,w/16,2.95,day?(seed()<.71?'#588db3':'#ccf2ff'):seed()<.71?'#ffdb93':'#c2e5ff');
        }
        c.globalAlpha=1;
      }
      for(let j=0;j<5;j++)line('#abc9e8aa',1.45,-24+16*j,-h,-51.5+21*j,0);
      aura('#76a6ff',7,()=>{
        for(let j=0;j<4;j++)line(j?'#9abff8':'#ffedba',j?1.35:3,49+j*4,-h,56+j*5,0);
        c.beginPath();c.moveTo(-52,0);c.quadraticCurveTo(-27,-130,-27,-h);c.strokeStyle='#fbe7bd';c.lineWidth=3;c.stroke();
      });
      rect(-11,-h,3,h,'#9c9ed0b0');
      rect(53,-h,4,h,'#b9d6f5cc');
      c.restore();
    }
    const park=c.createLinearGradient(0,-357,0,-318);
    park.addColorStop(0,'#fcefbb');park.addColorStop(.48,'#d7815e');park.addColorStop(.6,'#442c47');park.addColorStop(1,'#091c32');
    c.beginPath();c.moveTo(-318,-360);c.bezierCurveTo(-262,-333,93,-354,245,-349);
    c.lineTo(242,-321);c.lineTo(-229,-327);c.quadraticCurveTo(-292,-327,-318,-360);c.fillStyle=park;c.fill();
    aura('#ef805b',9,()=>{
      for(let j=0;j<3;j++){
        c.beginPath();c.moveTo(-314+j*17,-357+9*j);
        c.bezierCurveTo(-222,-336+5*j,-43,-351+5*j,246,-346+6*j);
        c.strokeStyle=j===0?'#fff8e3':'#ffe699';c.lineWidth=j===0?4:1.9;c.stroke();
      }
    });
    for(let i=-240;i<239;i+=7){
      const y=-345-2*sin(i*.009);
      rect(i,y-2,3,5,'#fff6d0');
      if(seed()<.85)continue;
      line('#152336',2,i,y-2,i-1,y-12);
      circle('#102e3c',i+1,y-12,4+seed()*4);
    }
    c.restore();
    // Softly illuminated ArtScience lotus petals.
    function petal(x,y,s,angle){
      c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);
      const petal=shade(c,-25,0,55,0,['#574881','#efb2df','#fff2f5','#a5abdf','#574881']);
      c.fillStyle=petal;c.beginPath();c.moveTo(0,0);
      c.bezierCurveTo(-14,-8,-36,-93,-17,-112);c.quadraticCurveTo(3,-117,19,-108);
      c.quadraticCurveTo(33,-45,0,0);c.fill();
      c.strokeStyle='#ffecd3';c.lineWidth=1.5;c.stroke();
      line('#8c6eac',2.9,-12,-110,14,-106);
      c.restore();
    }
    const quay=106;
    for(const i of [-3,3,-2,2,-1,1,0])petal(-230,quay,1.08+.066*Math.abs(i),i*.344-.06);
    for(let i=0;i<24;i++){
      const x=-95+i*20,y=55+5*sin(i*.48);
      rect(x,y,20,60,'#293453');rect(x,y,20,3,'#fff49a');
      for(let j=1;j<5;j++)rect(x+5*j-5,y+6,3.4,26,'#db977b');
    }
    for(let x=x0;x<width/2;x+=38){
      rect(x,quay-9,39,12,'#182342');
      beacon(x,quay-10,'#ffde8e',2.2);
      if(x<-370||x>440){
        circle('#142f47',x,quay-17,6+seed()*9);
        line('#372139',2,x,quay-17,x,quay);
      }
    }
    const water=shade(c,0,quay,0,420,day?['#78c8de','#2a97c7','#16699c']:['#3a4274','#0c3358','#101f39']);
    rect(x0,quay,width,428,water);
    for(let x=x0+2;x<width/2;x+=28){
      const color=windows[~~(seed()*windows.length)],len=40+seed()*303;
      for(let j=0;j<26;j++){
        const t=seed();c.globalAlpha=(1-t)*seed()*.48;
        rect(x+(.5-seed())*(10+t*44),quay+t*len,6+seed()*18,1+seed()*2,color);
      }
    }
    c.globalAlpha=1;
    for(let i=0;i<37;i++){
      const x=x0+seed()*width,y=quay+9+seed()*142;
      line('#c6d3fe8f',1.4,x-62,y+3,x,y,x-66,y-1);
      polygon('#161b2e',x-2,y+1,x+22,y+1,x+28,y-4,x-4,y-4);
      rect(x+8,y-8,12,4,'#f6b68f');circle('#fff5cc',x+12,y-9,1.8);
    }
    if(day||!clear)rect(x0,-horizon,width,height,clear?'#ffdcb318':day?'#91a8c136':'#7382a42a');
    c.restore();
  }
  // Redraw the same backing store at a weather change, then share one GPU
  // texture between the sky, pool and deck. No second panorama allocation.
  if(!reuse)return paint(width*scale,height*scale,draw);
  draw(reuse.image.getContext('2d'));
  reuse.needsUpdate=true;
  return reuse;
}

export function wrapBay(scene,map){
  const positions=[],uv=[],index=[];
  const step=width/tau,segments=144,high=horizon/step,low=(horizon-height)/step;
  for(let i=0;i<=segments;i++){
    const t=i/segments,a=(t-.5)*tau;
    for(const [y,v] of [[high,1],[low,0]]){
      positions.push(sin(a)*bayRadius,y*bayRadius,-cos(a)*bayRadius);
      uv.push(t,v);
    }
    if(i<segments){
      const j=i*2;
      index.push(j,j+2,j+1,j+2,j+3,j+1);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(index);
  const city=new T.Mesh(geometry,new T.MeshBasicMaterial({map,side:T.DoubleSide,toneMapped:false,fog:false}));
  scene.background=new T.Color('#030a21');
  scene.add(city);
}
