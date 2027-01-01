// Original black-tie staff for the VVIP threshold and gallery. Their uniforms are
// sewn to the moving joints and don't occupy a collector or multiplayer slot.
import * as T from 'three';
import {collectionKit,bearLightUniforms} from './collection-kit.js';

const {PI,sin,cos,sign,abs}=Math,full=PI*2,sides=[-1,1];
const fur=0x2b2930,ink=0x09090f,cloth=0x171821,silk=0x34323d,stitch=0x474652;
const power=(x,p)=>sign(x)*abs(x)**p;
function joint(parent,x,y,z){
  const node=new T.Group();parent.add(node);node.position.set(x,y,z);return node;
}
function shell(w,h,d,p,n){
  const shape=new T.SphereGeometry(1,n,Math.max(6,Math.floor(n*.61)));
  const {position:v,normal:norm}=shape.attributes;
  const normal=new T.Vector3();
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),y=v.getY(i),z=v.getZ(i);
    const s=(abs(x)**p+abs(y)**p+abs(z)**p)**(-1/p);
    v.setXYZ(i,w*x*s,h*y*s,d*z*s);
    normal.set(power(x,p-1)/w,power(y,p-1)/h,power(z,p-1)/d).normalize();
    norm.setXYZ(i,normal.x,normal.y,normal.z);
  }
  return shape;
}
function mesh(points,indices){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setIndex(indices);g.computeVertexNormals();return g;
}
// Cross-sections of the double-breasted coat, flaring out below the waist.
function cut(pattern,n=32){
  const points=[],indices=[];
  for(const [row,[y,w,d]] of pattern.entries()){
    for(let i=0;i<n;i++){
      const a=full*i/n,k=row*n+i,l=row*n+(i+1)%n;
      points.push(w*power(sin(a),.68),y,d*power(cos(a),.68));
      if(row)indices.push(k-n,l-n,l,k-n,l,k);
    }
  }
  return mesh(points,indices);
}

// Domed, wraparound lenses. The streaks move with the reflected viewing ray.
// A different lower contour gives one pair a dropped aviator rim.
function shades(head,kit,aviator,trim){
  const rims=[],rimFaces=[],glass=[],faces=[],uv=[];
  const n=40;
  for(const s of sides){
    const v0=rims.length/3,u0=glass.length/3;
    for(const [j,[r,depth]] of [[.93,-.059],[1,-.044],[1,-.017],[.961,-.004],[.882,-.003],[.88,-.021],
      [.89,-.014],[.82,-.008],[.63,.002],[.35,.01],[.001,.014]].entries()){
      const frame=j<6;
      const indices=frame?rimFaces:faces,base=frame?v0+j*n:u0+(j-6)*n;
      for(let i=0;i<n;i++){
        const a=full*i/n,b=sin(a),p=aviator&&b<0?.94:.56;
        const u=power(cos(a),p)*r,v=power(b,p)*r;
        const x=s*.209+.196*u*(.964+.048*v),y=.052+.125*v+.023*s*u+(aviator&&v<0?.044*v:0);
        (frame?rims:glass).push(x,y,.413-.58*x*x-.5*y*y+depth);
        if(!frame)uv.push(u,v);
        const k=base+i,l=base+(i+1)%n;
        if(j!==0&&j!==6)indices.push(k-n,l-n,l,k-n,l,k);
      }
    }
    kit.box(head,s*.405,.071,.103,.039,.059,.438,ink,.011,.83,0,0,s*.112);
    for(const x of [.362,.38])kit.oval(head,s*x,.154,.409-.58*x*x,.006,.006,.004,trim,1.3,0,8);
    kit.box(head,s*.405,.082,.299,.064,.044,.052,trim,.007,1.5,0,0,s*.16);
  }
  kit.add(head,mesh(rims,rimFaces),ink,.94);
  kit.tube(head,[[-.064,.089,.397],[0,.107,.405],[.064,.089,.397]],.019,ink,.95,8);
  if(aviator)kit.tube(head,[[-.25,.175,.361],[0,.174,.387],[.25,.175,.361]],.008,trim,1.5,12);
  const lens=mesh(glass,faces);
  lens.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  head.add(new T.Mesh(lens,new T.ShaderMaterial({
    uniforms:{...bearLightUniforms},
    vertexShader:`
      varying vec3 ray; varying vec2 st;
      void main(){
        vec3 p=(modelMatrix*vec4(position,1.)).xyz;
        ray=reflect(normalize(p-cameraPosition),normalize(mat3(modelMatrix)*normal));
        st=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 ray; varying vec2 st;
      uniform vec4 bearKey;
      uniform vec2 bearSweep;
      void main(){
        vec3 R=normalize(ray);
        float x=R.x+.13*R.y-bearSweep.x;
        float sweep=1.-smoothstep(.025,.081,abs(x+.47));
        sweep+=.63*(1.-smoothstep(.004,.017,abs(x+.59)));
        float key=1.-smoothstep(.02,.15,abs(x-.61));
        vec3 c=vec3(.0025,.0026,.005)+vec3(.018,.028,.041)*smoothstep(-.05,.8,st.y);
        c+=vec3(.66,.53,.37)*sweep*smoothstep(-.38,.77,st.y);
        c+=vec3(.12,.18,.22)*key*smoothstep(-.6,.56,R.y);
        c+=vec3(.28,.17,.09)*(1.-smoothstep(.0,.026,abs(R.y-.08-bearSweep.y)))*smoothstep(.28,.85,abs(st.x));
        gl_FragColor=vec4(c*bearKey.rgb,1.);
        #include <colorspace_fragment>
      }`
  })));
}

