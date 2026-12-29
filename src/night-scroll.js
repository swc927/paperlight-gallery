// The two long silks share a horizon, with a different composition for each side.
// The scenic drop behind the clock is a third painting, with a modern city.
import * as T from 'three';
const {sin,cos,PI}=Math, turn=2*PI;
function random(s){return ()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296)}
function layer(w,h){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d');
  function box(col,x,y,a,b){c.fillStyle=col;c.fillRect(x,y,a,b)}
  function wash(start,end,stops){
    const l=c.createLinearGradient(0,start,0,end);
    stops.forEach((v,i)=>l.addColorStop(i/(stops.length-1),v));return l;
  }
  function glow(x,y,r,s,col){
    c.save();c.translate(x,y);c.scale(r,s);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');box(g,-1,-1,2,2);c.restore();
  }
  function dot(col,x,y,r){
    c.beginPath();c.arc(x,y,r,0,turn);c.fillStyle=col;c.fill();
  }
  function line(col,x,y,a,b,size=1){
    c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.lineWidth=size;c.strokeStyle=col;c.stroke();
  }
  function texture(){
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=6;return map;
  }
  return {c,box,wash,glow,dot,line,texture,w,h};
}
function stars(p,rand,n){
  const {line,dot,glow,w,h}=p;
  for(let i=0;i<n;i++){
    const x=rand()*w,y=rand()*h*.65,r=.3+rand()**8*2;
    dot(i%2?'#fff6cfab':'#c6e9ff97',x,y,r);
    if(r>2){
      glow(x,y,22,22,'#ffda8d8a');line('#fff3cb',x,y-8,x,y+8,1.2);line('#fff2bd',x-5,y,x+5,y);
    }
  }
}
function ridges(p,rand,y,amplitude,colors,cities=false){
  const {c,box,w,h,wash,line}=p;
  const d=rand()*15,depth=amplitude;
  const height=x=>y-depth*(.31+.26*cos(x*.010+d)+.154*sin(x*.019-d)+.077*sin(x*.048)+.051*cos(.15*x));
  c.beginPath();c.moveTo(0,h);
  for(let x=0;x<=w;x+=2)c.lineTo(x,height(x)+rand()*4);
  c.lineTo(w,h);c.fillStyle=wash(y-depth*.83,y,colors);c.fill();
  c.lineWidth=1.6;c.strokeStyle='#fbd79d68';c.stroke();
  for(let j=0;j<w*.75;j++){
    const x=rand()*w,s=rand()*depth*.37,v=height(x)+rand()*depth*.3;
    if(cities){if(rand()>.64)box('#ffc989b8',x,v+20,2,1.6);continue}
    line(rand()<.45?'#2c324433':'#ffeecc17',x,v,x+s*.48,v+s,rand()*3);
  }
}
function tower(p,x,y,k,n,rand){
  const {c,box,line,dot,glow,wash}=p;
  c.save();c.translate(x,y);c.scale(k,k);
  const gold='#ffd782',ink='#131d38';
  box(ink,-5,-n*66-52,10,96);
  for(let i=0;i<5;i++)dot(gold,0,-n*66-58+i*8,1+i);
  for(let j=0;j<n;j++){
    c.save();c.translate(0,-66*j);
    const a=88-7*j;
    box('#4a2532',-a*.7,-63,a*1.4,64);
    box(wash(-50,-7,['#ef7054','#ffd790']),-a*.64,-41,a*1.28,29);
    for(let i=-6;i<=6;i++){
      const u=i*a*.108;
      box(ink,u-1,-49,i%3?2:5,49);
      if(i%3===0)box(gold,u,-46,1.5,42);
    }
    for(const t of [-10,-3,-36])box(ink,-a*.82,t,1.64*a,4);
    for(const s of [-1,1]){
      c.save();c.scale(s,1);
      c.beginPath();c.moveTo(-1,-93);c.bezierCurveTo(a*.54,-48,a,-57,a*1.26,-76);
      c.quadraticCurveTo(a*1.08,-39,a*.53,-44);c.lineTo(-1,-44);c.fillStyle=ink;c.fill();
      c.strokeStyle='#e7aa64';c.lineWidth=2;c.stroke();
      for(let r=2;r<=12;r++){
        const u=r*a*.088;
        line('#b68255a6',u*.86,-59-31*(1-r/12)**2,u,-48-6*(r/12)**2,1.3);
      }
      line(gold,a*1.07,-60,a*1.07,-32);
      glow(a*1.07,-38,23,24,'#ec653cc2');dot('#ffe792',a*1.07,-39,4.2);
      c.restore();
    }
    if(rand()<.5)glow(0,-24,50,28,'#ff8c4661');
    c.restore();
  }
  c.restore();
}
function pine(p,rand,x,y,len,angle,depth){
  const z=x+len*sin(angle),v=y-len*cos(angle);
  p.line('#122237',x,y,z,v,depth*depth*.42+1);
  if(depth){
    for(let i=0;i<3;i++)pine(p,rand,z,v,len*(.52+rand()*.28),angle*.77+.79*(i-1)+rand()*.41-.21,depth-1);
  }else{
    for(let i=0;i<9;i++){
      const a=z+rand()*54-27,b=v+rand()*20-10;
      p.dot(i%3?'#13213a':'#223b50',a,b,6+rand()*9);p.line('#f4c581a6',a-3,b-8,a+6,b-8,1.4);
    }
  }
}
function silk(side){
  const w=3072,h=880,p=layer(w,h),{c,box,dot,glow,line,wash}=p,rand=random(side>0?90:531);
  const dark=side>0;
  box(wash(0,695,dark?['#111630','#234874','#65a9bb','#fed99d']:['#2a1d4b','#8e4f78','#f88c79','#ffd899']),0,0,w,h);
  stars(p,rand,965);
  const moon=dark?1850:815;
  glow(moon,303,356,356,'#ffde879e');dot('#fff2cb',moon,303,84);
  for(let j=0;j<82;j++)glow(rand()*w,307+rand()*223,110+rand()*251,rand()*19,'#fff7cf49');
  for(let i=0;i<3;i++)ridges(p,rand,578+i*65,280-i*22,
    [i===0?'#745475':i===1?'#374062':'#1a3049',i===0?'#e3a888':i===1?'#89849b':'#627e8f']);
  for(let j=0;j<6;j++){
    const x=j*512+250+(rand()-.5)*126,base=655+rand()*51;
    if(j!==(dark?3:1))tower(p,x,base,j%3===2?.75:.91,j%3===2?3:4,rand);
    for(let i=-2;i<=2;i++)if(i)tower(p,x+101*i,base-18,.38+rand()*.17,1,rand);
    for(let k=0;k<220;k++)dot('#091b2e',x+rand()*523-261,base+rand()*87-22,rand()*19);
    for(let k=0;k<60;k++){
      const a=x+rand()*410-205,b=base+rand()*46;
      glow(a,b,14,10,'#ff873484');dot('#ffda7c',a,b,1.9);
    }
    pine(p,rand,j*512+rand()*170,765,105,.15,4);
    // Flock crossing the flanks of the mountain.
    for(let i=0;i<7;i++){
      const a=x-180+21*i,b=316-i*8+rand()*34;
      c.beginPath();c.moveTo(a-9,b-5);c.quadraticCurveTo(a-4,b-6,a,b);
      c.quadraticCurveTo(a+4,b-6,a+10,b-4);c.strokeStyle='#231d33';c.lineWidth=1.9;c.stroke();
    }
  }
  for(let i=0;i<11600;i++)box(i%2?'#ffeec71b':'#18182e21',rand()*w,rand()*h,rand()*12,rand()*1.9);
  for(let i=0;i<w;i+=3)line('#ffd39f0b',i,0,i,h);
  return p.texture();
}

