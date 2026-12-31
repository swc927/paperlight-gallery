import * as T from 'three';

const ink=0x170e18,tau=Math.PI*2;
const tone=(color,k)=>new T.Color(color).multiplyScalar(k);
const glassRadius=.234;

// Positive and negative relief on the rim catches narrow highlights. Even
// the dark edge is a solid piece visible from the far side of the head.
function stars(head,spec,kit){
  const {add,tube,oval,print}=kit,{frame,lens}=spec;
  const bridge=[[-.17,.017,.412],[-.095,.053,.44],[0,.065,.457],[.095,.053,.44],[.17,.017,.412]];
  tube(head,bridge,.026,ink,.28,18);
  tube(head,bridge.map(([x,y,z])=>[x,y,z+.008]),.020,frame,1.06,18);
  for(const side of [-1,1]){
    const tilt=side<0?.175:.148;
    const shape=new T.Shape();
    for(let i=0;i<10;i++){
      const a=Math.PI/2+i*tau/10+tilt,r=glassRadius*(i%2?.522:1);
      shape[i?'lineTo':'moveTo'](r*Math.cos(a),r*Math.sin(a));
    }
    shape.closePath();
    const place=g=>g.rotateY(side*.49).translate(side*.263,.024,.367);
    const rim=(size,z,depth,width,color,gloss)=>{
      const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:2,
        bevelSize:width,bevelThickness:width,curveSegments:1});
      add(head,place(g.scale(size,size,1).translate(0,0,z)),color,gloss);
    };
    rim(1,-.038,.044,.004,ink,.35);
    rim(.943,.006,.012,.006,frame,1.17);
    rim(.738,.019,.004,.002,ink,.22);
    // UV space is local to each lens, including on a turned head.
    const glass=new T.ShapeGeometry(shape).scale(.685,.685,1);
    const {position:p,uv}=glass.attributes;
    // Convex optical normals bend the reflected skyline across each lens
    // while preserving the ten-point outline and its inset in the bezel.
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i);
      uv.setXY(i,.5+x/.32,.5+y/.32);
      glass.attributes.normal.setXYZ(i,1.55*x,1.55*y,1);
    }
    const color=new T.Color(lens);
    glass.setAttribute('color',new T.Float32BufferAttribute(Array.from({length:p.count},()=>color.toArray()).flat(),3));
    print(head,place(glass.translate(0,0,.026)),{},3);
    const hinge=[[.426,.026,.246],[.434,.018,.12],[.434,.019,.006],[.404,-.023,-.127]]
      .map(([x,y,z])=>[x*side,y,z]);
    tube(head,hinge,.022,ink,.4);
    tube(head,hinge.map(([x,y,z])=>[x+side*.007,y,z]),.017,frame,1.02);
    oval(head,side*.445,.02,.16,.011,.012,.012,0xffedcf,1.4,0,10);
  }
}

export function collectionFace({head,chin,ears},spec,kit){
  const {fur,muzzle,nose}=spec;
  const {oval,add}=kit;
  // Flatten the jaw and widen the lower cheeks under the rims.
  const skull=new T.SphereGeometry(1,64,44),p=skull.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=(Math.abs(x)**2.23+Math.abs(y)**2.23+Math.abs(z)**2.23)**(-1/2.23);
    const cheek=Math.exp(-((y+.49)**2)/.089);
    p.setXYZ(i,x*k*(.417+.049*cheek),y*k*.403,z*k*(.383+.014*cheek));
  }
  skull.computeVertexNormals();
  // Soft contact under the brim, side arms and muzzle, baked into the
  // head colours so it remains stable through nods and swim strokes.
  const colours=new Float32Array(3*p.count),toneFur=new T.Color(fur);
  for(let i=0;i<p.count;i++){
    const x=Math.abs(p.getX(i)),y=p.getY(i),z=p.getZ(i);
    const brow=Math.exp(-((y-.262)**2)/.0046);
    const temple=Math.exp(-((y-.016)**2)/.0025)*Math.max(0,Math.min(1,(x-.28)*9));
    const pad=Math.exp(-(x*x*14+(y+.103)**2*20))*Math.max(0,z/.397);
    const ambient=1-.37*brow-.23*temple-.43*pad;
    colours[3*i]=toneFur.r*ambient;colours[3*i+1]=toneFur.g*ambient;colours[3*i+2]=toneFur.b*ambient;
  }
  skull.setAttribute('color',new T.BufferAttribute(colours,3));
  add(head,skull,fur,4.57);
  for(const [i,ear] of ears.entries()){
    const s=i?1:-1;
    ear.position.set(s*.31,.264,-.01);
    ear.rotation.y=s*.105;
    oval(ear,0,0,0,.171,.169,.087,fur,4.52,0,32);
    oval(ear,0,0,.047,.122,.12,.05,tone(fur,.35),.15,0,28);
    oval(ear,0,0,.056,.111,.109,.044,muzzle,4.32,0,28);
  }
  // Round oval pad with a dark gasket and a tapered triangular button.
  oval(chin,0,0,-.012,.213,.182,.094,ink,.08,0,36);
  oval(chin,0,0,0,.205,.175,.094,muzzle,4.32,0,44);
  const button=(width,height,z,color)=>{
    const geo=new T.SphereGeometry(1,32,20),pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const y=pos.getY(i);
      pos.setXYZ(i,pos.getX(i)*width*(1+.20*y),y*height+.022,pos.getZ(i)*.038+z);
    }
    geo.computeVertexNormals();add(chin,geo,color,.75);
  };
  button(.073,.054,.097,ink);button(.068,.048,.105,nose);
  if(spec.traits.Head==='FANGS'){
    for(const s of [-1,1]){
      const tooth=new T.ConeGeometry(.026,.081,16).rotateX(Math.PI).rotateZ(-s*.18);
      add(chin,tooth.translate(s*.156,-.132,.034),0xfff8ec,.6);
    }
  }
  if(spec.traits.Skin==='PALE'){
    for(const [x,y,r] of [[-.153,-.13,.023],[-.193,-.115,.013],[-.134,-.171,.012]])
      oval(head,x,y-.10,.309,r,r*1.3,.009,0x8f2419,.26,0,12);
  }
  stars(head,spec,kit);
}