// Small, geometric embroidery made from strokes so the label survives both
// the rear view and the mirror pass without a font or image request.
function label(kit,parent,y,z,width,color){
  const letters=[
    [[0,0,0,6,3,6,4,5,4,4,3,3,0,3]],[[0,0,0,6],[0,3,4,3],[4,0,4,6]],
    [[0,0,2,6,4,0],[1,2,3,2]],[[0,0,0,6,4,0,4,6]],[[0,6,4,6],[2,6,2,0]],
    [[0,0,2,6,4,0],[1,2,3,2]],[[4,5,3,6,1,6,0,5,0,1,1,0,3,0,4,1]],[[1,0,1,4],[1,5.5,1,6]]
  ];
  const u=width/43;
  for(const [i,letter] of letters.entries())for(const line of letter){
    for(let k=2;k<line.length;k+=2){
      const a=line[k-2],b=line[k-1],dx=line[k]-a,dy=line[k+1]-b;
      const x=sign(z)*(i*6-21+a+.5*dx);
      kit.box(parent,x*u,y+(b+.5*dy-3)*u,z,u*(Math.hypot(dx,dy)+.49),u*.94,.0024,
        color,0,.62,Math.atan2(dy,sign(z)*dx));
    }
  }
}

// The glove and handset share a wrist joint. Keep the fingers wrapped
// around the battery while the thumb rests on the push-to-talk switch.
function handset(kit,fore,s,metal){
  const grip=joint(fore,0,-.307,0);
  grip.name='Guard radio';
  const {oval,box,add}=kit,rubber=0x141722,alloy=0x5c626c;
  oval(grip,0,-.016,-.004,.109,.107,.093,ink,.53,0,14,2.56);
  for(let j=0;j<3;j++){
    const y=.012-.045*j;
    oval(grip,s*.086,y,.088,.039,.029,.069,ink,.44,0,10,2.6);
    oval(grip,s*.051,y,.14,.063,.026,.031,0x23232a,.53,s*.065,12,2.73);
  }
  oval(grip,-s*.085,.019,.066,.047,.071,.049,ink,.56,-s*.36,12,2.7);

  // Rubber bumpers, machined faceplate, recessed speaker slots and channel display.
  box(grip,0,.034,.086,.16,.314,.097,rubber,.017,-.22);
  box(grip,0,.035,.134,.139,.293,.013,alloy,.006,.83);
  box(grip,0,.035,.141,.127,.277,.009,ink,0,.32);
  box(grip,0,.176,.087,.165,.037,.103,ink,.009,-.2);
  box(grip,0,-.112,.087,.159,.031,.1,ink,.008,-.2);
  for(let i=0;i<5;i++)box(grip,0,.144-.014*i,.148,.098,.006,.005,alloy,0,.73);
  box(grip,0,.058,.148,.106,.034,.005,0x255256,0,.46);
  for(let i=0;i<4;i++){
    const h=.006+.005*i;
    box(grip,-.041+.011*i,.046+h/2,.151,.006,h,.002,0x8cf4ce,0,.53);
  }
  box(grip,.025,.057,.151,.033,.013,.002,0xa3e7bc,0,.45);
  box(grip,-s*.08,.093,.095,.015,.064,.044,0xd45022,.006,.57);
  for(const a of sides)box(grip,a*.081,.146,.092,.005,.013,.065,metal,0,1.35);

  // Knurled volume knob and short tapered whip, offset away from the face.
  const dial=(x,y,h,r,color,gloss,top=r)=>add(grip,
    new T.CylinderGeometry(top,r,h,10).translate(s*x,y,.082),color,gloss);
  dial(-.049,.207,.027,.022,alloy,.88);
  dial(-.049,.219,.009,.023,metal,1.3);
  dial(.053,.211,.04,.02,ink,.29);
  dial(.053,.227,.01,.019,metal,1.28);
  dial(.053,.293,.128,.014,rubber,-.26,.009);
  oval(grip,s*.053,.357,.082,.01,.012,.01,ink,.31,0,8);
  const lamp=new T.Mesh(shell(.021,.011,.012,3,10),new T.MeshBasicMaterial());
  lamp.name='Radio status';lamp.position.set(0,.18,.142);grip.add(lamp);
}