// Continuous panoramas are divided at the pillars, so the visitor can
// read one chapter at a time or step across the aisle to see all six.
export function scrolls(scene,kit){
  const g=new T.PlaneGeometry(1,1),pcs=[];
  for(const a of [-1,1]){
    const map=silk(a),mat=new T.MeshBasicMaterial({map});
    for(let j=0;j<6;j++){
      const z=7.5-3*j,turn=-a*PI/2;
      const panel=g.clone(),uv=panel.attributes.uv;
      for(let i=0;i<4;i++)uv.setX(i,((a<0?j:5-j)+uv.getX(i))/6);
      const item=new T.Mesh(panel,mat);
      item.position.set(6.89*a,6.51,z);item.rotation.y=turn;item.scale.set(2.75,4.12,1);
      scene.add(item);
      for(const s of [-1,1]){
        kit.box(0x7d432b,6.84*a,6.51,z+1.315*s,.092,4.11,.132);
        kit.lamp(0xeab66f,6.775*a,6.51,z+1.248*s,.018,4.1,.022);
      }
    }
    pcs.push(mat);
  }
  return (t,cue)=>{
    for(const mat of pcs)mat.color.setRGB(.73+.12*cue.rose,.65+.12*cue.power,.61+.22*cue.blue);
  };
}

