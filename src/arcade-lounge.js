// The garden islands are built in metres, in their own local coordinates.
// Cloth, timber, blossom sprays, the rugs and both easels use drawn textures.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {visibleSalons} from './arcade-sightlines.js';
import {salons} from './arcade-plan.js';
import {signature,trimSalons} from './salon-design.js';

const {PI,sin,cos}=Math,turn=2*PI,half=PI/2;
const honey=0xcd8849,oak=0x95552f,ebony=0x53302a,gold=0xd89b52,brass=0xffd183;
const linen=0xffebce,ivory=0xfff6df,teal=0x37747a,clay=0xbb5b40,ink=0x243947;
const v=(...p)=>new T.Vector3(...p),clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const random=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const hex=c=>'#'+new T.Color(c).getHexString();
const blend=(a,b,k)=>new T.Color(a).lerp(new T.Color(b),k);
function paint(size,draw){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  draw(canvas.getContext('2d'),size);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}
function disc(c,x,y,r,col){
  c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,turn);c.fill();
}
function line(c,col,width,...points){
  c.strokeStyle=col;c.lineWidth=width;c.beginPath();
  for(let k=0;k<points.length;k+=2)c.lineTo(points[k],points[k+1]);
  c.stroke();
}
function weave(wood){
  return paint(256,(c,w)=>{
    const rand=random(41);
    c.fillStyle=wood?'#fff7ed':'#fffdf9';c.fillRect(0,0,w,w);
    if(wood){
      for(let j=0;j<250;j++){
        const y=rand()*w,r=1+rand()*3;
        c.beginPath();c.moveTo(0,y);
        c.bezierCurveTo(74,y+r,136,y-r*2,w,y);
        c.strokeStyle=j%6?'#78301821':'#fff8deac';
        c.lineWidth=.3+rand()*1.5;c.stroke();
      }
    }else for(let j=0;j<256;j+=2){
      line(c,'#3f1b171d',1,0,j,w,j);line(c,'#60413015',1,j,0,j,w);
    }
  });
}

// Embroidered cushion faces echo the rosettes in the salon ceiling.
function brocade(){
  return paint(256,(c,w)=>{
    c.fillStyle='#fff7ec';c.fillRect(0,0,w,w);
    for(let y=0;y<w;y+=3)line(c,'#51233228',1,0,y,w,y);
    c.translate(w/2,w/2);
    for(let i=0;i<4;i++){
      c.rotate(half);
      line(c,'#69351f',7,-96,-88,-64,-88,-58,-81,58,-81,64,-88,96,-88);
      line(c,'#ffdf95',3,-96,-88,-64,-88,-58,-81,58,-81,64,-88,96,-88);
      for(const j of [-1,1])line(c,'#9a541b',5,40*j,-58,59*j,-58,59*j,-39);
    }
    for(let i=0;i<8;i++){
      c.rotate(turn/8);c.beginPath();c.moveTo(0,-13);
      c.quadraticCurveTo(-24,-33,0,-62);c.quadraticCurveTo(24,-33,0,-13);
      c.fillStyle='#c68649';c.fill();c.lineWidth=5;c.strokeStyle='#723e2a';c.stroke();
      line(c,'#ffec9b',4,0,-16,0,-48);
    }
  });
}

// A small spray of five-petalled flowers. Different orientations, scales and
// tints in the canopy keep each twig distinct even when viewed from above.
function blossoms(silver=false){
  return paint(384,(c,w)=>{
    const rand=random(183);
    c.translate(w/2,w/2);
    for(let j=0;j<95;j++){
      const a=turn*rand(),r=(146-j*.31)*Math.sqrt(rand());
      const x=r*cos(a),y=r*sin(a),size=10+rand()*12;
      const colour=blend(silver?0xb8b4e4:0xe66c91,0xfffaef,.07+.57*j/95+.30*rand());
      c.save();c.translate(x,y);c.rotate(a);c.scale(size,size);
      for(let k=0;k<5;k++){
        c.rotate(turn/5);
        c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-.76,-.89,-.23,-1.18,0,-.92);
        c.bezierCurveTo(.29,-1.21,.74,-.92,0,0);
        c.fillStyle=hex(colour);c.fill();
        line(c,'#ff779e90',.038,0,0,.06,-.57);
      }
      disc(c,0,0,.23,'#f88781');
      for(let k=0;k<6;k++)disc(c,.2*cos(k),.2*sin(k),.056,'#ffde8e');
      c.restore();
    }
  });
}