// Keep the two handed uniforms as templates. Cloning shares the finished
// joint buffers, lens shader and soft contact shadow. No textures per patrol.
const uniforms=new Map();
function uniform(side){
  const root=new T.Group(),kit=collectionKit(null,shell);
  const {oval,box,tube,ring,add}=kit,aviator=side<0;
  const metal=aviator?0xf6c070:0xc6c2b4;
  root.name=aviator?'VVIP · Concierge':'VVIP · Steward';
  const coat=joint(root,0,0,0),head=joint(coat,0,1.666,0);
  coat.name='Guard coat';head.name='Guard head';
  const shape=[[.35,.004,.004],[.35,.371,.26],[.373,.372,.26],[.49,.361,.25],
    [.79,.311,.225],[.95,.328,.233],[1.153,.391,.244],[1.217,.396,.227],[1.26,.35,.201],
    [1.309,.224,.166],[1.35,.15,.126],[1.35,.005,.005]];
  add(coat,cut(shape),cloth,.065);
  add(coat,cut([[.368,.374,.262],[.379,.374,.262]]),silk,.47);
  // Vent, pocket flaps, welted seams, buttons and contrasting silk lapels.
  tube(coat,[[0,.36,.262],[.036,.53,.25],[.058,.77,.228],[.05,.98,.235]],.005,ink,.31,11);
  tube(coat,[[0,.36,-.263],[0,.54,-.25],[0,.8,-.228],[0,1.19,-.25]],.006,ink,.14,12);
  add(coat,mesh([-.14,1.278,.249,.14,1.278,.249,0,.937,.254],[0,2,1]),0x514d5a,.18);
  for(const s of sides){
    const lapel=[
      [.137,.262,.205,1.278,.187],[.119,.268,.322,1.236,.201],[.083,.273,.218,1.183,.239],
      [.075,.274,.273,1.170,.222],[.024,.269,.134,1.005,.245],[0,.257,.018,.912,.246]
    ];
    const points=[],indices=[],edge=[];
    for(const [i,[a,z,b,y,w]] of lapel.entries()){
      points.push(s*a,y,z,s*b,y,w);
      if(i){const k=i*2;indices.push(k-2,k-1,k,k-1,k+1,k)}
      edge.push([s*a,y,z+.002]);
    }
    add(coat,mesh(points,indices),0x33333f,.63);
    tube(coat,edge,.003,stitch,.49,14);
    if(s===-side){
      box(coat,s*.162,1.133,.259,.039,.039,.013,metal,.003,1.5,PI/4);
      box(coat,s*.162,1.133,.266,.022,.022,.008,ink,.002,.7,PI/4);
    }
    for(const [y,z] of [[.887,.232],[.766,.226],[.64,.236]]){
      oval(coat,s*.109,y,z,.025,.025,.011,ink,.88,0,12);
      ring(coat,s*.109,y,z+.01,.019,.0026,metal,1.3);
    }
    box(coat,s*.242,.614,.209,.156,.066,.026,silk,.008,.32,s*.19,0,s*.37);
    tube(coat,[[s*.353,.412,.11],[s*.314,.65,.097],[s*.30,.81,.093],[s*.344,1.12,.136]],.004,silk,.19,10);
    const x=s*.181;
    const shin=joint(root,x,.46,0),boot=joint(root,x,.155,0),shoe=joint(boot,-x,-.155,0);
    shin.name='Trouser '+s;
    boot.name=s>0?'Guard left boot':'Guard right boot';
    oval(shin,0,-.14,0,.128,.168,.108,0x14141c,.1,0,14,3.5);
    add(shoe,cut([[.001,.005,.005],[.001,.142,.219],[.015,.155,.234],[.084,.157,.236],
      [.097,.152,.229],[.097,.005,.005]]).translate(x,0,.051),ink,.39);
    add(shoe,cut([[.075,.159,.238],[.085,.159,.238]]).translate(x,0,.051),0x3c383e,.52);
    oval(shoe,x,.154,.057,.152,.092,.229,ink,.77,0,24,2.9);
    oval(shoe,x,.222,-.014,.15,.115,.155,ink,.6,0,16,3.1);
    for(let i=0;i<3;i++){
      const y=.242+.02*i,z=.196-.024*i;
      tube(shoe,[[x-.078,y-.02,z-.015],[x,y,z],[x+.078,y-.02,z-.015]],.006,stitch,.31,6);
    }
    const upper=joint(coat,s*.357,1.177,0),fore=joint(upper,0,-.276,0);
    upper.name='Sleeve '+s;fore.name='Cuff '+s;
    oval(upper,0,-.095,0,.136,.217,.153,cloth,.062,0,18,2.43);
    oval(fore,0,-.097,0,.122,.189,.139,cloth,.074,0,18,2.5);
    oval(fore,0,-.213,0,.121,.05,.134,silk,.56,0,16,2.92);
    for(let j=0;j<3;j++)oval(fore,s*.115,-.123+j*.036,.036,.011,.012,.013,metal,1.35,0,8);
    if(s===side){handset(kit,fore,s,metal);continue}
    oval(fore,0,-.301,.003,.116,.127,.12,ink,.59,0,20,2.59);
    for(let j=-1;j<=1;j++)oval(fore,.054*j,-.338,.071,.052,.081,.054,0x1b1a21,.51,0,12);
    oval(fore,-s*.075,-.28,.08,.058,.077,.062,ink,.57,-s*.58,14);
  }
  if(aviator){
    for(const s of sides)oval(coat,s*.059,1.215,.283,.055,.049,.023,ink,.77,s*.11,16,3.6);
    oval(coat,0,1.215,.296,.032,.032,.027,silk,.52,0,12,3.4);
  }else{
    box(coat,0,1.13,.282,.052,.200,.023,ink,.009,.61);
    box(coat,0,1.216,.288,.068,.068,.03,ink,.007,.58,PI/4);
    box(coat,0,1.096,.297,.061,.009,.008,metal,.001,1.54);
  }
  box(coat,0,.538,.252,.305,.072,.013,ink,.006,.28);
  label(kit,coat,.538,.262,.28,metal);
  box(coat,0,1.119,-.24,.508,.11,.018,cloth,.01,.11);
  label(kit,coat,1.119,-.253,.47,metal);
  // Broad bear face with recessed ear bowls, two rounded whisker pads and
  // a soft wedge nose. One attendant has a brushed forelock.
  oval(head,0,0,0,.46,.391,.366,fur,.24,0,40,2.42);
  for(const s of sides){
    oval(head,s*.402,.306,-.015,.162,.16,.099,fur,.23,0,24,2.18);
    oval(head,s*.402,.306,.034,.13,.127,.075,ink,.31,0,20);
    oval(head,s*.402,.306,.066,.108,.106,.047,0x53464e,.19,0,20);
    oval(head,s*.402,.306,.081,.073,.074,.037,0x302b33,.25,0,20);
    oval(head,s*.078,-.183,.334,.131,.111,.094,0x5c5459,.24,-s*.23,22,2.16);
    tube(head,[[0,-.211,.426],[s*.039,-.233,.423],[s*.09,-.224,.42],[s*.117,-.205,.411]],.006,ink,.16,8);
  }
  oval(head,0,-.144,.412,.094,.055,.044,ink,.76,0,20,2.56);
  oval(head,0,-.169,.416,.061,.043,.034,ink,.6,0,14);
  tube(head,[[0,-.173,.44],[0,-.214,.423]],.007,ink,.4,2);
  if(!aviator){
    for(let i=0;i<4;i++)oval(head,.125-.063*i,.355+.029*sin(i),.08-.02*i,
      .126,.062,.141,0x24242c,.42,.3+.12*i,18);
    ring(head,-.506,.256,.09,.046,.008,metal,1.4);
  }
  shades(head,kit,aviator,metal);
  // The ear monitor stays in place while the guard raises the handset.
  oval(head,side*.46,-.048,.036,.054,.118,.11,ink,.59,0,16,2.84);
  for(let i=-1;i<=1;i++)box(head,side*.51,-.048+i*.022,.044,.007,.008,.067,stitch,.002,.37);
  const mouth=new T.Mesh(shell(.048,.029,.009,2,12),new T.MeshBasicMaterial({color:0x30151f}));
  mouth.name='Speaking mouth';mouth.position.set(0,-.233,.422);head.add(mouth);
  kit.finish();

  const shadow=new T.Mesh(new T.PlaneGeometry(1.56,1.11),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 st;void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;void main(){gl_FragColor=vec4(.03,.02,.035,.67*pow(max(0.,1.-dot(st,st)),3.));}`
  }));
  shadow.rotation.x=-PI/2;shadow.position.y=.014;root.add(shadow);
  return root;
}

function cap(head,variant){
  const kit=collectionKit(null,shell);
  const {oval,add,tube,box}=kit;
  const style=(variant-1)%5;
  const trim=variant%2?0xd7ab61:0xd3d6dd;
  // Five black silhouettes. Crowns and peaks sit between the rounded ears,
  // with the thin piping, embroidered crest and badge in the same batch.
  const crown=(rows,color=cloth,gloss=.12)=>add(head,cut(rows,20),color,gloss);
  const band=(y,w,d,h,color=trim,shine=1.12)=>
    crown([[y,w,d],[y+h,w,d]],color,shine);
  const brim=(depth,span)=>oval(head,0,.285,depth,span,.023,.174,ink,.51,0,20,2.9);
  let front=.336;
  if(style===0){
    // Peaked cap, polished visor, braided chinstrap.
    crown([[.281,.322,.293],[.371,.336,.311],[.42,.384,.34],[.479,.371,.331],[.52,.21,.18],[.524,.002,.002]]);
    band(.29,.33,.303,.071,ink,.45);
    band(.307,.334,.308,.013);brim(.294,.325);
    front=.343;
  }else if(style===1){
    // Off-centre beret with a rolled black edge.
    oval(head,.038,.39,-.005,.374,.142,.322,0x292936,.1,-.21,22,2.3);
    band(.283,.33,.308,.063,ink,.32);band(.291,.333,.31,.008);
    front=.294;
  }else if(style===2){
    // Short fedora, pinched crown and silk ribbon.
    oval(head,0,.304,.023,.45,.029,.413,ink,.29,0,24,2.7);
    crown([[.3,.333,.306],[.517,.299,.265],[.545,.266,.229],[.493,.19,.15],[.489,.003,.003]],0x282934);
    crown([[.328,.333,.312],[.416,.324,.296]],ink,.41);
    band(.345,.334,.315,.01);
    front=.307;
  }else if(style===3){
    // Ribbed watch cap and turned-up cuff.
    oval(head,0,.32,0,.356,.26,.317,0x252633,.08,0,20,2.32);
    for(let i=0;i<16;i++){
      const a=full*i/16,x=sin(a),z=cos(a);
      tube(head,[[x*.342,.39,z*.31],[x*.295,.48,z*.264],[x*.184,.55,z*.164],[0,.582,0]],.006,0x363742,.12,6);
    }
    band(.273,.366,.331,.125,cloth,.14);
    band(.294,.368,.333,.007);front=.332;
  }else{
    // Six-panel sports cap with a stitched curved bill.
    oval(head,0,.309,0,.341,.218,.321,0x1b1b28,.21,0,20,2.4);
    brim(.311,.296);
    for(const s of sides){
      tube(head,[[0,.527,0],[.10*s,.495,.16],[.194*s,.408,.25],[.225*s,.296,.259]],.005,stitch,.21,8);
    }
    oval(head,0,.529,0,.036,.015,.036,ink,.53,0,10);
    band(.294,.346,.326,.009);
    front=.315;
  }
  const cx=style===1?-.111:0,cy=style===3?.35:.39;
  box(head,cx,cy,front,.067,.067,.015,trim,0,1.36,PI/4);
  box(head,cx,cy,front+.01,.033,.033,.01,ink,0,.65,PI/4);
  if(variant>5){
    for(const s of sides)box(head,cx+.071*s,cy,front-.006,.023,.023,.012,trim,0,1.26,PI/4);
  }
  kit.finish();
}

export function makeDoorman(side,variant=0){
  if(!uniforms.has(side))uniforms.set(side,uniform(side));
  const root=uniforms.get(side).clone(),aviator=side<0;
  const coat=root.getObjectByName('Guard coat'),head=root.getObjectByName('Guard head');
  const grip=root.getObjectByName('Guard radio'),lamp=grip.getObjectByName('Radio status');
  const mouth=head.getObjectByName('Speaking mouth'),wrist=new T.Quaternion();
  // Only the indicator changes colour independently between cloned uniforms.
  lamp.material=lamp.material.clone();
  const limbs=sides.map(s=>({s,upper:root.getObjectByName('Sleeve '+s),shin:root.getObjectByName('Trouser '+s),
    fore:root.getObjectByName('Cuff '+s),boot:root.getObjectByName(s>0?'Guard left boot':'Guard right boot')}));
  if(variant){
    root.name='Gallery patrol · '+variant;
    cap(head,variant);
  }
  const phase=(aviator?.8:3.1)+variant*2.39;
  const smooth=T.MathUtils.smoothstep;
  function step(time,welcome=0,patrol=null,radio=null){
    const t=time+phase,w=T.MathUtils.clamp(welcome,0,1);
    const attention=T.MathUtils.clamp(patrol?.attention||0,0,1);
    const motion=smooth(patrol?.speed||0,0,.44);
    const weight=motion+(1-motion)*.56*smooth(patrol?.pivot||0,.05,.45);
    const raise=root.userData.radioLift=radio?.lift??0;
    const talk=root.userData.radioTalk=radio?.talk??0;
    const listen=root.userData.radioListen=radio?.listen??0;
    const speech=talk*(.55+.28*sin(21*t)+.17*sin(34*t));
    mouth.visible=talk>.04;
    mouth.scale.y=.12+speech;
    lamp.material.color.setRGB(.025+talk,.023+.94*listen+.036*talk,.028+.23*listen);
    const breath=sin(2.28*t),pulse=t%5.8;
    const nod=(1-raise)*(w*(.09+.14*sin(PI*w))+
      attention*(.047+.16*smooth(pulse,0,.21)*(1-smooth(pulse,.21,.56))))+
      .096*raise+.025*speech+.05*listen*sin(5*t);
    // Look, hold, then check the other side. The upper body follows a fraction
    // of the gaze. The head settles toward the radio when checking in.
    const scan=.43*Math.tanh(2.2*sin(t*(.67+.019*variant)))+.081*sin(t*1.71);
    const look=patrol?T.MathUtils.clamp(patrol.look||0,-1,1):-side*(.13+.23*w);
    const glance=look+scan*(1-w)*(1-attention)*(1-.57*weight);
    const yaw=T.MathUtils.clamp(glance,-1,1)*(1-.88*raise)+side*(.24*raise+.097*listen);
    // One complete stride per 84 cm. A planted sole moves backwards by
    // exactly the progress of the root. The return arc eases past each end.
    const stride=.84,cycle=((patrol?.distance||0)/stride+phase)%1;
    // During a pivot the feet lift and shift weight without a forward swing.
    const sway=sin(cycle*full)*weight,bob=sin(cycle*full)**2*weight;
    coat.position.set(.028*sway,.024*bob,.006*motion);
    coat.rotation.set(.033*motion,.2*yaw+.085*motion*cos(cycle*full),-.014*sway);
    coat.scale.y=1+.0035*breath;
    head.rotation.set(.021*breath+nod+.026*sin(t*.81)-.016*bob,
      yaw-coat.rotation.y*.86,.021*sin(t*1.16)-.092*listen*side);
    for(const {s,upper,fore,shin,boot} of limbs){
      const q=(cycle+(s<0?.5:0))%1;
      const f=Math.max(0,q*2-1),lift=sin(PI*f)**2*weight;
      const swing=motion*(1-4*q+4*smooth(f,0,1));
      boot.position.set(s*.181+.011*sway,.155+.089*lift,stride*.25*swing);
      boot.rotation.x=.18*sin(full*f)*lift;
      // Stretch the hidden trouser top back under the coat at heel strike.
      const drop=shin.position.y-boot.position.y-.04;
      shin.rotation.x=-Math.atan2(boot.position.z,drop);
      shin.scale.y=Math.hypot(drop,boot.position.z)/.265;
      const invite=s===-side?w:0;
      const drive=swing*(s===side?1-raise:1-w);
      upper.rotation.set(-.1-.12*invite+.32*drive,0,s*(.195+.67*invite+.014*breath),'ZXY');
      fore.rotation.set(-.53+.22*invite+.087*drive,-s*.26,s*(-.43+1.34*invite),'ZXY');
      if(s===side){
        // Bend the elbow before lifting the shoulder. Counter-rotate the wrist
        // so the aerial stays upright and clears the lenses on both sides.
        const bend=raise*(1+.32*(1-raise));
        upper.rotation.set(-.1+.21*drive-1.085*raise-.035*speech+.104*listen,0,
          s*(.26+.22*raise+.014*breath),'ZXY');
        fore.rotation.set(-.53+.074*drive-.66*bend,-s*.26,s*(-.22-.61*bend),'ZXY');
        wrist.multiplyQuaternions(upper.quaternion,fore.quaternion).invert();
        grip.rotation.set(.46+.14*drive-.72*raise,s*(.15-.4*raise),s*(-.22-.31*raise),'ZXY');
        grip.quaternion.premultiply(wrist);
      }
    }
  }
  step(0);
  return {root,step};
}