export function skyline(scene){
  const w=2048,h=1408,p=layer(w,h),{box,dot,glow,line,wash}=p,rand=random(938);
  box(wash(0,1050,['#060c23','#12254e','#244680','#955d92','#fbaf75']),0,0,w,h);
  stars(p,rand,1940);
  glow(960,677,850,637,'#92edffe6');
  for(let j=0;j<90;j++)glow(rand()*w,620+rand()*355,130+rand()*230,rand()*16,'#ffe7d438');
  for(let i=0;i<3;i++)ridges(p,rand,979+i*58,258-i*28,
    [i===0?'#594876':i===1?'#373459':'#152a4a',i===0?'#e6a185':i===1?'#a57888':'#536789'],true);
  function building(x,y,d,light){
    box('#101e36',x,y,d,h-y);
    box('#192b48',x,y,d*.28,h-y);
    box('#182339',x+d*.09,y-d*.11,d*.81,d*.13);
    if(rand()>.66){
      line('#142137',x+d*.66,y,x+d*.66,y-d*.68,2.8);dot('#ff9479',x+d*.66,y-d*.68,1.7);
    }
    for(let i=x+4;i<x+d-4;i+=6)for(let j=y+5;j<1260;j+=8)
      if(rand()<light)box(rand()<.69?'#ffc584bd':'#98e5fcea',i,j,3,3.5);
    if(rand()<.38)box('#fdbf6e',x+1,y,2,1160-y);
  }
  for(let i=0;i<2;i++)for(let x=0;x<w;){
    const d=14+rand()*65;building(x,980+i*83+rand()*127,d,.34-i*.07);x+=d;
  }
  // A stepped tower on the east bank with illuminated crown and spire.
  const tx=1427;
  box('#1a2c41',tx-36,822,72,431);box('#37506b',tx-15,735,30,92);
  for(let j=0;j<8;j++){
    const y=776+j*35;
    for(let i=0;i<34;i++){
      const b=36-i*.213;
      box(i%5?'#1c425b':'#5d92a3',tx-b,y+i,2*b,1);
      box('#11243966',tx+10,y+i,b-10,1);
      if(!i)box('#9bfff7',tx-b-3,y,2*b+6,2.6);
    }
    for(let i=-2;i<=2;i++)line('#70ffff81',tx+i*13,y,tx+i*11,y+33,1.6);
  }
  for(let i=0;i<4;i++)box('#9afcff',tx-16,737+i*9,32,1.5);
  line('#f5fcfe',tx,734,tx,671,2);dot('#fff9cc',tx,669,4);glow(tx,669,33,33,'#ffccb5d5');
  for(let i=0;i<172;i++){
    const x=rand()*w,y=1115+rand()*58;
    glow(x,y,27,26,'#ff88355e');dot('#ffd883',x,y,rand()*3);
  }
  box(wash(1170,h,['#263455','#0e1327']),0,1170,w,h-1170);
  for(let i=0;i<4900;i++){
    const x=rand()*w,y=1170+rand()*170;
    box(i%2?'#efaf696e':'#669cc77e',x,y,rand()*12,1+rand());
  }
  const mat=new T.MeshBasicMaterial({map:p.texture()});
  const drop=new T.Mesh(new T.PlaneGeometry(14.3,10.2),mat);
  drop.position.set(0,5,-14);scene.add(drop);
  return (t,cue)=>mat.color.setRGB(.93-.39*cue.blue+.07*cue.rose,.90-.23*cue.rose,.88+.12*cue.blue);
}
