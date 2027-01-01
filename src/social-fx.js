// Local choreography for validated social actions. All attachment points
// come from the live rigs, never a coordinate or a material sent by a peer.
import * as T from 'three';
import {artGesture,starProgress,starDirection} from './art-gesture.js';
import {tools} from './social-actions.js';
import {socialRig} from './collection-rig.js';
import {propInstances} from './social-props.js';

const {sin,cos,PI}=Math,{smoothstep}=T.MathUtils,tau=2*PI;
const V=T.Vector3,Q=T.Quaternion;
const down=new V(0,-.39,.018).normalize(),up=new V(0,1,0);
const gold=0xffd24a,cream=0xfff9bf,white=0xffffff;
const inks=[0xff4059,0x17e3d0,0xa053ff,0xffcf1e];
const pulse=(u,start,peak,fall,end)=>smoothstep(u,start,peak)*(1-smoothstep(u,fall,end));
const world=(part,x=0,y=0,z=0)=>part.localToWorld(new V(x,y,z));
const angle=part=>part.getWorldQuaternion(new Q());
const yaw=root=>Math.atan2(root.matrixWorld.elements[8],root.matrixWorld.elements[10]);
const treasure=['star','heart','gem','coin'];
// In the raised paw the deck's long axis is X, axle Y, underside +Z.
// On the ground those axes become +Z, -X, -Y in the player's frame.
const deckPose=new Q().setFromEuler(new T.Euler(0,-.64,-.202,'ZXY'));
const deckCenter=new V(-.565,0,0).applyQuaternion(deckPose).add(new V(.11,.194,-.025));
const mounted=new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(
  new V(0,0,1),new V(-1,0,0),new V(0,-1,0))).multiply(deckPose.clone().invert());
const cross=new V(1,0,0);
const axle=new V(0,1,0).applyQuaternion(deckPose);

// Temporarily layer the animation over walking or sitting. Restore even
// when a distant visitor skipped its joint tick, or a room or bear changed.
function overrides(){
  const saved=new Map(),faces=new Map(),free=[];
  function hold(node){
    if(!saved.has(node)){
      const copy=free.pop()??{p:new V(),q:new Q(),s:new V()};
      copy.p.copy(node.position);copy.q.copy(node.quaternion);
      copy.s.copy(node.scale);copy.visible=node.visible;
      saved.set(node,copy);
    }
    return node;
  }
  function mouth(uniform,jaw){
    if(!faces.has(uniform))faces.set(uniform,uniform.value);
    uniform.value=Math.max(uniform.value,jaw);
  }
  function restore(){
    for(const [node,v] of saved){
      node.position.copy(v.p);node.quaternion.copy(v.q);
      node.scale.copy(v.s);node.visible=v.visible;
      free.push(v);
    }
    for(const [uniform,value] of faces)uniform.value=value;
    faces.clear();saved.clear();
  }
  return {hold,mouth,restore};
}