// The two original brush studies share mulberry paper and a vermilion seal.
function study(blue){
  return paint(512,(c,w)=>{
    const rand=random(216),base=c.createLinearGradient(0,0,0,w);
    base.addColorStop(0,blue?'#5d98c6':'#eacda0');base.addColorStop(.6,'#fff1cf');base.addColorStop(1,blue?'#609eba':'#d3c4a7');
    c.fillStyle=base;c.fillRect(0,0,w,w);
    disc(c,331,147,58,blue?'#fff8df':'#c74833');
    for(let j=0;j<5;j++){
      const shade=blue?['#8ba3b6','#7196ae','#4c778e','#32617c','#244866']:['#b3a38d','#96958a','#6d7470','#365055','#223b42'];
      let n=0;
      for(let x=0;x<w;x++){
        n=n*.92+rand()*5-2.5;
        const y=242+j*34+sin(x*.013+j*1.8)*(52-j*4)-Math.abs(sin(x*.005-j))*35+n;
        const g=c.createLinearGradient(0,y,0,y+72);
        g.addColorStop(0,shade[j]);g.addColorStop(1,shade[j]+'00');
        c.fillStyle=g;c.fillRect(x,y,1,72);
        if(rand()<.083)line(c,shade[j]+'88',1,x,y-4,x,y+9);
      }
    }
    for(let j=0;j<85;j++){
      const x=rand()*w,y=380+rand()*117;
      line(c,j%4?'#fffad289':'#28525c86',1+rand()*2,x,y,x+7+rand()*40,y);
    }
    for(let j=0;j<6;j++){
      const x=123+rand()*105,y=75+rand()*84;
      line(c,'#173241',2,x-8,y-5,x,y,x+12,y-8);
    }
    c.fillStyle='#c63422';c.fillRect(436,420,28,36);
    for(let j=0;j<4;j++)line(c,'#fff3d8',1.7,441,426+j*7,458,426+j*7,458,431+j*7);
    for(let j=0;j<6600;j++)disc(c,rand()*w,rand()*w,rand()*1.2,'#84461523');
  });
}

function workshop(){
  const phong=opts=>new T.MeshPhongMaterial(opts);
  const wood=phong({map:weave(true),specular:0x392314,shininess:31});
  const cloth=phong({map:weave(false),specular:0x15120d,shininess:7});
  const silk=phong({map:brocade(),specular:0x562f17,shininess:22});
  const enamel=phong({specular:0x654a35,shininess:55});
  const basic=new T.MeshBasicMaterial();
  const leaf=phong({side:T.DoubleSide,specular:0x232616});
  const flower=new T.MeshBasicMaterial({map:blossoms(),side:T.DoubleSide,alphaTest:.39});
  const white=flower.clone();white.map=blossoms(true);
  const paper=[false,true].map(blue=>new T.MeshBasicMaterial({map:study(blue)}));
  const grain=phong({side:T.DoubleSide,vertexColors:true,specular:0x21140d,shininess:19});
  const box=new T.BoxGeometry(),round=new RoundedBoxGeometry(1,1,1,1,.22);
  const pot=new T.CylinderGeometry(1,1,1,24),rod=new T.CylinderGeometry(1,1,1,8);
  const bead=new T.SphereGeometry(1,11,7),ring=new T.TorusGeometry(1,.028,4,28);
  const sheet=new T.PlaneGeometry();
  const blade=new T.BufferGeometry();
  blade.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0,-.5,.36,.03,0,.43,.31,.5,.36,.03,-.32,.75,-.1,0,1,-.36,.32,.75,-.1
  ],3));blade.setIndex([0,2,1,0,3,2,1,2,4,2,5,4,2,6,5,2,3,6]);blade.computeVertexNormals();
  return {wood,cloth,silk,enamel,basic,leaf,flower,white,paper,grain,box,round,pot,rod,bead,ring,sheet,blade};
}

function carpet(group,accent,index){
  const stamps=[];
  const radius=3.35;
  function shadow(x,z,w,h,a=0,alpha=.55){stamps.push({x,z,w,h,a,alpha})}
  function finish(){
    const map=paint(640,(c,w)=>{
      const rand=random(index+51),tone=hex(blend(accent,0xd8af72,.40));
      c.translate(w/2,w/2);c.scale(w/(2*radius),w/(2*radius));
      disc(c,0,0,radius,'#d9af82');
      disc(c,0,0,3.30,tone);
      disc(c,0,0,3.04,hex(blend(accent,0xffebca,.63)));
      for(let j=0;j<96;j++){
        c.rotate(turn/96);
        line(c,'#fff2cb',.014,-.09,3.23,0,3.09,.09,3.23);
        line(c,'#7d412675',.014,-.09,3.12,0,3.26,.09,3.12);
        if(j%3===0)line(c,tone,.011,-.28,2.92,0,2.55,.28,2.92);
      }
      for(const r of [2.9,2.96,3.04,3.28,3.31]){
        c.strokeStyle='#fff0cb';c.lineWidth=.019;
        c.beginPath();c.arc(0,0,r,0,turn);c.stroke();
      }
      for(let j=0;j<570;j++){
        const u=-3.35+j*.012;
        line(c,j%2?'#58290015':'#fffde529',.008,-3.35,u,3.35,u);
        line(c,rand()<.5?'#68290017':'#ffffff23',.007,u,-3.35,u,3.35);
      }
      for(const {x,z,w,h,a,alpha} of stamps){
        c.save();c.translate(x,z);c.rotate(-a);c.scale(w,h);c.globalAlpha=alpha;
        const g=c.createRadialGradient(0,0,.12,0,0,1);
        g.addColorStop(0,'#301218');g.addColorStop(.54,'#4324199c');g.addColorStop(1,'#46291a00');
        disc(c,0,0,1,g);c.restore();
      }
    });
    const rug=new T.Mesh(new T.CircleGeometry(radius,112),new T.MeshBasicMaterial({map}));
    rug.rotation.x=-half;rug.position.y=.014;group.add(rug);
  }
  return {shadow,finish};
}

