// Painted scenic drops, dimensional trim and a lacquered floor. The 5:4
// portrait camera looks down -Z. Keep the brightest details beside the faces.
import * as T from 'three';

const {PI,sin,cos}=Math,tau=2*PI;
const gold=0xe4a553,ivory=0xffefbf;
function gradient(g,...stops){
  stops.forEach((c,i)=>g.addColorStop(i/(stops.length-1),c));
  return g;
}
function disc(g,x,y,r,fill){
  g.fillStyle=fill;g.beginPath();g.arc(x,y,r,0,tau);g.fill();
}
function line(g,c,w,...coords){
  g.beginPath();
  for(let i=0;i<coords.length;i+=2)g.lineTo(coords[i],coords[i+1]);
  g.strokeStyle=c;g.lineWidth=w;g.stroke();
}
function ring(g,x,y,r,c,w){
  g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.arc(x,y,r,0,tau);g.stroke();
}
function glow(g,x,y,r,c){
  disc(g,x,y,r,gradient(g.createRadialGradient(x,y,0,x,y,r),c,c.slice(0,7)+'00'));
}
function wash(g,...stops){
  g.fillStyle=gradient(g.createLinearGradient(0,0,0,1024),...stops);
  g.fillRect(-1024,0,2048,1024);
}

// A pleated champagne fan, gilt botanical tracery and flowering branches.
function sakura(g,rnd){
  wash(g,'#fa967f','#ffcebb','#e97786','#994055');
  const foil=gradient(g.createLinearGradient(0,0,0,740),'#aa633d','#ffedaf','#e7925d','#fff0ac');
  for(let i=0;i<48;i++){
    const a=i*PI/48,b=a+PI/48;
    g.beginPath();g.moveTo(0,60);g.arc(0,60,672,a,b);g.fillStyle=i%2?'#fff1d449':'#ce746433';g.fill();
    line(g,foil,2,0,60,672*cos(a),60+672*sin(a));
  }
  for(const r of [358,368,608,620,665,676])ring(g,0,60,r,foil,4);
  glow(g,-105,340,511,'#fffacacc');
  for(let j=0;j<5;j++)for(let i=-12;i<=12;i++){
    const x=88*i+44*(j%2),y=157-42*j;
    disc(g,x,y,44,'#e68476');
    for(let r=5;r<=44;r+=8)ring(g,x,y,r,'#ffde9f',2);
  }
  for(const s of [-1,1]){
    g.save();g.scale(s,1);
    // Stroke once per twig. The blossom clusters sit behind the lanterns.
    for(let i=0;i<17;i++){
      const x=155+rnd()*670,y=(s===1?710:675)-.00062*x*x+rnd()*230;
      const branch=new Path2D();
      branch.moveTo(990,120);branch.bezierCurveTo(745,450,x+180,y-63,x,y);
      g.lineWidth=6+i%3;g.strokeStyle='#964149';g.stroke(branch);
      for(let n=0;n<19;n++){
        g.save();g.translate(x+(rnd()-.26)*170,y+(rnd()-.58)*129);g.rotate(rnd()*tau);
        const size=5+rnd()*14;
        g.fillStyle=['#ffafbf','#f87896','#ffc6cf','#fff0dd'][n%4];
        for(let k=0;k<5;k++){
          g.rotate(tau/5);
          g.beginPath();g.ellipse(0,size*.61,size*.49,size*.71,0,0,tau);g.fill();
        }
        disc(g,0,0,size*.32,'#d85752');disc(g,1,0,size*.2,'#ffda83');g.restore();
      }
    }
    g.restore();
  }
}

