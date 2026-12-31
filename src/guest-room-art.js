// Original lacquer panels and inlaid surfaces for empty and occupied bays.
import * as T from 'three';
import {words as text} from './social-menu.js';
const TAU=2*Math.PI;
const random=seed=>()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
export function paint(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  return t;
}
function wash(c,w,h,...colors){
  const g=c.createLinearGradient(0,0,0,h);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  c.fillStyle=g;c.fillRect(0,0,w,h);
}
function pool(c,x,y,w,h,color){
  c.save();c.translate(x,y);c.scale(w,h);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
function ring(c,x,y,r,color,width){
  c.beginPath();c.arc(x,y,r,0,TAU);
  if(width){c.lineWidth=width;c.strokeStyle=color;c.stroke()}
  else{c.fillStyle=color;c.fill()}
}
function type(c,s,x,y,size,color,w,body=false){
  c.font=body?'800 '+size+'px Nunito,sans-serif':size+'px Display,Georgia,serif';
  c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y,w);
}

export function moonStudy(i,number){
  return paint(768,768,(c,w,h)=>{
    const r=random(31+i),[ink,silk,sky]=[
      ['#122e37','#478079','#efb995'],['#341c34','#93506a','#ffcb95'],
      ['#142644','#53598b','#faafa5'],['#133538','#267680','#e6ca89'],
      ['#342434','#a5705d','#f8cc8c'],['#1f1f3c','#7f628d','#f7c4b8']
    ][i];
    wash(c,w,h,ink,silk,sky,ink);
    const mx=384+Math.sin(i*2.1)*137,my=278+32*Math.sin(i*1.1);
    pool(c,mx,my,324,324,'#ffd4887d');
    for(let j=0;j<270;j++)ring(c,w*r(),354*r(),r()*1.6,'#ffeac795');
    for(const d of [119,129,164,219])ring(c,mx,my,d,'#fff2c88a',1);
    ring(c,mx,my,108,'#fff0bc');
    c.save();c.translate(mx,my);
    for(let j=0;j<100;j++){
      c.rotate(TAU/100);c.fillStyle='#ffecb879';c.fillRect(-.8,133,1.6,j%5?17:49);
    }
    c.restore();
    for(let j=0;j<6;j++){
      c.beginPath();c.moveTo(-10,h);
      let p=0;
      for(let x=-5;x<w+10;x+=2){
        p=.94*p+(r()-.5)*6;
        c.lineTo(x,345+50*j+55*Math.sin(i+j*2+x*.011)+20*Math.sin(j+x*.026)-.00047*(x-384)**2+p);
      }
      c.lineTo(w+5,h);c.closePath();
      const g=c.createLinearGradient(0,260+46*j,0,468+46*j);
      g.addColorStop(0,j%2?silk:ink);g.addColorStop(1,j<4?sky:ink);
      c.fillStyle=g;c.fill();c.lineWidth=2.5;c.strokeStyle='#ffdb95';c.stroke();
    }
    // Hand-inked pine branches, clusters of needles and gold leaf.
    c.save();if(i%2){c.translate(w,0);c.scale(-1,1)}
    function branch(x,y,a,l,d){
      const u=x+Math.cos(a)*l,v=y+Math.sin(a)*l;
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+l*.3,v,u,v);
      c.lineWidth=d*2+1;c.strokeStyle=ink;c.stroke();
      if(d>0){
        branch(u,v,a+(r()-.5)*.8,l*.75,d-1);
        branch(u,v,a-r()*.9,l*.67,d-1);
      }else for(let k=0;k<64;k++){
        const b=r()*TAU,rr=Math.sqrt(r());ring(c,u+rr*35*Math.cos(b),v+rr*12*Math.sin(b),1+r()*3,k%5?ink:'#ffe6ae');
      }
    }
    branch(-28,500,-.32,124,4);c.restore();
    pool(c,384,703,638,251,ink+'ff');
    for(const b of [18,26]){c.lineWidth=b===18?3:1;c.strokeStyle='#ecce8d';c.strokeRect(b,b,w-2*b,h-2*b)}
    for(const x of [18,w-18])for(const y of [18,h-18]){
      c.save();c.translate(x,y);c.scale(x>384?-1:1,y>384?-1:1);
      c.strokeRect(7,7,40,40);c.strokeRect(15,15,23,23);c.restore();
    }
    type(c,number?'PhantaBear #'+number:text('Exhibit your bear','展出你的熊','展出你的熊'),384,642,63,'#fff1c6',625);
    type(c,number?text('T A P    T O    V I E W','点击查看','點擊查看'):text('T A P    T O    A P P L Y','点击申请','點擊申請'),384,705,23,'#ffda9b',535,true);
  });
}
export function nameplate(entry){
  return paint(1152,192,(c,w,h)=>{
    wash(c,w,h,'#442735','#241521','#120c18');
    c.lineWidth=2;c.strokeStyle='#ca975f';c.strokeRect(6,6,w-12,h-12);
    if(entry?.number==null){
      type(c,text('Open for exhibition','开放展位','開放展位'),w/2,h/2,77,'#ffde98',930);
      return;
    }
    const title='PhantaBear #'+entry.number;
    const rarity=entry.rarityLabel,price=entry.priceLabel,queue=entry.queueLabel;
    const cx=512;
    // Keep the price separate from a rarity rank. The wallet and schedule
    // live on the detail card, which remains the accessible text equivalent.
    c.fillStyle='#c6965d8c';c.fillRect(cx,28,2,h-56);
    c.save();c.translate(cx,h/2);c.rotate(Math.PI/4);
    c.fillStyle='#ffda9c';c.fillRect(-10,-10,20,20);c.restore();
    type(c,title,cx/2,price?60:96,70,'#fff1ce',cx-62);
    if(price)type(c,price+' '+text('/ month','/ 月'),cx/2,134,50,'#ffd180',cx-62,true);
    const right=(w+cx)/2;
    type(c,rarity||text('Guest exhibition','嘉宾展览','嘉賓展覽'),right,queue?61:96,64,'#ffdf96',w-cx-64,true);
    if(queue)type(c,queue,right,134,51,'#fff2df',w-cx-64,true);
  });
}
export function backlight(){
  return paint(512,512,c=>{
    // Only the penumbra is visible behind the projecting enamel housing.
    c.shadowColor='#ffb857';c.fillStyle='#ffd677';c.shadowBlur=42;
    c.fillRect(42,42,428,428);c.shadowBlur=15;c.fillRect(42,42,428,428);
  });
}
export function lettering(){
  return paint(1024,144,(c,w,h)=>{
    const sign=text('Collectors’ Salon','收藏家会所','收藏家會所');
    type(c,sign,512,78,116,'#643d23',973);
    type(c,sign,512,73,116,'#ffdfa4',973);
  });
}
export function panel(){
  return paint(768,896,(c,w,h)=>{
    wash(c,w,h,'#140d1a','#663344','#591f37','#2f1523','#0f0f19');
    for(let j=0;j<2;j++){
      pool(c,156+456*j,246,246,510,'#ffae6061');
      pool(c,40+688*j,379,69,245,'#ffc46393');
    }
    for(let x=0;x<w;x+=4){c.fillStyle='#f5c29909';c.fillRect(x,0,1,h)}
    c.save();c.translate(384,440);
    for(let i=0;i<84;i++){
      c.rotate(TAU/84);
      c.beginPath();c.moveTo(-10,0);c.lineTo(-12,356);c.lineTo(0,383);c.lineTo(12,356);c.lineTo(10,0);
      c.strokeStyle='#eeb27639';c.lineWidth=1.5;c.stroke();
    }
    c.restore();
    for(const b of [59,65,72]){c.strokeStyle='#fac26980';c.strokeRect(b,67,w-2*b,758)}
  });
}
export function glow(){
  return paint(128,128,c=>pool(c,64,64,64,64,'#ffeabbb0'));
}
export function marble(){
  return paint(1536,1536,(c,w,h)=>{
    const r=random(92);
    wash(c,w,h,'#190f21','#313041','#1f202d','#312330','#171721');
    for(let j=0;j<1700;j++)pool(c,w*r(),h*r(),30+100*r(),6+60*r(),j%2?'#534d760f':'#10101e22');
    for(let j=0;j<310;j++){
      c.beginPath();let x=w*r(),y=h*r(),a=-.6;
      c.moveTo(x,y);
      for(let k=0;k<140;k++){
        a=.90*a-.06+.48*(r()-.5);x+=r()*5*Math.cos(a);y+=r()*5*Math.sin(a);
        c.lineTo(x,y);
      }
      c.lineWidth=.6+r();c.strokeStyle=j%3?'#ffffff16':'#c5adb330';c.stroke();
    }
    for(let i=0;i<w;i+=128){
      c.fillStyle='#0906179d';c.fillRect(i,0,1,w);c.fillRect(0,i,w,1);
    }
    c.translate(w/2,h/2);
    for(const rad of [79,97,178,193,206,390,395,612,625,632])ring(c,0,0,rad,'#c08a53',rad===193?7:2);
    for(let i=0;i<32;i++){
      c.rotate(TAU/32);c.lineWidth=2;c.strokeStyle='#c89860';c.fillStyle='#825739';
      c.beginPath();c.moveTo(0,79);c.lineTo(-16,119);c.lineTo(0,i%2?150:176);c.lineTo(16,119);c.closePath();c.stroke();
      c.beginPath();c.moveTo(0,225);c.bezierCurveTo(-23,250,-32,312,0,374);c.bezierCurveTo(32,312,23,250,0,225);c.stroke();
      c.fillRect(-1,225,2,137);
    }
  });
}
export function windowView(){
  return paint(512,768,(c,w,h)=>{
    const r=random(628);
    wash(c,w,h,'#142840','#70507d','#df887a','#ffc493','#463258','#1d1932');
    for(let i=0;i<110;i++)ring(c,w*r(),376*r(),r()*1.4,'#fff5cbce');
    pool(c,301,217,124,124,'#ffe0ad90');ring(c,301,217,38,'#fff8da');
    for(let j=0;j<3;j++)for(let x=-30;x<w;x+=27){
      const y=481-137*r()+60*j;
      c.fillStyle=['#91617c','#443250','#201f38'][j];c.fillRect(x,y,25+20*r(),h);
      for(let i=x+5;i<x+30;i+=7)for(let k=y+6;k<710;k+=11)if(r()<.3){c.fillStyle='#ffcd8c';c.fillRect(i,k,3,4)}
    }
  });
}
