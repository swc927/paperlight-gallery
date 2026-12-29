import * as T from 'three';

const {sin,cos,exp,min,max,abs}=Math;
const clamp=T.MathUtils.clamp;
const smooth=T.MathUtils.smoothstep;
const damp=(x,y,rate,dt)=>x+(y-x)*(1-exp(-rate*dt));

// Position and velocity of a damped spring. Substeps keep the response stable
// during slower frames. Long hair settles later than a fringe or cloth cuff.
function spring(frequency,damping){
  let x=0,v=0;
  return (target,dt)=>{
    const n=Math.ceil(dt*120);
    for(let j=0;j<n;j++){
      v+=(frequency*frequency*(target-x)-2*damping*frequency*v)*dt/n;
      x+=v*dt/n;
    }
    return x;
  };
}

// Smile curvature, brow height, inward brow angle, eye opening, head tilt.
const expressions={
  neutral:[.56,0,0,0,0],
  smile:[.99,.09,.03,-.034,.042],
  laugh:[1.19,.30,.05,-.136,.077],
  ponder:[-.10,.11,.31,-.05,-.12],
  surprise:[.03,.93,.02,.125,-.02],
  soft:[.58,-.04,.21,-.062,.081],
  serious:[-.28,-.35,-.43,-.047,-.031]
};