// Marina Bay after sunset. Reflect narrow strips of the completed skyline
// around the waterline before drawing the handrail in front of it.
function bay(g,rnd){
  wash(g,'#8e4698','#403a83','#142458','#080f29');
  glow(g,-210,556,141,'#65deff88');disc(g,-210,556,45,'#fffde3');
  for(let i=0;i<310;i++)disc(g,rnd()*2048-1024,366+rnd()*668,rnd()*1.6,'#eafeffbe');
  const cool='#6bf2fc',pink='#ff79bd',pearl='#fff5da';
  glow(g,396,323,408,'#bd5abc88');
  for(let x=-1024;x<1024;){
    const w=22+rnd()*57,h=185+rnd()*(Math.abs(x)>540?297:132);
    g.fillStyle=rnd()<.5?'#252453':'#181835';g.fillRect(x,145,w,h-145);
    line(g,rnd()<.55?cool:pink,1.5,x,h,x+w-3,h);
    for(let u=x+3;u<x+w-5;u+=7)for(let j=155;j<h-6;j+=8){
      g.fillStyle=[cool,pink,pearl,'#9197ff'][Math.floor(rnd()*4)];
      if(rnd()>.45)g.fillRect(u,j,4,3.5);
    }
    x+=w;
  }
  // Three curved towers and the cantilevered sky deck.
  g.save();g.translate(18,-49);g.scale(1,1.34);
  const beams=gradient(g.createLinearGradient(0,427,0,822),'#76efffb0','#7187ff00');
  for(let k=-2;k<=2;k++)line(g,beams,4,286,412,286+300*k,838);
  for(const x of [178,296,414]){
    for(let i=0;i<58;i++){
      const y=145+4.65*i,u=x+45*(1-i/59)**2;
      line(g,'#151641',5,u,y,u+73,y);
      line(g,i%2?'#fea9ca':'#efc8b0',2,u,y,u+69,y);
      for(let j=0;j<5;j++)line(g,'#8266a5',2,u+j*14,y-2,u+j*14,y+2);
      line(g,cool,5,u+74,y,u+74,y+4.8);
    }
  }
  g.beginPath();g.moveTo(107,433);g.lineTo(513,440);g.quadraticCurveTo(521,388,166,406);g.closePath();
  g.fillStyle='#181c44';g.fill();g.strokeStyle='#ffd89a';g.lineWidth=4;g.stroke();
  line(g,cool,6,109,433,513,440);
  g.restore();
  // The museum petals catching the light across the bay.
  for(let i=0;i<7;i++){
    const j=(i-3)*.4;
    g.save();g.translate(606,158);g.rotate(j);
    g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(-54,15,-30,101);
    g.quadraticCurveTo(26,114,29,87);g.quadraticCurveTo(47,18,0,0);
    g.fillStyle=gradient(g.createLinearGradient(-38,0,38,0),'#5041be','#f29ddd','#97e6fc');
    g.fill();g.restore();
  }
  const x=-393,y=394;
  for(const r of [113,124])ring(g,x,y,r,cool,2);
  for(let i=0;i<28;i++){
    const a=i*tau/28,u=x+124*cos(a),v=y+124*sin(a);
    line(g,'#baa2ea96',1.5,x,y,u,v);glow(g,u,v,13,'#f064fdcc');disc(g,u,v,4,pink);
  }
  line(g,pearl,5,x-60,149,x,y,x+60,149);disc(g,x,y,9,pink);
  line(g,pearl,5,-1024,149,1024,149);
  for(let i=0;i<146;i+=2){
    const shift=Math.round((rnd()-.5)*(5+i*.17));
    g.drawImage(g.canvas,0,1024-149-2*i,2048,2,-1024+shift,146-i,2048,2);
  }
  g.fillStyle='#18225288';g.fillRect(-1024,0,2048,146);
}

function theatre(g,rnd){
  wash(g,'#741328','#b32338','#66132b','#340d1f');
  // Soft vertical velvet folds with a curved swag at the proscenium.
  for(const side of [-1,1]){
    g.save();g.scale(side,1);
    for(let i=0;i<17;i++){
      const x=i*66;
      g.fillStyle=gradient(g.createLinearGradient(x,0,x+67,0),'#280b15aa','#fd607650','#76142b55','#280b15aa');
      g.fillRect(x,0,67,1024);
    }
    glow(g,210,310,440,'#ff8e6277');
    for(let i=0;i<106;i++){
      const x=rnd()*850,y=rnd()*620;
      glow(g,x,y,15,'#ffe5a577');disc(g,x,y,rnd()*2.3,'#ffc27f');
    }
    for(let j=0;j<7;j++){
      g.beginPath();g.moveTo(-2,725+j*33);g.quadraticCurveTo(334,401+j*47,875,784+j*37);
      g.lineTo(1030,1090);g.lineTo(-2,1090);
      g.fillStyle=gradient(g.createLinearGradient(0,550+j*44,0,750+j*31),'#740f20','#c72f3e','#460716');
      g.fill();
      if(!j){g.lineWidth=12;g.strokeStyle='#da9143';g.stroke();g.lineWidth=3;g.strokeStyle='#fff0ae';g.stroke()}
    }
    g.restore();
  }
}

function print(w,h,paint){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const g=canvas.getContext('2d');
  g.translate(w/2,h);g.scale(1,-1);paint(g);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  return tex;
}

