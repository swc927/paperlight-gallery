import * as T from 'three';

// The scale is metres. The control points below are in millimetres relative
// to the character's head and the two animated ponytail anchors.
export function styleHair({head,tail,hair,deep,glint,trim,i,add,ball,line,star,grid,lock,spring=false}) {
  const {cos,sin,abs,pow,PI}=Math;
  const rin=i===0,kai=i===1,yuna=i===2,haru=i===3,sora=i===4,rei=i===5;
  spring=!!(spring&&sora);
  const long=yuna||spring;
  const gold='ffbd44',white='fff9ed',black='201d36';
  const vector=(...p)=>new T.Vector3(...p);
  const mix=(a,b,p)=>new T.Color('#'+a).lerp(new T.Color('#'+b),p).getHexString();
  const rich=mix(hair,deep,.42), sun=mix(hair,glint,.26);
  let ordinal=0;
  // Sweep a tapered oval section around each spine. A transported normal keeps
  // the coloured surface and its fine streaks together through sharp curls.
  function tress(points,w,d,outward,{bone=head,c=hair,detail=1,shine=1,twist=0}={}){
    const id=++ordinal;
    const endPoint=points.at(-1);
    const channel=bone===tail?2:endPoint[2]>72&&endPoint[1]>-68?3:1;
    const length=Math.max(0,points[0][1]-endPoint[1]);
    const free=channel===3?1:channel===2 ? .97:Math.min(1,.08+length/770);
    // All vertices within a section have the same freedom. The streaks use
    // identical weights to the surface below them to avoid sliding highlights.
    function weight(g,start,end,count){
      const weights=[];
      for(let j=start;j<=end;j++){
        const value=free*(j/n)**1.92;
        for(let k=0;k<count;k++)weights.push(value);
      }
      g.userData={channel,weights,lane:sin(id*2.71)};
    }
    const curve=new T.CatmullRomCurve3(points.map(p=>vector(...p).multiplyScalar(.001)));
    const n=[8,points.length>6?18:12,points.length>6?21:15][detail];
    const m=[6,9,12][detail];
    const rows=[];
    let z=vector(...outward).normalize();
    // Begin at the broadest part to avoid a singular normal at the root.
    function section(j,normal){
      const t=j/n,tangent=curve.getTangent(t);
      const x=vector().crossVectors(tangent,normal).normalize();
      const side=vector().crossVectors(x,tangent).normalize();
      const tilt=(t-.5)*twist;
      const u=x.clone().multiplyScalar(cos(tilt)).addScaledVector(side,sin(tilt));
      const v=side.clone().multiplyScalar(cos(tilt)).addScaledVector(x,-sin(tilt));
      const r=.001*(.009+pow(1-t,.82)*(.51+1.1*sin(t*PI*.986)));
      rows[j]={center:curve.getPoint(t),u,v,r,t};
      return side;
    }
    const mid=Math.floor(n*.52);
    for(let j=mid;j<=n;j++)z=section(j,z);
    z=vector(...outward).normalize();
    for(let j=mid;j>=0;j--)z=section(j,z);
    const tone=[], g=grid(m,n,(j,a)=>{
      const {center,u,v,r,t}=rows[j];
      const edge=.74+.26*pow(Math.max(0,cos(a)),.5);
      const local=(.72+.33*sin(PI*t*.93))*(.94+.06*cos(3*a+.63*id));
      tone.push(edge*local);
      return center.clone().addScaledVector(u,sin(a)*r*w).addScaledVector(v,cos(a)*r*d).toArray();
    });
    weight(g,0,n,m);
    g.setAttribute('tone',new T.Float32BufferAttribute(tone,1));
    add(bone,g,c,detail ? .00085:.00024,shine);
    if(!detail)return;
    // Fine tapered highlights follow the lock, rather than the camera.
    function streak(a,spread,start,end,colour){
      const pos=[],norm=[],idx=[];
      for(let j=start;j<=end;j++){
        const {center,u,v,r,t}=rows[j],progress=(j-start)/(end-start);
        const thickness=spread*pow(Math.max(.001,sin(PI*progress)),.65);
        for(const k of [-1,1]){
          const b=a+.16*sin(t*3+id)+k*thickness;
          const p=center.clone().addScaledVector(u,r*w*sin(b)).addScaledVector(v,(r*d+.00034)*cos(b));
          const N=v.clone().multiplyScalar(cos(b)).addScaledVector(u,sin(b)*d/w).normalize();
          pos.push(...p.toArray());norm.push(...N.toArray());
        }
        const l=(j-start)*2;
        if(j<end)idx.push(l,l+1,l+2,l+1,l+3,l+2);
      }
      const layer=new T.BufferGeometry();
      layer.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      layer.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
      layer.setIndex(idx);
      weight(layer,start,end,2);
      add(bone,layer,colour,0,.65);
    }
    const side=id%2===0?1:-1;
    streak(side*.67,.033,2,n-1,rich);
    streak(side*-.32,.041,1+id%4,n-2,sun);
    if(detail===2){
      streak(-side*.49,.018,4,n-3,mix(hair,glint,.40));
      streak(side*.21,.075,4+id%2,Math.ceil(n*.59),mix(hair,glint,.2));
    }
  }
  const cap=grid(48,19,(j,a)=>{
    const cut=1.23+(haru||kai||sora ? 1.02:1.08)*(1-T.MathUtils.smoothstep(cos(a),.24,.74))+.035*sin(16*a)+.017*cos(33*a);
    const extent=cut-(kai||haru ? .44:0)*T.MathUtils.smoothstep(cos(a),-.22,.13);
    // Turn the lower edge inwards so the hairline has a shaded underside.
    const t=(1-Math.max(0,j-1)/18)*extent+.005;
    if(j===0)return [.101*sin(t)*sin(a),.008+.128*cos(t),-.009+.098*sin(t)*cos(a)];
    return [.142*sin(t)*sin(a),.009+.165*cos(t),-.009+.148*sin(t)*cos(a)];
  });
  add(head,cap,rich,.0014,.65);

  // The rear sections follow the parting over the crown. Uneven points make
  // staggered wisps around the nape, and frame the silhouette of the bob.
  for(let j=-7;j<=7;j++){
    const a=j*.215,s=sin(a),b=-cos(a),ripple=sin(j*2.7+i);
    const length=(spring?622:[192,147,489,139,136,156][i])+ripple*(long?40:17);
    const bend=[13,-12,36,-16,9,8][i]*sin(j*1.9);
    const radial=(spring?175:[152,151,190,151,129,135][i])+8*cos(j*4);
    const outward=[s,0,b];
    const root=[26*s,163,36*b], shoulder=[116*s,112,119*b-9];
    const crown=[157*s,24,152*b-10];
    const mid=[(157+6*ripple)*s+bend*.35,-length*.54,radial*b-(long?53:18)];
    const tip=[radial*s+bend+(yuna?22:0),-length,radial*b-(yuna?84:8)];
    if(yuna)mid[0]+=18;
    if(spring){
      const spread=Math.max(0,Math.abs(s)-.54)*2.1;
      const side=s<0?-1:1;
      const fall=[(176+12*ripple)*s,-231,175*b-58-spread*52];
      const curl=[s*202+15*ripple,-424,radial*b-62-spread*55];
      const ends=[s*172+27*ripple,-540,radial*b-65-spread*62];
      tip[0]=s*175+42*ripple;tip[2]=radial*b-52-spread*34;
      const under=[s*153,-93,163*b-41];
      tress([root,shoulder,crown,under,fall,mid.map((v,k)=>k===2?v-spread*49:v),curl,ends,tip],
        49,25,outward,{c:j%3?hair:rich,twist:ripple*.22,detail:2});
      if(j%2===0){
        const strand=[[s*131,84,145*b-18],[s*165,-81,179*b-33],[s*188,-236,194*b-47-spread*44],
          [s*180,-321,196*b-60-spread*62],[s*217,-431,194*b-50-spread*69],
          [s*190+19*ripple,-545,195*b-30-spread*55],[tip[0]+21*side,tip[1]+42,tip[2]-33]];
        tress(strand,14,10,outward,{c:j%4?rich:sun,detail:1});
      }
      continue;
    }
    if(!yuna&&j%2===0){
      tress([[s*84,33,b*103],[s*103,-48,b*112],[s*89,-99,b*96-12],
        [s*76+ripple*8,-(rin?153:131)+ripple*9,b*79-19]],31,14,outward,{detail:0,c:rich});
    }
    tress([root,shoulder,crown,mid,tip],yuna?43:37,20,outward,
      {c:j%4===2?rich:hair,twist:.47*ripple});
    if(j%2===0){
      const mid2=[mid[0]+19*s,mid[1]+21,mid[2]+20*b];
      const tip2=[tip[0]+ripple*28+s*9,tip[1]+(kai||haru?49:11),tip[2]+(kai||haru?47:22)*b];
      tress([shoulder,crown,mid2,tip2],yuna?15:10,6,outward,{detail:0,c:j%3?hair:sun});
    }
  }
  // Temples, face-framing locks and fine flyaways.
  for(const s of [-1,1]) {
    if(spring){
      for(let j=0;j<3;j++){
        const a=j*11;
        tress([[s*35,151,53],[s*112,99,80-a*1.6],[s*(120+a),26,92-a],
          [s*(123+a),-77,89-a*1.8],[s*(119+a),-163,119-a*.65],
          [s*(102+a*1.6),-247,158-a*.5],[s*(107+a*1.3),-322,161-a*.63],
          [s*(102+a*2.23),-390+29*j+s*13,149-a*.5]],
          25,13,[s*.61,.07,1],{c:j===2?rich:hair,detail:j===0?2:1,twist:s*.22});
      }
      tress([[s*82,122,88],[s*114,35,106],[s*106,-51,103],[s*105,-150,130],
        [s*89,-236,176],[s*94,-310,176],[s*79,-347,178]],6,3,[s*.38,.06,1],{detail:1,c:sun});
      tress([[s*104,101,75],[s*150,21,68],[s*154,-79,38],[s*167,-161,87],
        [s*182,-236,127],[s*152,-334,148],[s*147,-398,159]],8,5,[s*.42,.02,1],{detail:0,c:hair});
      continue;
    }
    const len=[190,74,242,62,128,167][i]+s*(rei?32:11);
    for(let j=0;j<3;j++){
      const tipX=[110,118,125,126,116,109][i]+j*14;
      tress([[s*32,151,54],[s*108,102,89-j*18],[s*(130+j*9),22,86-j*28],
        [s*(135+6*j),-len*.54,68-j*29],[s*tipX,-len+17*j,84-34*j]],
        j===0?25:29,16,[s,.1,.62],{detail:j===0?2:1,c:j===2?rich:hair,twist:s*.36});
    }
    tress([[s*100,97,90],[s*125,51,101],[s*112,-15,102],[s*103,-len*.73,99]],
      7,4,[s*.5,0,1],{detail:0,c:hair});
    tress([[s*132,81,41],[s*156,12,52],[s*157,-len*.47,54],[s*(165+9*s),-len*.8,37]],
      5,3,[s,0,.2],{detail:0,c:rich});
  }

  // Each artist has a separate hairline, parting and rhythm to the bangs.
  const ends=spring?[[-128,-42],[-101,-6],[-83,10],[-48,14],[-25,16],[7,-17],[37,12],[63,19],[90,10],[118,-14]]:[
    [[-126,-5],[-101,7],[-81,21],[-54,34],[-21,10],[11,22],[62,33],[91,12],[109,-32]],
    [[-130,-22],[-99,-17],[-72,12],[-34,19],[-12,-31],[15,5],[58,22],[93,3],[123,-32]],
    [[-129,-57],[-105,-3],[-76,21],[-31,18],[-6,-22],[36,17],[67,28],[92,7],[116,-44]],
    [[-133,9],[-100,-12],[-75,24],[-49,32],[-11,8],[11,-3],[56,30],[92,8],[123,-9]],
    [[-115,-54],[-100,1],[-68,23],[-34,17],[-8,2],[13,15],[60,28],[77,10],[115,-33]],
    [[-129,-66],[-100,-18],[-67,20],[-26,34],[10,4],[19,-32],[66,19],[96,1],[117,-48]]
  ][i];
  const part=spring?-39:[-32,26,27,-16,-19,-40][i];
  ends.forEach(([x,y],j)=>{
    const s=x/130,drift=spring?-3:(j%2?1:-1)*(kai||haru?13:6),tipDepth=135-54*s*s;
    const a=[part*.66+x*.1,164,36+15*cos(j)];
    const b=[part*.75+x*.34+drift,142-12*s*s,99-20*s*s];
    const c=[x*.78+part*.4+drift,89+5*sin(j*2),142-41*s*s+8*cos(j*2.8)];
    const d=[x+drift*.73+(spring?-9:0),38+y*.32,149-65*s*s+6*cos(j*2.8)];
    const e=[x,y,tipDepth+(x<0?4:0)];
    tress([a,b,c,d,e],spring?(j===5?15:24):(j===4||j===5?28:26),14,[.52*s,.4,1],
       {c:j%4===0?rich:hair,twist:s*.48,detail:2});
    if(j%2===1||j===4){
      const dx=(j%2?1:-1)*10;
      const wisp=[x+dx,Math.max(y-(j%3?6:17),abs(x+dx)<28?-23:abs(x+dx)>85?-55:13),tipDepth+3];
      tress([a,[b[0]+dx,b[1]+8,b[2]],[c[0]+dx,c[1]+1,c[2]+14],[d[0]+dx,d[1]+2,d[2]+9],wisp],
        5,3,[.52*s,.4,1],{detail:0,c:j%3?hair:sun});
    }
  });

  // Spiky swept sections keep the two short hairstyles distinct.
  if(kai||haru){
    for(let j=-3;j<=3;j++){
      const s=j<0?-1:1,a=abs(j),k=j*3.18+sin(j)*1.41;
      const x=s*(48+a*35),h=202-6*a-3.4*a*a+16*sin(k),z=sin(j*8)*68;
      tress([[j*6,119,1],[j*25,162-a*a*2.2,19],[x*.71,h-2,z*.45],[x+(haru?13:-4),h-11+11*cos(j),z]],
        29,21,[.39*s,.61,.75],{twist:s*.49});
      tress([[j*11,125,40],[j*23,154-a*a*2,36],[x*.72,h-5,z*.41],[x+9*s,h-19,z+18]],
        11,9,[.39*s,.61,.75],{detail:0,c:rich});
    }
  }else if(!rei&&!spring){
    tress([[3,159,-10],[27,201,-6],[74,212,6],[99,186,23],[105,163,15]],
      5,3,[0,0,1],{detail:1,c:hair});
    tress([[7,163,-6],[16,190,0],[63,201,13],[85,197,3]],2.1,1.5,[0,0,1],{detail:0,c:rich});
  }
  if(rin){
    star(head,'b86927',-.125,.04,.136,.034);
    star(head,gold,-.125,.042,.14,.033);
    star(head,white,-.125,.042,.144,.014);
    for(const x of [0,1]){
      line(head,'c42b53',[[-.14,.018-x*.014,.111],[-.12,.011-x*.014,.124],[-.101,.005-x*.014,.131]],.004);
      ball(head,'ffdfb3',-.107,.007-x*.014,.134,.0028,.0028,.0028);
    }
  }
  function bow(b,c,x,y,z,k){
    for(const s of [-1,1]){
      ball(b,c,x+s*.043*k,y+.008*k,z,.045*k,.03*k,.017*k,0,0,s*.32);
      lock(b,c,[[x,y,z],[x+s*.027*k,y-.042*k,z],[x+s*.05*k,y-.094*k,z+.01*k]],.017*k,.006*k,[1,0,0],0);
    }
    ball(b,c,x,y,z+.006*k,.018*k,.02*k,.02*k);
  }
  if(yuna){
    bow(head,black,0,.117,-.164,1.77);
    for(const s of [-1,1]){
      lock(head,black,[[0,.117,-.18],[.051*s,.03,-.202],[.095*s,-.127,-.25],[.071*s,-.28,-.258]],.031,.009,[1,0,0],0);
    }
    star(head,gold,0,.118,-.207,.017,true);
  }
  if(spring){
    // The pins, tied section and centre knot share the animated tail joint.
    tail.position.set(0,.065,-.159);
    for(const s of [-1,1]){
      for(let k=0;k<3;k++){
        tress([[s*39,145,61],[s*114,109-15*k,74-k*8],[s*(149+8*k),90-k*18,7],
          [s*(142+9*k),79-k*18,-81],[s*93,74-k*18,-164],[s*5,62-k*4,-171]],
          21,12,[s,.4,-.29],{c:k===2?rich:hair,detail:k===0?2:1,twist:-.36*s});
      }
    }
    for(let j=-2;j<=2;j++){
      tress([[0,0,0],[j*9,-69,-55],[j*24,-216,-102],
        [j*29+18,-320,-116],[j*24+4,-473,-129],[j*22-16,-611+abs(j)*43,-86]],
        32,15,[0,0,-1],{bone:tail,detail:2,twist:.28*j,c:j===1?sun:hair});
    }
    const ribbon='137b85',velvet='155566',piping='5ed3cb';
    for(const s of [-1,1]){
      const pts=[[0,.004,-.044],[.049*s,.036,-.057],[.125*s,.077,-.064],[.19*s,.093,-.043]];
      lock(tail,velvet,[[.002*s,-.003,-.047],[.068*s,-.005,-.13],[.133*s,.018,-.074],[.18*s,.064,-.064]],.052,.019,[0,1,0],0);
      lock(tail,ribbon,pts,.057,.023,[0,1,0],0);
      line(tail,piping,[[.021*s,.029,-.069],[.062*s,.063,-.072],[.135*s,.091,-.075],[.178*s,.093,-.052]],.0017);
      const flutter=[[.009*s,0,-.046],[.053*s,-.054,-.12],[.116*s,-.137,-.131],
        [.129*s,-.25,-.146],[.183*s,-.36,-.105],[.161*s,-.437,-.097]];
      lock(tail,ribbon,flutter,.038,.009,[1,0,0],0);
    }
    ball(tail,ribbon,0,.014,-.065,.037,.037,.033);
    star(tail,gold,0,.014,-.1,.022,true);
    ball(tail,white,0,.014,-.104,.006,.006,.006);
  }else if(rei||sora) {
    // A small fan of swept-back locks connects the high ponytail to the crown.
    if(sora)for(let k=-2;k<=2;k++){
      tress([[k*45,102,-39],[k*29,127,-94],[k*15,146,-125],[k*6,177,-149]],
        30,17,[.1*k,.41,-1],{detail:1,c:k===-1?rich:hair});
    }
    ball(tail,trim,0,0,0,.052,.049,.048);
    for(let j=-3;j<=3;j++){
      const h=sora ? 488:418;
      tress([[0,0,0],[j*15,sora?42:-85,-82],[j*25,-168,-137+j*6],
        [j*27+24,-h*.79,-127+j*12],[j*21+49,-h+23*abs(j),-88+12*cos(j)]],
        30,22,[j*.16,.05,-1],{bone:tail,c:j===-2?rich:hair,twist:j*.21});
    }
  }
  return bow;
}