export function createSocialFX(scene){
  const instances=propInstances(scene),{add}=instances;
  const {hold,mouth,restore}=overrides();
  function reach(rig,x,y,z,amount){
    const arm=hold(rig.arms[0]);
    arm.quaternion.slerp(new Q().setFromUnitVectors(down,new V(x,y,z).normalize()),amount);
    for(const m of rig.body.children){
      if(m.visible&&(m.name==='Coffee cup'||m.name==='Tea bowl'||m.name==='Gallery camera'))hold(m).visible=false;
    }
  }
  function sparks(center,age,weight,r=.36){
    for(let i=0;i<9;i++){
      const a=i*2.4+age*.76,v=(age*.87+i*.39)%1;
      const p=new V(r*cos(a),r*(2*v-1),r*sin(a)).add(center);
      add('glint',p,i%2?cream:gold,.093*weight*sin(PI*v)**2,.67,1,1,0,a,age*.8);
    }
  }
  function affection(r,age,w){
    for(let i=0;i<3;i++){
      const f=(age*.78+.31*i)%1;
      const p=world(r.head,(i-1)*.38+.05*sin(f*5),.52+.57*f,.19);
      add('heart',p,white,.125*w*sin(PI*f),1,1,1,0,yaw(r.root)+.54*cos(age*3+i),.23*(1-i));
    }
  }
  // Advance from distance actually rolled, excluding teleports and stale
  // snapshots. One gentle ollie per lap of the deck aisle, never at rest.
  const runs=new WeakMap();
  function skate(r,age,duration){
    if(!r.held||r.type!=='SKATEBOARD')return;
    const {root,body,head,legs,shoes,grip,held}=r;
    const k=smoothstep(Math.min(age,duration-age),0,.48);
    let run=runs.get(root);
    const at=root.position;
    if(!run||age<run.age||age-run.age>.24){
      run={p:at.clone(),age,distance:0,since:-1,next:4.6};
      runs.set(root,run);
    }
    const step=at.distanceTo(run.p),dt=age-run.age;
    if(step<1&&dt>0)run.distance+=step;
    run.p.copy(at);run.age=age;
    if(run.distance>run.next&&age<duration-1.04){
      run.since=age;run.next=run.distance+6.9;
    }
    const arc=Math.min(1,(age-run.since)/.54),hop=.255*sin(PI*arc);
    const tip=new Q().setFromAxisAngle(cross,-.136*sin(tau*arc));
    const lift=.184*k+.23*sin(k*PI)+hop,lean=.11*sin(age*3.3),push=.5-.5*cos(age*4.1);
    hold(body).rotation.set(.11*k+hop*.47,-.98*k,lean*k);
    body.position.y+=lift-(.055+.045*push)*k;
    hold(head).rotation.y+=.84*k;head.rotation.x-=.09*k;
    reach(r,-.85,-.4-.25*push,.17,k);
    hold(r.arms[1]).rotation.z-=.82*k;
    for(let i=0;i<2;i++){
      const s=i?1:-1,shoe=hold(shoes[i]),leg=hold(legs[i]);
      shoe.position.lerp(new V(s*.031,.114,s*.253).applyQuaternion(tip),k);
      shoe.position.y+=lift;shoe.rotation.set(0,(-1.39+s*.13)*k,0);
      shoe.quaternion.premultiply(tip);
      const hip=new V(s*.13,-.209,0).applyQuaternion(body.quaternion).add(body.position);
      leg.position.copy(hip).lerp(shoe.position,.5);
      const diff=hip.sub(shoe.position);
      leg.scale.y=diff.length()/.354;leg.quaternion.setFromUnitVectors(up,diff.normalize());
    }
    // Move the original deck, including its printed underside and wheels.
    const q=angle(grip).invert().multiply(angle(root)).multiply(tip).multiply(mounted);
    const center=grip.worldToLocal(world(root,0,.182+hop+.12*(1-k),0));
    const point=center.sub(deckCenter.clone().sub(held.position).applyQuaternion(q));
    hold(held).position.lerp(point,k);held.quaternion.slerp(q,k);
    for(const wheel of held.children[0].children){
      if(wheel.isGroup)hold(wheel).quaternion.setFromAxisAngle(axle,run.distance/.065);
    }
    for(let i=0;i<6;i++){
      const f=(run.distance*.93+i/6)%1;
      const p=world(root,(i%2?1:-1)*(.164+.07*f),.036+.046*sin(PI*f),-.49-.68*f);
      add('glint',p,i%2?0x85ffdc:gold,.05*k*(1-f)*smoothstep(step,.002,.024),1,1.46,1,.7,age*2,i*.7);
    }
  }
  function paint(r,b,age,u,ink){
    const flick=sin(18*age)*pulse(u,0,.08,.28,.37);
    hold(r.arms[1]).rotation.x+=.44*flick;
    hold(r.grip).rotation.x+=.6*flick;
    if(!b)return;
    const start=world(r.grip,-.024,.46,.082);
    // Each dab adheres to the moving vinyl cheek, just below the rim.
    const stain=pulse(u,.08,.18,.83,1);
    const head=hold(b.head);
    head.rotation.z+=.096*sin(8*age)*stain;
    const q=angle(head);
    for(let i=0;i<19;i++){
      const side=i%2?1:-1,theta=i*2.4,spread=i<2?0:.063+.055*(.5+.5*sin(i*4));
      const x=side*(.294+spread*cos(theta)),y=-.167+spread*.72*sin(theta);
      const rad=Math.max(.006,1-(Math.abs(x)/.464)**2.23-(Math.abs(y)/.403)**2.23);
      const end=new V(x,y,.403*rad**(1/2.23)+.013).applyMatrix4(head.matrixWorld);
      const launch=.029+i*.011,flight=(u-launch)/.093,color=inks[ink];
      if(flight<0)continue;
      if(flight<1){
        const p=start.clone().lerp(end,flight);
        p.y+=(.36+.17*cos(i))*4*flight*(1-flight);
        add('drop',p,color,i<2?.065:.031,.96,1.33,1.1);
      }else{
        const hit=1+.65*Math.max(0,2-flight),size=(i<2?.092:.018+.013*sin(i)**2)*stain*hit;
        const twist=new Q().setFromEuler(new T.Euler(.48,side*.76,.34*sin(i)));
        add('drop',end,color,size,.95,i===4||i===5?2.4:1.04,.42,q.clone().multiply(twist));
      }
    }
    for(const side of [-1,1]){
      const drip=smoothstep(u,.19,.64)*stain;
      const point=new V(side*.281,-.192-drip*.044,.263-drip*.027).applyMatrix4(head.matrixWorld);
      add('drop',point,inks[ink],drip,.023,.084,.024,
        q.clone().multiply(new Q().setFromEuler(new T.Euler(.68,side*.66,.05))));
    }
  }
  function cards(r,b,age,u,w){
    const from=world(r.grip,.04,.14,.05);
    const center=b?world(b.head,0,.03,0):world(r.root,0,1.4,.93);
    const spin=age*3.18;
    hold(r.grip).rotation.y+=.67*sin(9*age)*w;
    for(let i=0;i<8;i++){
      const a=spin+i*PI/4,k=pulse(u,.02+i*.032,.23+i*.032,.69+i*.015,.94+i*.008);
      const p=new V(.783*sin(a),.22*cos(a*2)+.19*sin(age*4),.783*cos(a)).add(center);
      p.lerp(from,1-k);
      add('card',p,white,.18*k,1,1,1,.26*sin(a),a+sin(spin*1.6)*1.39,-.27+.16*cos(a));
    }
    const win=pulse(u,.4,.62,.79,.97);
    center.lerp(from,.48);
    center.y+=.62+.06*sin(age*8);
    add('star',center,white,.32*win,1,1,1,0,spin*.93,age);
    sparks(center,age,win,.48);
  }
  function food(r,b,kind,age,u){
    b??=r;
    const ice=kind==='ice',bite=pulse(u,.36,.43,.62,.73);
    reach(b,-.25,.10,.47,pulse(u,.15,.38,.61,.85));
    hold(b.head).rotation.x+=.11*bite*sin(age*12);
    mouth(b.u.jaw,bite*(.46+.38*cos(age*13)));
    const end=world(b.chin,0,-.043,.147);
    const k=smoothstep(u,.12,.48),eat=1-smoothstep(u,.43,.63);
    if(ice){
      const p=world(r.grip,-.093,.565,.047).lerp(end,k);
      p.y+=.22*sin(k*PI);
      add('drop',p,0xb1e14b,.139*eat*smoothstep(u,.02,.17));
    }else if(r.type==='HAMBURGER'&&r.held){
      const item=hold(r.held),p=world(item).lerp(end,k);
      p.y+=.43*sin(k*PI)-.13*k*eat;
      item.position.lerp(r.grip.worldToLocal(p),1-smoothstep(u,.63,.72));
      item.scale.setScalar(eat+smoothstep(u,.73,.96));
    }
    affection(b,age,pulse(u,.49,.61,.81,.99));
  }
  function pass(r,b,age,u){
    if(!r.held||r.type!=='BASKETBALL')return;
    const k=sin(PI*u)**2;
    if(b)reach(b,-.27,.01,.78,k);
    const end=b?world(b.paws[0]).add(new V(0,.18,.235).applyQuaternion(angle(b.root))):
      world(r.root,-.48,1.56,.63);
    const p=world(r.held).lerp(end,k);
    // Two parabolic bounces. Contact is at one ball radius above the floor.
    const f=(u*2)%1,height=(1-k)*r.root.position.y+k*(b??r).root.position.y;
    p.y+=(height+.24-p.y)*(1-4*(f-.5)**2);
    const shadow=new V(p.x,height+.02,p.z);
    hold(r.held).position.copy(r.grip.worldToLocal(p));
    r.held.rotation.x+=age*12;
    add('ring',shadow,gold,.26+.25*(f-.5),1,1,1);
  }
  function tea(r,b,age,u,w){
    if(!b)return;
    const sip=pulse(u,.59,.77,.86,.985);
    const pour=pulse(u,.09,.22,.53,.66);
    reach(b,.058+.15*sip,-.24+.35*sip,.48,w);
    hold(b.head).rotation.x+=.16*sip;
    mouth(b.u.jaw,.42*sip);
    const tip=world(b.paws[0],0,0,0).add(new V(.068,.141,.039).applyQuaternion(angle(b.root)));
    const cupQ=angle(b.root).multiply(new Q().setFromAxisAngle(new V(1,0,0),-.58*sip));
    add('cup',tip,white,.128*w,1,1,1,cupQ);
    const fill=pulse(u,.18,.54,.73,.91);
    tip.add(new V(0,.125*w*(.06+.5*fill),0).applyQuaternion(cupQ));
    add('drop',tip,0xcd570a,.124*w*smoothstep(fill,0,.15),.74+.24*fill,.066,.74+.24*fill,cupQ);
    // The pot pivots in the paw. Its actual spout is the first point of
    // the curved stream and the moving teacup is always the last.
    hold(r.grip).rotation.set(.034,1.18*w,.81*pour,'YXZ');
    const start=world(r.grip,-.205,.484,.025);
    const water=pulse(u,.18,.24,.52,.59);
    if(water){
      let last=start;
      for(let i=1;i<=12;i++){
        const f=i/12,p=start.clone().lerp(tip,f);
        p.y+=(start.y-tip.y)*.6*f*(1-f);
        const d=p.clone().sub(last),len=d.length();
        add('stream',last.clone().lerp(p,.5),0xffaf42,1,.019*water,len+.006,.019*water,
          new Q().setFromUnitVectors(up,d.normalize()));
        last=p;
      }
    }
    for(let i=0;i<6;i++){
      const f=(age*.91+i/6)%1,p=tip.clone();
      p.y+=.22*f;p.x+=.052*sin(i+age*7);
      add('drop',p,cream,.012*w*fill*sin(PI*f),1,1.7,1);
    }
  }
  function find(r,variant,age,u,w){
    const search=pulse(u,0,.12,.3,.51),show=pulse(u,.19,.42,.83,.99);
    const bag=hold(r.bag),at=bag.pivot,side=at.z<-.1?-1:1;
    bag.rotation.z+=search*.18*sin(age*17);
    hold(r.head).rotation.x+=.27*search;
    r.head.rotation.y-=.33*search;
    reach(r,-.3,-.19+.36*show,side*.31*(1-show)+.37*show,w);
    const from=world(bag,at.x,at.y-.062,at.z+side*.134);
    const prize=world(r.paws[0],0,0,0);
    prize.y+=.38+.04*cos(6*age);
    from.lerp(prize,show);
    from.y+=.57*sin(PI*show);
    add(treasure[variant],from,white,.222*show,1,1,1,0,yaw(r.root)+age*3.6,.23*sin(age*4));
    sparks(from,age,show,.29);
  }
  function notes(r,b,from,age,w){
    const end=b&&world(b.head,0,.48,0);
    for(let i=0;i<8;i++){
      const f=(age*.61+i/8)%1,theta=i*2.39+age;
      const p=from.clone();
      if(end)p.lerp(end,f);
      p.x+=.57*sin(theta)*f;
      p.z+=.59*cos(theta)*f;
      p.y+=b?.33*sin(PI*f):f*1.04;
      add('note',p,[0x7cffe7,0xff99d6,gold][i%3],.146*w*sin(PI*f),
        1,1,1,0,yaw(r.root)+.45*cos(theta),.32*sin(theta));
    }
    if(b)hold(b.head).rotation.z+=.14*sin(age*8)*w;
    hold(r.head).rotation.z+=.17*sin(age*8)*w;
  }
  function display(r,b,age,w){
    const chain=hold(r.chain);
    chain.rotation.x-=.52*w;
    reach(r,.111,-.124,.327,w);
    hold(r.body).rotation.y+=.55*sin(2.5*age)*w;
    const at=world(chain,0,.017,.304);
    sparks(at,age,w,.27);
    if(r.headphones)notes(r,b,at,age,w);
    else{
      const point=world(chain,.12*sin(age*6),.032,.333);
      add('glint',point,cream,(.139+.08*cos(8*age))*w,.48,1.1,1,0,yaw(r.root),age);
    }
  }
  function confetti(r,b,kind,age,u,w){
    const start=world(r.grip,.13,.4,.04);
    const end=b?world(b.root,0,.46,0):world(r.root,-.21,.71,.914);
    for(let i=0;i<14;i++){
      const f=(u-i*.032)/.55;
      if(f<=0||f>=1)continue;
      const p=start.clone().lerp(end,f);
      p.x+=f*.86*cos(i*4.2);p.y+=4*f*(1-f)*(1.28+.42*cos(i));p.z+=f*.86*sin(i*4.2);
      add(kind==='money'?'bill':'coin',p,white,.127*w*sin(PI*f),1,1,1,age*4+i,age*3,i+age*2);
    }
    sparks(start,age,w,.33);
  }
  function flourish(r,b,kind,age,w){
    if(kind==='spin'){
      hold(r.grip).rotation.x+=age*tau*1.52*w;
      for(let i=0;i<17;i++){
        const a=age*tau*1.52*w-i*.25;
        const p=world(r.grip,.052,.721*cos(a-age*tau*1.52*w),.721*sin(a-age*tau*1.52*w));
        add('glint',p,i%2?cream:0xa0fff5,.086*w*(1-i/18),1,1.7,1,a,age,0);
      }
    }else{
      const high=kind==='radio'?world(r.grip,.125,-.277,.185):
        kind==='mic'?world(r.grip,-.12,.31,.06):world(r.grip,0,.42,.038);
      if(kind==='radio'||kind==='mic'){
        notes(r,b,high,age,w);
        if(kind==='mic')mouth(r.u.jaw,w*(.4+.31*sin(age*13)));
        const f=(age*1.46)%1;
        const q=angle(r.grip).multiply(new Q().setFromAxisAngle(new V(1,0,0),PI/2));
        add('ring',high,0x94fff1,(.2+.36*f)*w,1,1,1,q);
      }else if(kind==='toast'){
        if(b)reach(b,-.33,.19,.46,w);
        sparks(high,age,w);
        for(let i=0;i<7;i++){
          const f=(age*1.08+i/7)%1;
          const p=high.clone();p.y+=.52*f;p.x+=.12*sin(i*3.6+age);
          add('drop',p,cream,.024*w*sin(PI*f));
        }
      }
    }
  }
  // A tap is a short flourish, never an instruction to move another player,
  // apply a stain to a bystander or start music on someone else's device.
  function show(r,part,choice,age,u,w){
    const head=hold(r.head),body=hold(r.body),a=tau*u;
    const sweep=sin(a)*w,nod=sin(a*2)*w,side=choice%2?1:-1;
    head.rotation.z+=.13*sweep;
    head.rotation.x+=.095*nod;
    mouth(r.u.jaw,(.17+.12*sin(11*age))*w);
    if(r.root.userData.swimming){
      // The carrying arm is stowed under water. Splash with the free paw
      // and leave the swim stroke and the player's direction untouched.
      reach(r,-.31,.32+.25*sin(12*age),.23,w);
      for(let i=0;i<11;i++){
        const f=(age*1.36+i/11)%1;
        const p=world(r.paws[0],-.35*f,.37*4*f*(1-f)-.15*f,.24*sin(4.2*i)*f);
        add('drop',p,0x9deaff,.029*w*sin(PI*f),1,1.37,1);
      }
      if(part!=='hat'&&part!=='glasses')return;
    }
    if(part==='bag')return find(r,choice,age,u,w);
    if(part==='necklace')return display(r,null,age,w);
    if(part==='hat'||part==='glasses'){
      const hat=part==='hat';
      head.rotation.x+=(hat?.32:.16)*pulse(u,.1,.3,.36,.53);
      head.rotation.y+=side*.36*sweep;
      if(!r.root.userData.swimming)reach(r,-.18,.4,.28,pulse(u,.03,.18,.56,.83));
      // Two glints sweep across the star lenses, or travel round the brim.
      for(const sign of [-1,1]){
        const k=(1+cos(a*2+sign*.93))*.5;
        const p=hat?world(head,.46*sin(a*sign),.31+.18*k,.51*cos(a*sign)):
          world(head,sign*(.15+.22*k),-.046+.173*k,.506-.118*k);
        add('glint',p,sign>0?cream:0xd3ffff,(.045+.12*k)*w,.68,1.23,1,0,yaw(r.head),a*.43);
      }
      if(hat)sparks(world(head,0,.62,0),age,w,.36);
      return;
    }
    if(part==='coat'){
      body.rotation.y+=side*.92*sweep;
      head.rotation.y-=side*.54*sweep;
      reach(r,-.65,.1+.21*sin(a*2),.28,w);
      hold(r.arms[1]).rotation.z-=.22*w;
      // Trace the contrast seam around the jacket hem.
      for(let i=0;i<11;i++){
        const b=a*2-i*.23;
        const p=world(body,.375*sin(b),-.255+.054*cos(b),.315*cos(b));
        add('glint',p,i%2?cream:gold,.096*(1-i/11)*w,.75,1,1,0,b,age);
      }
      return;
    }
    if(part==='shoes'){
      body.rotation.z+=.14*sweep;
      for(let i=0;i<2;i++){
        const k=Math.max(0,(i?1:-1)*sin(a*2))*w;
        const foot=hold(r.shoes[i]),leg=hold(r.legs[i]);
        foot.position.y+=.091*k;foot.position.z+=.166*k;foot.rotation.x-=.32*k;
        leg.position.y+=.046*k;leg.position.z+=.083*k;leg.rotation.x-=.49*k;
        sparks(world(foot,0,.05,.19),age,k,.21);
      }
      return;
    }
    if(part!=='prop')return;
    const tool=tools[r.type];
    const grip=hold(r.grip),arm=hold(r.arms[1]);
    arm.rotation.y-=.44*w;
    arm.rotation.z+=.19*w+.11*nod;
    grip.rotation.z-=.19*w+.11*nod;
    head.rotation.y+=.28*w;
    switch(tool){
      case 'cards':return cards(r,null,age,u,w);
      case 'burger':case 'ice':return food(r,null,tool,age,u);
      case 'radio':case 'mic':case 'toast':case 'spin':return flourish(r,null,tool,age,w);
      case 'gold':case 'money':return confetti(r,null,tool,age,u,w);
      case 'ball':{
        // Accelerate the ball about its centre on the actual fingertip.
        hold(r.held).rotation.y+=tau*4*smoothstep(u,.06,.94);
        for(let i=0;i<10;i++){
          const b=a*3-i*.4;
          const p=world(r.held,.28*sin(b),.10*cos(b*2),.28*cos(b));
          add('glint',p,i%2?cream:gold,.065*w*(1-i/10),1,1,1,0,b,b);
        }
        break;
      }
      case 'skate':
        // Tilt the underside into view while the wheels spin in their trucks.
        grip.rotation.x+=.79*sweep;
        for(const wheel of r.held.children[0].children){
          if(!wheel.isGroup)continue;
          hold(wheel).quaternion.setFromAxisAngle(axle,5*a);
          sparks(world(wheel),age,w,.087);
        }
        break;
      case 'paint':
        grip.rotation.x+=.38*nod;
        grip.rotation.z+=.49*sin(a*2)*w;
        for(let i=0;i<20;i++){
          const f=(age*.86+i/20)%1;
          const p=world(grip,-.023-.54*f,.46+.59*sin(PI*f),.08+.23*f);
          add('drop',p,inks[(choice+(i>>2))%4],.038*w*sin(PI*f),1,.89,1.1);
        }
        break;
      case 'tea':
        grip.rotation.y+=1.1*w;
        grip.rotation.z+=.28*nod;
        sparks(world(grip,-.21,.56,.024),age,w,.21);
        break;
    }
  }
  const from=new V(),end=new V(),mid=new V(),edge=new V(),align=new Q();
  let reduced;
  function trace(r,t){
    if(t<=.64||t>3.8)return;
    reduced??=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
    if(reduced?.matches)return;
    const last=starProgress(t),fade=1-smoothstep(t,3.46,3.8);
    // The stroke grows from the previous corner to the raised fingertip.
    // Five cylinders and a glint use the existing instanced effect pool.
    r.body.updateWorldMatrix(true,false);
    for(let i=0;i<=Math.ceil(last);i++){
      starDirection(end,Math.min(last,i)).normalize().multiplyScalar(.638);
      end.add(r.arms[0].position).applyMatrix4(r.body.matrixWorld);
      if(i){
        edge.subVectors(end,from);
        const length=edge.length();
        if(length>.001)add('stream',mid.lerpVectors(from,end,.5),0xffd36c,1,.009*fade,length+.008,.009*fade,
          align.setFromUnitVectors(up,edge.normalize()));
      }
      from.copy(end);
    }
    add('glint',end,cream,.059*fade,1,1,1,0,r.root.rotation.y,t*2.15);
  }
  function reset(){restore();instances.reset()}
  function step(actions){
    reset();
    for(const {source,target,kind,age,duration,variant=0,ambient,part,art} of actions){
      if(!(age>=0&&age<duration)||!Number.isFinite(duration))continue;
      const r=socialRig(source),b=socialRig(target);
      if(!r||source.userData.swimming&&kind!=='show')continue;
      const u=age/duration,w=pulse(u,0,.14,.84,1),choice=variant&3;
      if(kind==='appraise'){
        if(art){
          artGesture(r,choice,age,art,hold,mouth);
          if(choice===2)trace(r,age);
        }
        continue;
      }
      if(kind==='show'){show(r,part,choice,age,u,w);continue}
      if(kind!=='skate'&&kind!=='necklace'&&kind!=='bag'){
        hold(r.arms[1]).rotation.y-=.56*w;
        r.arms[1].rotation.z+=.15*w;
        if(kind==='radio'||kind==='mic')r.arms[1].rotation.z+=.25*w+.12*w*sin(age*7);
        hold(r.grip).rotation.y+=.35*w;
      }
      switch(kind){
        case 'skate':skate(r,age,duration);break;
        case 'paint':paint(r,b,age,u,choice);break;
        case 'cards':cards(r,b,age,u,w);break;
        case 'burger':case 'ice':food(r,b,kind,age,u);break;
        case 'ball':pass(r,b,age,u);break;
        case 'tea':tea(r,b,age,u,w);break;
        case 'bag':find(r,choice,age,u,w);break;
        case 'necklace':display(r,b,age,w);break;
        case 'gold':case 'money':confetti(r,b,kind,age,u,w);break;
        case 'radio':case 'mic':case 'spin':case 'toast':flourish(r,b,kind,age,w);break;
      }
      if(ambient&&b&&kind!=='skate'){
        const cheer=pulse(u,.71,.82,.92,1);
        hold(b.head).rotation.x+=.145*cheer*sin(age*11);
        if(!['ice','burger','ball','tea'].includes(kind)){
          reach(b,-.5,.28+.17*sin(age*14),.26,cheer*.86);
          affection(b,age,cheer);
        }
      }
    }
    instances.finish();
  }
  return {step,reset,clear(){restore();instances.clear()}};
}