function floor(g,theme,rnd){
  const colors=[['#b95f52','#ffe2c2','#bb5349'],['#18223d','#254571','#111126'],['#5d1721','#c23a40','#490a22']];
  const glowColor=['#fff4c899','#4cefff88','#ffb77177'][theme],trim=theme===1?'#64eaff':'#ffdf97';
  g.translate(0,384);
  g.fillStyle=gradient(g.createRadialGradient(0,0,0,0,0,500),...colors[theme]);
  g.fillRect(-512,-384,1024,768);
  for(let i=0;i<138;i++){
    const a=i*tau/138;
    line(g,'#52142b24',1,117*cos(a),117*sin(a),590*cos(a),590*sin(a));
  }
  for(const r of [105,112,240,247,298,308,376])ring(g,0,0,r,trim,2);
  for(let i=0;i<63;i++){
    const a=i*tau/63;
    line(g,trim,2,247*cos(a),247*sin(a),292*cos(a+.05),292*sin(a+.05),247*cos(a+.1),247*sin(a+.1));
  }
  for(let i=-5;i<=5;i++){
    g.save();g.translate(i*96,74);g.scale(1,6);
    glow(g,0,0,48,glowColor);g.restore();
  }
  for(let i=0;i<1400;i++)disc(g,rnd()*1024-512,rnd()*768-384,1.1,'#fff5c151');
  if(theme===0)for(let i=0;i<160;i++){
    const x=(rnd()-.5)*710,y=(rnd()-.5)*440;
    if(Math.hypot(x,y)<96)continue;
    g.fillStyle=i%2?'#ffeddf':'#f68497';
    g.beginPath();g.ellipse(x,y,3.2,5.6,tau*rnd(),0,tau);g.fill();
  }
}