export function makeMotion({root,body,torso,head,tail,limbs,eyes,uniforms,i,springLook}){
  const drift=spring(11.7,.46), lift=spring(13.8,.45), swing=spring(13,.52);
  const flick=spring(21.3,.46), fold=spring(17,.57), billow=spring(16.4,.54);
  const {hairFlow,clothFlow,lips,brow,stride}=uniforms;
  const skirt=i===0||i===2;
  const expression=expressions.neutral.slice();
  let previous=-1,yaw=0,phase=i*.61,move=0,run=0,turn=0,wave=0,talk=0,listen=0;
  let attention=0,reaction=0,wasListening=false,wasTalking=false,beat=0;
  let smile=0,ponder=0,surprise=0,laugh=0;

  return function update(time,speed=0,talking=false,gesture=false,focus=false,performance={}){
    const dt=previous<0?1/60:clamp(time-previous,0,.1);
    const dy=root.rotation.y-yaw;
    const rate=dt>0&&previous>0&&time-previous<.2?Math.atan2(sin(dy),cos(dy))/dt:0;
    previous=time;
    yaw=root.rotation.y;
    const t=time+i*1.77, pace=clamp(abs(speed),0,4.4);
    const mood=performance.mood??'neutral';
    const listening=!!performance.listening;
    const target=Object.hasOwn(expressions,mood)?expressions[mood]:expressions.neutral;
    for(let j=0;j<expression.length;j++)expression[j]=damp(expression[j],target[j],11,dt);
    const [curve,height,angle,aperture,tilt]=expression;
    ponder=damp(ponder,+(mood==='ponder'),9,dt);
    surprise=damp(surprise,+(mood==='surprise'),13,dt);
    laugh=damp(laugh,+(mood==='laugh'),11,dt);
    smile=damp(smile,+(mood==='smile'),9,dt);
    if((listening&&!wasListening)||(talking&&!wasTalking))reaction=1;
    wasListening=listening;
    wasTalking=talking;
    reaction*=exp(-dt*3.3);
    move=damp(move,min(1,pace/1.49),pace>.08?13:10,dt);
    run=damp(run,smooth(pace,2.08,3.9),10,dt);
    turn=damp(turn,clamp(rate/6.3,-1,1),14,dt);
    wave=damp(wave,+!!gesture,7,dt);
    talk=damp(talk,+!!talking,11,dt);
    listen=damp(listen,+listening,7,dt);
    attention=damp(attention,+!!focus,13,dt);
    phase=(phase+dt*(1.9+pace*3.07))%(Math.PI*2);
    const sway=sin(t*1.65),breath=sin(t*2.7),idle=1-move;
    const step=sin(phase), double=cos(2*phase);
    const blinkPhase=t%(3.67+i*.11);
    const blink=1-smooth(abs(blinkPhase-.68),.017,.135);
    const second=i%3===0?1-smooth(abs(blinkPhase-.954),.014,.101):0;
    const nod=sin(t*3.42+.63*sin(t*2.05));
    const laughBeat=sin(13.5*t+.6*sin(4*t));
    const voice=sin(25.9*t+.91*sin(11.2*t));

    // Continuous speech controls can come from a voice timeline. The fallback
    // supplies syllable shapes to older dialogue callers with a speaking flag.
    const vowel=talking?clamp(performance.jaw??(.39+.35*voice+.24*sin(13.4*t)),0,1):0;
    const round=talking?clamp(performance.round??(.32+.31*sin(t*12.42)),0,1):0;
    const wide=talking?clamp(performance.wide??(.35+.28*sin(t*9.7)),0,1):0;
    const mouth=lips.value;
    const rest=(.18*surprise+(.21+.07*laughBeat)*laugh)*(1-talk);
    mouth.x=damp(mouth.x,min(1,vowel+rest),34,dt);
    mouth.y=damp(mouth.y,min(1,round+surprise*.54*(1-talk)),28,dt);
    mouth.z=damp(mouth.z,min(1,wide+(.22*smile+.34*laugh)*(1-talk)),28,dt);
    mouth.w=curve-(i===5 ? .73:0)*(1-smile)*(1-laugh)*(1-ponder)*(1-surprise);
    beat=damp(beat,mouth.x,9,dt);
    const stress=talk*(beat-.24);
    brow.value.set(height+stress*.36+.16*reaction+.08*listen*nod,
      angle,.38*ponder+.042*nod*talk,smile+.95*laugh);

    // Turn inertia is measured in the actor's own frame, including yaw wrap.
    // Delayed displacement after a sudden stop gives curls a small overshoot.
    const momentum=move*.47+run*.53, air=pace/3.9;
    const side=drift(turn+.29*step*move+.023*sway*idle,dt);
    const back=swing(air+(air-momentum)*.56,dt);
    const bounce=lift(move*double+.19*talk*nod+.055*breath,dt);
    const snap=flick(turn+.32*step*move+.11*talk*nod,dt);
    const twist=fold(turn+.21*move*step,dt);
    const drag=billow(air+.15*move*double,dt);
    hairFlow.value.set(side,back,bounce,snap);
    clothFlow.value.set(twist,drag,move*step,move*sin(phase*2-.62)+.095*idle*breath);
    stride.value=move*(.22+.35*abs(step)+.20*run)*(i===0 ? .81:1.10);
    const nodResponse=listen*(.025*nod+.18*reaction*sin(6*reaction));
    const accent=talk*(.034*nod+.017*sin(6.4*t)+.12*(mouth.x-beat));
    body.position.x=-.018*move*step;
    body.rotation.y=.095*move*step-.045*turn;
    torso.rotation.set(.049*move+.089*run+.008*breath+.027*talk-.042*surprise,
      -.198*move*step+.043*sway*idle+.11*wave+.06*talk*nod+.043*turn,
      .019*sway*idle-.028*move*step-.075*turn+.021*laugh*nod);
    head.rotation.set(-.023-.065*run+.026*breath*idle+accent+nodResponse-.068*surprise+
      .034*ponder+.027*laugh*laughBeat,.082*move*step+.14*turn+
      idle*((.11-.054*attention-.025*listen)*sin(t*.97)-.055*talk*nod+.067*ponder),
      .029*idle*cos(1.1*t)+.056*wave+tilt*idle+.035*turn-.022*listen*nod);
    head.rotation.x-=.56*(performance.tilt||0);
    if(performance.tilt)head.rotation.y+=.62*performance.lookX;
    tail.rotation.set((.04*breath+.16*back+.11*bounce)*(springLook ? .46:1),
      -.12*side,-.056*sway+.11*side+.061*move*sin(phase-.65));

    // Support foot height defines the pelvis, so a planted sole stays close to
    // the floor as the opposite knee bends. Running adds a brief flight phase.
    let floor=0;
    for(const {arm,elbow,wrist,thigh,shin,foot,s} of limbs){
      const swingLeg=s*step,up=max(0,s*cos(phase));
      const knee=move*(.089+up*(.77+.42*run));
      thigh.rotation.x=-(.439+.136*run)*swingLeg*move-.37*knee;
      shin.rotation.x=knee;
      const toe=(.19+.24*run)*move*up;
      foot.rotation.x=-thigh.rotation.x-knee+toe;
      floor=max(floor,.414*cos(thigh.rotation.x)+.383*cos(thigh.rotation.x+knee)+.072*cos(toe)+.16*sin(toe));

      // A photo wave, a conversational palm and a listener's relaxed hand use
      // separate amplitudes. Wrist rotation trails the elbow on the way down.
      const raised=s<0?wave*(1-talk):0;
      const lead=(s<0)===(i%3!==1);
      const explain=talk*idle*(lead ? .65+.29*wave:.19+.10*smile);
      const thinking=lead?ponder*idle:0;
      const emphasis=explain*(.19*nod+.37*beat+.24*surprise);
      const armBeat=move*swingLeg*(.43+.19*run);
      arm.rotation.set(.038+armBeat-.42*raised-.31*explain-emphasis*.44-.18*thinking,
        -s*(.08*raised+.18*explain+.20*thinking),
        s*((skirt ? .187:.147)+.018*sway+.10*move+.563*raised+.28*explain+emphasis*.33));
      elbow.rotation.set(-.158-.036*breath-.34*move-.56*run-1.37*raised-
        1.13*explain-emphasis-.74*thinking,-s*(.058+.42*explain+.33*thinking),
        s*(.034+.54*raised+.21*raised*sin(t*9)+.09*explain-.20*thinking));
      wrist.rotation.set(.038*breath-.093*move*swingLeg+.12*explain*nod,
        s*(.66*raised+.87*explain),s*(.19*raised*sin(t*9-.41)+.12*explain*nod));
    }
    body.position.y=move*(floor-.869+run*.052*step*step)+.002*breath*idle+.003*laugh*laughBeat;
    body.updateMatrixWorld(true);
    const eyesClosed=max(blink,second,laugh*smooth(sin(t*5.81),.49,.78));
    eyes(head.matrixWorld,t,eyesClosed,attention,aperture,ponder,turn,listen,surprise,laugh,performance.lookX,performance.lookY);
  };
}