// Collect repeated objects by primitive and finish. Irregular parts (turned
// profiles, branches, curved cushions) share one indexed vertex-colour mesh.
function island(group,studio,site,seats,service){
  function seat(x,z,a,width=.8,stool=false){
    // Sit on the front half of a deep cushion, with shoes over its edge.
    // Swivel the café stools out of the counter so the mug stays in view.
    const edge=stool?0:.188;
    const eye=group.localToWorld(v(x+edge*sin(a),1.38,z+edge*cos(a)));
    if(site.i===6&&x)a=Math.sign(x)*1.05;
    seats.push({eye,room:site.i,yaw:a+group.rotation.y+PI,width,
      level:stool?.40:.57,height:stool?.31:.53,depth:stool?.47:.62,
      reserved:site.i===6&&x===0});
  }
  function serve(x,z,level,drink,width,depth,height){
    service.push({eye:group.localToWorld(v(x,level,z)),room:site.i,yaw:group.rotation.y,
      drink,width,depth,level,height});
  }
  const {box,round,pot,rod,bead,ring,sheet,blade,wood,enamel,basic,cloth,leaf,flower,paper}=studio;
  const {i,color}=site,rnd=random(610+i*7919),pick=arr=>arr[Math.floor(rnd()*arr.length)];
  const rug=carpet(group,color,i),forms=new Map(),dummy=new T.Object3D();
  const positions=[],tints=[],indices=[],up=v(0,1,0);
  function add(shape,finish,tint,x,y,z,w,h,d,yaw=0,pitch=0,roll=0){
    const key=shape.id+':'+finish.id;
    if(!forms.has(key))forms.set(key,{shape,finish,instances:[]});
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);
    if(yaw?.isQuaternion)dummy.quaternion.copy(yaw);
    else dummy.rotation.set(pitch,yaw,roll,'YXZ');
    dummy.updateMatrix();
    forms.get(key).instances.push([dummy.matrix.clone(),new T.Color(tint)]);
  }
  function grid(rows,cols,point){
    const start=positions.length/3;
    for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
      const [px,py,pz,c]=point(y,x),tint=new T.Color(c);
      positions.push(px,py,pz);tints.push(tint.r,tint.g,tint.b);
      if(y&&x){
        const b=start+y*(cols+1)+x;
        indices.push(b-cols-2,b-cols-1,b,b-cols-2,b,b-1);
      }
    }
  }
  function pipe(a,b,r,c,finish=wood){
    const d=b.clone().sub(a),p=a.clone().lerp(b,.5);
    add(rod,finish,c,p.x,p.y,p.z,r,d.length(),r,new T.Quaternion().setFromUnitVectors(up,d.normalize()));
  }
  function disk(x,y,z,r,h,c,finish=wood){add(r<=.062?rod:pot,finish,c,x,y,z,r,h,r)}
  function rim(x,y,z,r,c=brass){add(ring,enamel,c,x,y,z,r,r,r,0,half)}
  function oval(x,y,z,w,h,d,c,finish=enamel){add(bead,finish,c,x,y,z,w,h,d)}
  function profile(x,y,z,outline,n=24){
    grid(outline.length-1,n,(k,j)=>{
      const [r,h,c]=outline[k],a=j*turn/n;
      return [x+r*sin(a),y+h,z+r*cos(a),c];
    });
  }
  function foot(x,z,h,r=.053){
    profile(x,.015,z,[[.7*r,0,ebony],[.8*r,.024,gold],[r,.054,gold],[.65*r,.09,oak],
      [.74*r,h*.62,honey],[1.2*r,h*.78,oak],[r,h*.89,gold],[r,h,ebony]],10);
    rug.shadow(x,z,.23,.19,0,.84);
  }
  function place(x,z,a=0){
    const p=(u,y,d)=>v(x+cos(a)*u+sin(a)*d,y,z-sin(a)*u+cos(a)*d);
    const part=(u,y,d,w,h,l,c,m=wood,g=box,rx=0,rz=0,ry=0)=>{
      const q=p(u,y,d);
      add(g,m,c,q.x,q.y,q.z,w,h,l,a+ry,rx,rz);
    };
    const shade=(w,h,alpha=.67)=>rug.shadow(x,z,w,h,a,alpha);
    return {p,part,shade};
  }
  function finish(){
    rug.finish();
    if(positions.length){
      const mesh=new T.BufferGeometry();
      mesh.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      mesh.setAttribute('color',new T.Float32BufferAttribute(tints,3));
      mesh.setIndex(indices);mesh.computeVertexNormals();
      group.add(new T.Mesh(mesh,studio.grain));
    }
    for(const {shape,finish,instances} of forms.values()){
      const batch=new T.InstancedMesh(shape,finish,instances.length);
      instances.forEach(([m,c],k)=>{batch.setMatrixAt(k,m);batch.setColorAt(k,c)});
      group.add(batch);
    }
  }

  // A tapered spline with a ridged cross-section, twisted as it rises.
  function bough(points,r0,r1,steps=8){
    const curve=new T.CatmullRomCurve3(points);
    const axes=curve.computeFrenetFrames(steps,false),n=steps>15?17:7;
    const path=curve.getSpacedPoints(steps);
    grid(steps,n,(k,j)=>{
      const f=k/steps,a=j*turn/n+f*.71;
      const ridge=sin(j*turn/n*5)*.083+cos(j*turn/n*3+k*.21)*.075;
      const r=(r1+(r0-r1)*(1-f)**1.18)*(1+ridge);
      const p=path[k].clone().addScaledVector(axes.normals[k],r*cos(a)).addScaledVector(axes.binormals[k],r*sin(a));
      return [p.x,p.y,p.z,blend(0x482229,0x985c44,.4+ridge*2.5)];
    });
  }
  function tree(x,z,y,s,kind){
    const at=(u,h,d)=>v(x+u*s,y+h*s,z+d*s),flowers=kind==='pink'||kind==='silver';
    const trunk=[at(.13,0,0),at(-.15,.69,.04),at(-.19,1.4,-.09),at(.22,2.24,.02),
      at(.32,2.85,-.15),at(-.23,3.69,-.19),at(-.42,4.6,.03),at(.04,4.98,.11)];
    bough(trunk,.39*s,.018*s,26);
    for(let k=0;k<7;k++){
      const a=k*2.4;
      bough([trunk[1],at(.32*cos(a),.16,.29*sin(a)),at(.86*cos(a),0,.84*sin(a))],.17*s,.015*s,7);
    }
    const greens=kind==='maple'?[0x943023,0xe64e23,0xc76b23,0xffab32]:[0x315640,0x577d39,0x7e9a50,0xb4c554];
    const petals=kind==='silver'?[0xe8efff,0xbeccdf,0xf9faff,0xfff8eb]:[0xde6594,0xff84aa,0xffacc6,0xffe0e4];
    for(let j=0;j<14;j++){
      const a=.32+j*2.39996,r=1.92-j*.072+rnd()*.15;
      const base=trunk[Math.min(5,2+Math.floor(j/3))],h=2.99+j*.127+rnd()*.34;
      const bend=at(cos(a-.3)*r*.54,h-.64,sin(a-.3)*r*.54);
      const end=at(cos(a)*r,h,sin(a)*r);
      bough([base,base.clone().lerp(bend,.54).add(v(0,.25*s,0)),bend,end],s*(.144-j*.005),s*.027);
      for(let fork=0;fork<5;fork++){
        const q=a+(fork-2)*.235,rr=clamp(r+(rnd()-.3)*.65,.28,2.14);
        const node=at(rr*cos(q),h+(rnd()-.28)*.67,rr*sin(q));
        const split=bend.clone().lerp(end,.17+fork*.14);
        bough([split,split.clone().lerp(node,.5).add(v(.04*s,.14*s,0)),node],.035*s,.006*s,4);
        const amount=flowers?8:23;
        for(let k=0;k<amount;k++){
          const angle=turn*rnd(),size=s*(.68+rnd()*.46),radius=.24*rnd()*s;
          const centre=node.clone().add(v(radius*cos(angle),(.55*rnd()-.32)*s,radius*sin(angle)));
          if(flowers){
            const tint=blend(kind==='silver'?0xc9d8ea:0xe0789b,0xffffff,clamp(.25+.47*k/amount+.32*(centre.y-node.y)/s,0,1));
            add(sheet,kind==='silver'?studio.white:flower,tint,centre.x,centre.y,centre.z,size,size,1,
              angle,.56+rnd()*1.23,turn*rnd());
          }else{
            add(blade,leaf,pick(greens),centre.x,centre.y,centre.z,.26*s,.48*s,.34*s,angle,(rnd()-.75)*2.6,-1.2+rnd()*2.4);
          }
        }
        // Curling leaves between the clusters, tiny twigs and unopened buds.
        for(let k=0;k<6;k++){
          const p=node.clone().add(v((rnd()-.5)*.67,-.2+rnd()*.45,(rnd()-.5)*.73).multiplyScalar(s));
          add(blade,leaf,pick(flowers&&k%3?petals:greens),p.x,p.y,p.z,.13*s,.24*s,.16*s,rnd()*turn,1+rnd()*2,rnd());
        }
        if(kind==='citrus'&&fork%2===0)
          oval(node.x,node.y-.15*s,node.z,.098*s,.125*s,.095*s,pick([0xffad18,0xffdc45,0xff8424]));
      }
    }
  }
  function planter(x,z,r,h,c){
    rug.shadow(x,z,r*1.51,r*1.45);
    profile(x,0,z,[[r*.72,.02,ebony],[r*.78,.07,gold],[r*.78,.11,oak],[r*.94,h*.78,c],
      [r,h*.89,c],[r,h*.96,brass],[r*.95,h,c],[r*.89,h,c],[r*.86,h*.86,ebony]],48);
    disk(x,h*.9,z,.89*r,.04,ebony);
    for(let j=0;j<25;j++){
      const a=j*2.4,d=r*(.38+rnd()*.31),l=r*(.09+rnd()*.19);
      oval(x+sin(a)*d,h*.94,z+cos(a)*d,l,l*.52,l,pick([0x7d8c45,0x475d34,0xabb66c,0x557135]),cloth);
    }
  }
  function plant(x,z,r,scale=1){
    planter(x,z,r,r*1.6,teal);
    for(let j=0;j<23;j++){
      const a=j*2.4,s=scale*(.56+.75*rnd());
      const p=v(x+sin(a)*r*.32,r*1.5,z+cos(a)*r*.32);
      const q=p.clone().add(v(sin(a)*.3,.56,cos(a)*.3).multiplyScalar(s));
      pipe(p,q,.012,0x426642);
      add(blade,leaf,pick([0x396c4c,0x578944,0x8fad4f]),q.x,q.y,q.z,.32*s,.68*s,.58*s,a,1.6-j*.065);
    }
  }
  function pillow(x,y,z,a,c,size=.54){
    const {part}=place(x,z,a);
    part(0,y,0,size,size*.83,size*.40,c,cloth,round,-.28,.14);
    part(0,y+.005,.109,size*.83,size*.68,.078,blend(c,ivory,.13),studio.silk,round,-.28,.14);
    part(0,y+.003,.15,.043,.043,.022,brass,enamel,bead);
  }
  // Each banquette follows a circular arc. A rounded section curves around
  // the front and back, with raised contrast welts and seams on both ends.
  function settee(a,span,c,r=2.05){
    for(const t of [a-span*.23,a+span*.23])seat(r*sin(t),r*cos(t),t,r*span*.295);
    const segments=Math.ceil(21*span),from=a-span/2;
    function arc(outline){
      grid(outline.length-1,segments,(k,j)=>{
        const [d,h,tint]=outline[k],u=from+span*j/segments;
        return [(r+d)*sin(u),h,(r+d)*cos(u),tint];
      });
      for(const u of [from,from+span]){
        const d=outline.reduce((s,p)=>s+p[0],0)/outline.length;
        const y=outline.reduce((s,p)=>s+p[1],0)/outline.length;
        grid(outline.length-1,1,(k,j)=>{
          const radius=r+(j?d:outline[k][0]);
          return [radius*sin(u),j?y:outline[k][1],radius*cos(u),outline[k][2]];
        });
      }
    }
    const soft=blend(c,ivory,.28),shade=blend(c,ebony,.34);
    arc([[-.51,.23,ebony],[.49,.23,ebony],[.52,.26,honey],[.52,.293,gold],[.49,.32,oak],[-.51,.32,oak],[-.51,.23,oak]]);
    arc([[-.5,.31,shade],[.42,.31,shade],[.51,.36,c],[.535,.42,c],[.533,.445,shade],[.542,.453,linen],[.531,.464,shade],[.513,.49,c],
      [.47,.54,soft],[.35,.57,soft],[-.29,.58,soft],[-.46,.52,c],[-.5,.31,c]]);
    arc([[-.55,.27,shade],[-.29,.36,shade],[-.28,.59,shade],[-.29,.71,c],[-.32,.86,c],[-.37,1.034,soft],[-.39,1.048,shade],[-.40,1.063,linen],
      [-.46,1.075,c],[-.58,1.052,c],[-.62,.97,c],[-.59,.43,shade],[-.55,.27,shade]]);
    for(let j=0;j<=4;j++){
      const u=from+.11+(span-.22)*j/4;
      for(const d of [-.34,.34])if(j%2===0)foot(sin(u)*(r+d),cos(u)*(r+d),.23,.072);
      rug.shadow(r*sin(u),r*cos(u),.89,1.03,u,.52);
      oval((r-.31)*sin(u),.80,(r-.31)*cos(u),.035,.037,.035,brass);
      if(j===1||j===3)pillow((r-.11)*sin(u),.807,(r-.11)*cos(u),u,j===1?ivory:blend(c,clay,.33));
    }
  }
  function couch(x,z,a,w,c){
    seat(x,z,a,w*.55);
    const {p,part,shade}=place(x,z,a);
    shade(w*.72,.96);
    for(const u of [-1,1])for(const d of [-1,1]){
      const q=p(u*(w/2-.16),0,d*.31);foot(q.x,q.z,.27,.066);
    }
    part(0,.29,0,w-.04,.14,.94,oak,wood,round);
    part(0,.354,0,w,.035,.92,gold,enamel,round);
    part(0,.771,-.35,w-.1,.88,.27,c,cloth,round,-.19);
    for(const j of [-1,1]){
      part(j*w*.216,.49,.05,w*.43,.23,.84,c,cloth,round);
      part(j*w*.216,.511,.05,w*.43+.01,.018,.85,linen,cloth,round);
      part(j*(w/2-.105),.584,0,.22,.52,.99,c,cloth,round);
      const q=p(j*w*.266,.851,-.046);pillow(q.x,q.y,q.z,a,j===1?ivory:blend(c,ivory,.36));
    }
  }

  function lantern(x,z,y=0,s=1){
    disk(x,y+.06*s,z,.22*s,.09*s,ebony);
    disk(x,y+.10*s,z,.21*s,.042*s,gold);
    disk(x,y+.46*s,z,.179*s,.69*s,0xffecbd,basic);
    for(let k=0;k<8;k++){
      const a=k*turn/8;
      disk(x+.18*s*sin(a),y+.46*s,z+.18*s*cos(a),.009*s,.7*s,honey);
      rim(x,y+(.15+k*.092)*s,z,.18*s,gold);
    }
    disk(x,y+.825*s,z,.21*s,.055*s,oak);
    oval(x,y+.875*s,z,.07*s,.058*s,.07*s,brass);
    if(!y)rug.shadow(x,z,.48,.42);
  }
  function court(){
    if(i===8)planter(0,0,1.14,.395,0x87613c);
    if(i===0)tree(0,0,.57,.976,'pink');
    for(let k=0;k<3;k++){
      settee(k*turn/3,1.82,i===0?0xf0b0a7:0xb8b9dc);
      lantern(2.04*sin((k+.5)*turn/3),2.04*cos((k+.5)*turn/3),0,1.18);
    }
    for(let j=0;j<114;j++){
      const a=rnd()*turn,r=2.62+rnd()*.32;
      add(blade,leaf,pick([0xffe5e4,0xffbac7,0xe28ba0]),r*sin(a),.03,r*cos(a),.04,.056,.036,a,half);
    }
  }

  function table(x,z,r,h,c=honey){
    foot(x,z,h-.1,.17);
    disk(x,.062,z,r*.63,.095,oak);rim(x,.103,z,r*.56);
    disk(x,h-.105,z,r*.89,.078,ebony);
    disk(x,h-.057,z,r,.085,c);rim(x,h-.047,z,r);
    disk(x,h-.014,z,r*.982,.028,c);
    rug.shadow(x,z,r*1.49,r*1.42);
  }
  function stool(x,z,r,c,a=Math.atan2(x,z)){
    seat(x,z,a,r*1.23,true);
    for(let k=0;k<3;k++)foot(x+r*sin(k*turn/3)*.71,z+r*cos(k*turn/3)*.71,.34);
    disk(x,.34,z,r,.08,honey);rim(x,.366,z,r);
    oval(x,.424,z,r*1.066,.139,r*1.066,c,cloth);rim(x,.434,z,r*1.066,linen);
    rug.shadow(x,z,r*1.31,r*1.45);
  }
  function vase(x,z,y,r,h,c){
    profile(x,y,z,[[.57*r,0,oak],[.68*r,.05*h,gold],[.68*r,.08*h,c],[.92*r,.28*h,c],
      [r,.5*h,c],[.86*r,.69*h,c],[.56*r,.78*h,c],[.39*r,.83*h,c],[.42*r,.94*h,c],
      [.53*r,h,brass],[.41*r,h,linen],[.31*r,.91*h,ink]]);
    disk(x,y+.914*h,z,.35*r,.013,ebony);
    rim(x,y+.5*h,z,r,gold);rim(x,y+.453*h,z,r*.995,ivory);
  }
  function tea(x,z,y){
    serve(x,z,y+.12,'sitTea',.49,.46,.29);
    disk(x,y+.016,z,.398,.032,ebony);rim(x,y+.03,z,.392,gold);
    oval(x,y+.16,z-.065,.165,.134,.165,teal);
    disk(x,y+.266,z-.065,.108,.03,gold);oval(x,y+.297,z-.065,.042,.04,.042,teal);
    pipe(v(x-.119,y+.14,z-.07),v(x-.26,y+.242,z-.07),.04,teal,enamel);
    add(ring,enamel,gold,x+.16,y+.171,z-.07,.113,.103,.7);
    for(const k of [-1,1]){
      const a=x+k*.154;
      disk(a,y+.055,z+.175,.102,.023,linen);
      disk(a,y+.109,z+.175,.07,.099,ivory);rim(a,y+.16,z+.175,.07);
      disk(a,y+.16,z+.175,.06,.009,0x8d6528);
    }
  }
  function library(x,z,a,w,pottery=false){
    const {p,part,shade}=place(x,z,a);
    shade(w*.79,.72);
    for(const k of [-1,1]){
      part(k*(w*.5-.052),.67,0,.095,1.21,.55,oak);
      part(k*(w*.5-.052),.67,.282,.024,1.08,.014,gold,enamel);
    }
    part(0,.69,-.264,w,.98,.039,ebony);
    for(let k=0;k<3;k++){
      const y=.14+k*.546;
      part(0,y,0,w+.05,.081,.594,honey);
      part(0,y+.02,.309,w+.04,.023,.019,brass,enamel);
      if(k===2)break;
      if(pottery){
        for(let j=0;j<5;j++){
          const q=p((j-2)*w*.17,0,.02);
          vase(q.x,q.z,y+.04,.134+rnd()*.034,.24+rnd()*.198,pick([teal,linen,ink,clay]));
        }
      }else{
        for(let u=.12-w/2;u<w/2-.22;){
          const l=.061+rnd()*.073,h=.269+rnd()*.16;
          part(u+l/2,y+.04+h/2,.046,l,h,.325,pick([clay,teal,ebony,ink,linen,oak,color]),cloth);
          for(const d of [.098,h])part(u+l/2,y+d,.214,l*.93,.014,.014,brass,enamel);
          u+=l+.009;
        }
      }
    }
  }
  function stack(x,z,y){
    for(let j=0;j<3;j++){
      const {part}=place(x,z,j*.29-.19);
      part(0,y+j*.083+.04,0,.45,.066,.31,linen,cloth);
      for(const k of [0,.073])part(0,y+j*.083+k,0,.469,.015,.33,[teal,clay,ink][j]);
      part(0,y+j*.083+.041,.163,.47,.078,.027,[teal,clay,ink][j]);
    }
  }
  function shadeLamp(x,z,y,s){
    disk(x,y+.048,z,.24*s,.072,brass);
    disk(x,y+.56*s,z,.026*s,1.08*s,gold);
    profile(x,y,z,[[.376*s,.87*s,oak],[.378*s,.896*s,gold],[.24*s,1.25*s,ivory],[.239*s,1.277*s,oak]],32);
    for(let j=0;j<28;j++){
      const a=j*turn/28;
      pipe(v(x+.38*s*sin(a),y+.89*s,z+.38*s*cos(a)),v(x+.24*s*sin(a),y+1.25*s,z+.24*s*cos(a)),.008,linen);
    }
    disk(x,y+.88*s,z,.35*s,.026,0xffefbf,basic);
    oval(x,y+1.31*s,z,.048,.06,.048,gold);
  }
  function easel(x,z,a,blue){
    const {p,part,shade}=place(x,z,a);
    shade(1.08,.79);
    for(const k of [-1,1])pipe(p(k*.637,.02,.285),p(k*.156,2.36,-.167),.06,honey);
    pipe(p(0,.02,-.695),p(0,2.26,-.14),.055,oak);
    part(0,1.413,0,.096,2.667,.08,honey,wood,box,-.18);
    part(0,1.601,.103,1.50,1.559,.076,oak);
    part(0,1.601,.151,1.435,1.495,.027,linen);
    part(0,1.601,.178,1.343,1.389,1,ivory,paper[Number(blue)],sheet);
    part(0,.78,.145,1.67,.089,.326,honey);part(0,2.43,.065,.38,.093,.276,brass);
    for(let j=0;j<7;j++)part((j-3)*.157,.838,.224,.102,.043,.082,pick([clay,teal,ink,0xd49528]),enamel,round);
  }
  function brushes(x,z,y){
    disk(x,y+.148,z,.118,.285,ink);
    rim(x,y+.28,z,.119);rim(x,y+.04,z,.119);
    for(let j=0;j<15;j++){
      const a=j*2.4,d=.068+rnd()*.149,p=v(x+d*sin(a),y+.42+rnd()*.24,z+d*cos(a));
      pipe(v(x,y+.14,z),p,.014,pick([honey,oak,brass,teal,clay]));
      oval(p.x,p.y,p.z,.024,.061,.024,pick([ebony,clay,linen,ink]));
    }
  }
  function lotus(x,z,r){
    disk(x,.488,z,r,.027,0x588e57);
    for(let j=0;j<14;j++){
      const a=j*2.4,s=r*(1.3-j*.036);
      add(blade,leaf,j%2?0xffb5c9:0xffe2df,x,.505,z,s*.41,s,s*.6,a,1.53-j*.089);
    }
    oval(x,.592,z,r*.24,.069,r*.24,0xffce51);
  }
  function studioRoom(blue){
    const sign=blue?-1:1;
    easel(-sign*.86,-.08,.31*sign,blue);
    table(sign*.924,.68,.72,.842);brushes(sign*1.18,.623,.842);
    stack(sign*.716,.55,.842);
    stool(sign*1.285,1.907,.39,color);
    couch(0,-1.84,PI,2.27,color);
    plant(sign*1.55,-.775,.337,.88);
    settee(-sign*.62,1.20,color,2.24);
    lantern(-sign*2.26,-.917,0,1.23);
    if(blue){
      vase(-.357,2.06,.016,.235,.48,0x316a9a);
      shadeLamp(-2.191,.207,0,1.55);
    }else shadeLamp(2.238,.28,0,1.74);
  }
  // Each new row continues the materials and sightlines of the original
  // salons. Rotate the furniture before registering seated camera positions.
  if(i>=9)group.rotation.y=turn*((i*7)%13)/13;
  switch(i){
    case 9:case 12:case 13:case 15:{
      const kind=({9:'citrus',12:'silver',13:'maple',15:'pink'})[i];
      planter(0,0,.96,.418,blend(color,brass,.48));
      tree(0,0,.398,.9,kind);
      for(const a of [0,PI]){
        settee(a,1.78,color);
        lantern(2.12*sin(a+1.12),2.12*cos(a+1.12),0,1.31);
      }
      table(-1.86,.12,.5,.688);tea(-1.86,.12,.688);
      plant(1.76,-.1,.325,.78);break;
    }
    case 10:case 16:case 17:studioRoom(i===16);break;
    case 11:
      planter(0,0,1.16,.42,teal);
      disk(0,.412,0,1.06,.031,0x407575,enamel);
      for(let j=0;j<5;j++)lotus(.611*sin(j*turn/5),.611*cos(j*turn/5),.227);
      for(let j=0;j<3;j++){
        const a=j*turn/3;
        add(ring,enamel,brass,0,2.23,0,1.65,1.65,1.12,a,.36);
        settee(a,1.458,color);
        lantern(2.12*sin(a+.862),2.12*cos(a+.862),0,1.47);
      }
      break;
    case 0: court();break;
    case 1: studioRoom(false);break;
    case 2:
      planter(0,0,.73,.461,teal);tree(0,0,.421,.847,'citrus');
      for(const a of [.18,2.32,4.34])couch(1.86*sin(a),1.86*cos(a),a,1.75,color);
      table(-1.456,.97,.46,.647);tea(-1.456,.97,.647);
      shadeLamp(1.79,.78,0,1.89);break;
    case 14:
      library(0,.035,0,3.053);library(0,-.574,PI,3.053);
      group.rotation.y-=.73;
      stack(-.638,.02,1.274);shadeLamp(.739,.023,1.274,1.077);
      couch(0,1.553,0,2.6,color);settee(PI,1.38,teal,2.015);
      plant(-2.048,-.21,.34,.84);
      table(1.979,.31,.484,.718);stack(1.972,.286,.718);break;
    case 3:
      couch(-1.683,1.184,-.961,1.416,0xab543b);
      rug.shadow(0,0,3,3,1,.86);break;
    case 4:
      rug.shadow(0,0,3.35,3.35,1,.9);break;
    case 5:
      library(0,-1.31,0,3.18,true);
      for(let k=0;k<5;k++)vase((k-2)*.572,-1.31,1.273,.21,.556+rnd()*.5,pick([ink,clay,teal,ivory]));
      stool(-1.875,-.521,.397,teal);
      couch(-.08,2.075,0,2.469,color);
      plant(2.075,-.446,.35,.922);
      shadeLamp(-1.886,-1.584,0,1.571);break;
    case 6:
      serve(0,.69,1.03,'sitCoffee',2.16,.74,.73);
      library(0,-1.49,0,2.955,true);
      for(let j=0;j<3;j++)tea(-.845+j*.845,-1.493,1.273);
      plant(2.225,-1.139,.32,.811);
      plant(-2.25,-1.14,.32,.933);break;
    case 7:
      settee(0,1.297,color,2.199);settee(PI,1.687,0x8a82db,2.199);
      for(const s of [-1,1]){
        lantern(s*2.496,.024,0,1.932);
        table(s*1.983,1.184,.36,.678,ink);
      }
      break;
    case 8:
      court();
      for(let j=0;j<7;j++)lotus(.659*sin(j*turn/7),.659*cos(j*turn/7),.211);
      disk(0,.445,0,1.047,.047,0x3e6998,enamel);
      add(ring,enamel,brass,0,2.89,-.782,2.149,2.149,2.053);
      add(ring,basic,0xfff5b8,0,2.89,-.782,2.08,2.08,.878);break;
  }
  const animate=signature({group,studio,room:i,rug,rnd,pick,add,grid,pipe,disk,rim,oval,profile,seat,lotus,lantern,stool});
  finish();

  if(i!==0&&i!==8)return animate;
  const petals=new T.InstancedMesh(blade,leaf,36);
  const falling=Array.from({length:petals.count},(_,k)=>{
    petals.setColorAt(k,new T.Color(i===0?pick([0xffbacc,0xffe0ee,0xff97af]):0xfff2eb));
    return {a:rnd()*turn,r:1.07+1.44*rnd(),phase:rnd(),rate:.057+.04*rnd()};
  });
  group.add(petals);
  petals.frustumCulled=false;
  return t=>{
    animate(t);
    falling.forEach(({a,r,phase,rate},k)=>{
      const f=(phase+t*rate)%1,y=4.23-f*3.61;
      dummy.position.set(r*sin(a)+.19*cos(1.9*t+a),y,r*cos(a)+.17*sin(1.46*t+a));
      dummy.rotation.set(t*1.75+a,t*.81+a,sin(a+t)*.9);
      dummy.scale.setScalar(.088*Math.min(1,(1-f)*13,f*11));
      dummy.updateMatrix();petals.setMatrixAt(k,dummy.matrix);
    });
    petals.instanceMatrix.needsUpdate=true;
  };
}

export function furnishSalons(scene){
  const studio=workshop(),seats=[],service=[];
  const gardens=salons.map(site=>{
    const group=new T.Group();
    group.name=site.name+' · Garden';group.position.set(site.x,0,site.z);
    scene.add(group);
    const start=seats.length,step=island(group,studio,site,seats,service);
    const places=seats.slice(start).filter(s=>!s.reserved);
    for(const seat of places)seat.more=places.length>1;
    step?.(0);
    return {group,step,bit:1<<site.i};
  });
  function step(t,camera){
    const mask=trimSalons(visibleSalons(camera?.position),salons,camera);
    for(const {group,step,bit} of gardens){
      const distance=camera?camera.position.distanceToSquared(group.position):0;
      group.visible=!!(mask&bit)&&distance<34**2;
      if(group.visible&&distance<19**2)step?.(t);
    }
  }
  return {seats,service,step};
}