// Static ornaments share a handful of instanced draws. Only the little
// drifting petals and glints update their matrices as the shutter counts.
export function buildBoothSet(scene,theme){
  const group=new T.Group(),resources=new Set(),batches=new Map();
  const keep=o=>{resources.add(o);return o};
  let state=57;
  const rnd=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  const wall=keep(print(2048,1024,g=>[sakura,bay,theatre][theme](g,rnd)));
  const deck=keep(print(1024,768,g=>floor(g,theme,rnd)));
  deck.anisotropy=4;
  const key=new T.DirectionalLight(0xffefd9,1.72);key.position.set(-3,5,3);
  const rim=new T.DirectionalLight(theme===1?0x77daff:0xffca9c,1.1);rim.position.set(4,3,-4);
  group.add(key,rim,new T.HemisphereLight(0xfff9ff,0xe7bed6,1.5));
  const plane=keep(new T.PlaneGeometry(1,1)),orb=keep(new T.SphereGeometry(1,16,10));
  const pipe=keep(new T.CylinderGeometry(1,1,1,12));
  const metal=keep(new T.MeshPhongMaterial({specular:0xffdbbc,shininess:31}));
  const lamp=keep(new T.MeshBasicMaterial());
  function surface(map,w,h,y,z,pitch=0){
    const o=new T.Mesh(plane,keep(new T.MeshBasicMaterial({map})));
    o.position.set(0,y,z);o.scale.set(w,h,1);o.rotation.x=pitch;group.add(o);
  }
  surface(wall,9.6,4.8,2.4,-2.5);
  surface(deck,10,7.5,0,0,-PI/2);
  const obj=new T.Object3D(),up=new T.Vector3(0,1,0);
  function add(geo,m,c,x,y,z,w,h,d,dir){
    const id=geo.id+'-'+m.id;
    if(!batches.has(id))batches.set(id,{geo,m,items:[]});
    obj.position.set(x,y,z);obj.scale.set(w,h,d);
    if(dir)obj.quaternion.setFromUnitVectors(up,dir);
    else obj.quaternion.identity();
    obj.updateMatrix();
    batches.get(id).items.push([obj.matrix.clone(),new T.Color(c)]);
  }
  function rod(a,b,r,c=gold,m=metal){
    const dir=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const h=dir.length();
    add(pipe,m,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,h,r,dir.normalize());
  }
  function bulb(x,y,z,r,c=ivory){add(orb,lamp,c,x,y,z,r,r,r)}
  const sides=[-1,1];
  if(theme===0){
    for(const s of sides){
      for(let i=0;i<3;i++){
        const x=(1.56+i*.54)*s,y=1.89+((i+(s<0?1:0))%3)*.41,z=-1.16-i*.3;
        rod([x,y,z],[x,4.5,z],.008);
        add(orb,lamp,0xffedc4,x,y,z,.134,.199,.134);
        for(let j=-1;j<=1;j+=2){
          add(pipe,metal,0xa13d36,x,y+.186*j,z,.075,.041,.075);
          add(pipe,metal,gold,x,y+.211*j,z,.064,.012,.064);
        }
        for(let j=-3;j<=3;j++){
          const r=.136*Math.sqrt(1-(j*.047/.21)**2);
          add(pipe,metal,0xf5b76a,x,y+j*.047,z,r,.007,r);
        }
        rod([x,y-.23,z],[x,y-.39,z],.013,0xca3947);
        add(orb,metal,gold,x,y-.253,z,.034,.034,.034);
      }
    }
    for(const r of [1.6,1.68,2.28]){
      const arc=keep(new T.TorusGeometry(r,.016,8,72,PI));
      add(arc,metal,gold,0,.4,-1.96,1,1.45,1);
    }
  }else if(theme===1){
    for(const [y,w,c] of [[.54,.032,0x46577c],[.48,.009,0x6aebff],[.08,.015,0xff72bf]])
      rod([-4,y,-1.55],[4,y,-1.55],w,c,w===.032?metal:lamp);
    for(const s of sides)for(let i=0;i<3;i++){
      const x=s*(1.61+i*.91),z=-1.55;
      rod([x,0,z],[x,.61,z],.028,0x46577c);bulb(x,.65,z,.055);
      add(pipe,metal,0x485977,x,.59,z,.071,.047,.071);
    }
  }else{
    for(const r of [1.92,2.04]){
      const vertex=i=>[r*sin(PI*i/5)*(i%2?.59:1),1.41+.727*r*cos(PI*i/5)*(i%2?.64:1),-1.92];
      for(let i=0;i<10;i++){
        const a=vertex(i),b=vertex(i+1);
        rod(a,b,.033);
        add(orb,metal,gold,...a,.034,.034,.034);
        if(r>2)continue;
        for(let j=0;j<10;j++)bulb(a[0]+(b[0]-a[0])*j/10,a[1]+(b[1]-a[1])*j/10,-1.88,.027);
      }
    }
    // Front curtains gather at the waist, outside the line of the sitters.
    const drape=keep(new T.PlaneGeometry(1,1,96,28)),p=drape.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)+.5,y=(p.getY(i)+.5)*4.4,w=(y-1.17)**2;
      p.setXYZ(i,1.97+u*2-.099*w*(1-u),y,.086*cos(70*u+.3*y)+.033*sin(27*u));
    }
    drape.computeVertexNormals();
    const velvet=keep(new T.MeshPhongMaterial({color:0x9f0922,specular:0x763938,shininess:6}));
    for(const s of sides){
      const o=new T.Mesh(drape,velvet);o.position.z=-1.07;o.scale.x=s;group.add(o);
      for(let j=0;j<4;j++)rod([1.95*s,1.22+j*.024,-.962],[3.67*s,1.03+j*.024,-.962],.016);
      rod([1.95*s,1.25,-.962],[1.91*s,.83,-.91],.015);
      add(orb,metal,gold,1.91*s,.83,-.91,.066,.074,.066);
      rod([1.91*s,.79,-.91],[1.91*s,.53,-.91],.047);
    }
  }
  if(theme!==1){
    for(const [height,radius] of [[.032,.034],[.089,.016]])
      rod([-4.7,height,-2.44],[4.7,height,-2.44],radius);
    for(let i=-15;i<=15;i++)bulb(.29*i,.093,-2.41,.018);
  }
  for(const {geo,m,items} of batches.values()){
    const mesh=keep(new T.InstancedMesh(geo,m,items.length));
    items.forEach(([matrix,c],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,c)});
    group.add(mesh);
  }
  const petal=theme===0,shape=new T.Shape();
  if(petal){
    shape.moveTo(0,-1);shape.bezierCurveTo(-1.4,.4,-.9,1.42,0,.8);
    shape.bezierCurveTo(.9,1.42,1.4,.4,0,-1);
  }else{
    for(let i=0;i<8;i++){
      const r=i%2?.19:1;shape.lineTo(r*sin(i*PI/4),r*cos(i*PI/4));
    }
  }
  const sparkle=keep(new T.MeshBasicMaterial({side:T.DoubleSide}));
  const motes=keep(new T.InstancedMesh(keep(new T.ShapeGeometry(shape)),sparkle,64));
  motes.instanceMatrix.setUsage(T.DynamicDrawUsage);
  motes.frustumCulled=false;
  const seeds=Array.from({length:motes.count},(_,i)=>{
    motes.setColorAt(i,new T.Color(petal?[0xffb2c5,0xffe4e0,0xfff3dc][i%3]:ivory));
    return {x:(rnd()-.5)*7,y:rnd()*4,z:-.6-1.25*rnd(),f:.33+.65*rnd()};
  });
  function step(t){
    seeds.forEach(({x,y,z,f},i)=>{
      const r=petal?.018+.023*f:.008+.04*(.5+.5*cos(i+3*t*f))**4;
      obj.position.set(x+(petal?.17*sin(i+t*f):0),petal?4-(y+t*f*.49)%4:y,z);
      obj.rotation.set(petal?t*f:0,petal?i+t*f:0,petal?2*t*f+i:.12);
      obj.scale.set(r*.73,r,1);obj.updateMatrix();motes.setMatrixAt(i,obj.matrix);
    });
    motes.instanceMatrix.needsUpdate=true;
  }
  group.add(motes);scene.add(group);step(0);
  return {step,dispose(){
    group.removeFromParent();
    for(const item of resources)item.dispose();
    resources.clear();
  }};
}
