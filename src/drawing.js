import {guides} from './drawing-guides.js';
import {makeDrawing} from './drawing-paper.js';

const checkpoints=[0,4.5,13,21,32,43,52];
const end=checkpoints.at(-1);
let speed=1;
const names=['Guides','Outline','Details','Shading','Colour','Finish'];
const monoNames=['Guides','Outline','Details','Shading','Contrast','Finish'];
const tips=[
  ['Follow the long curves of the hair and shoulders. Let the outer contour change weight.',
    'Strengthen the upper lashes. Leave a little paper showing for each catchlight.'],
  ['Choose a clean outer silhouette. Leave the smaller clothing folds for the next pass.',
    'Define the gaze, then use crisp short marks to separate the accessories from the clothing.'],
  ['Group the largest forms first. Keep the distant shapes lighter than the main figure.',
    'Alternate sharp accents with quieter lines so the fine ornament stays readable.'],
  ['Trace the main volumes before adding seams. Use the largest angles to set the perspective.',
    'Break long edges into shorter strokes where the surfaces change direction.'],
  ['Use long, light contours. Keep the foreground edges stronger than those behind the figures.',
    'Pick out small expressive details with tapered strokes. Save the palest shapes for the light.'],
  ['Separate the foreground from the distance. Vary the line weight as you turn each corner.',
    'Use short strokes to suggest texture. Leave gaps where the light breaks across an edge.'],
  ['Keep the big shapes rounded and simple. Compare the size of the head with the body.',
    'Place small details inside the large shapes. Keep the expression clear at thumbnail size.']
];
function lesson(id,mono){
  const pair=tips[id<12?0:1+Math.floor((id-12)/8)];
  return [guides[id].tip,...pair,
    'Use the side of the lead for soft shadows. Cross the strokes only where the forms turn away from the light.',
    mono?'Deepen the dark shapes in layers. Keep a few clear areas of paper beside the strongest blacks.':
    'Lay down a light layer of coloured pencil in each area. Let the shading show through.',
    mono?'Sharpen a few dark edges and lift the brightest marks. Compare the light shapes to the midtones.':
    'Build up the strongest colours last. Preserve the small reflections and bright edges.'];
}
const symbols={
  play:'M7 4v16l13-8Z',pause:'M8 5v14M16 5v14',replay:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  pencil:'M4 15 16 3l5 5L9 20l-6 1zM13 6l5 5M4 15l5 5',
  hand:'M8 12V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v6c0 9-9 10-13 4l-4-5a1.65 1.65 0 0 1 2-2l3 3z'
};
const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+symbols[name]+'"/></svg>';
const timestamp=t=>'0∶'+String(Math.floor(t)).padStart(2,'0');

export function mountDrawing(panel,id,url){
  const mono=id>=6&&id<12||id>=44&&id<52;
  const labels=mono?monoNames:names,advice=lesson(id,mono);
  const print=panel.querySelector('.print'),arttext=panel.querySelector('.arttext');
  const box=document.createElement('section');
  panel.classList.add('lesson',id<6?'tall':'square');
  panel.dataset.artwork=id;
  box.className='lessonControls';
  const buttons=labels.map((label,i)=>'<button data-step="'+i+'" title="Play only this step"><span>'+(i+1)+'</span>'+label+'</button>').join('');
  box.innerHTML='<div class="lessonTitle">'+icon('pencil')+' Drawing replay <span>Reconstructed</span></div>'+
    '<div class="stepList" role="group" aria-label="Play one step at a time">'+buttons+'</div>'+
    '<div class="tip" aria-live="polite"></div>'+
    '<div class="seek"><input type="range" min="0" max="'+end+'" step="0.01" value="0" aria-label="Drawing timeline"><span></span></div>'+
    '<div class="transport"><button class="go"></button><button class="rewind" title="Replay from blank paper" aria-label="Replay from blank paper">'+icon('replay')+'</button>'+
    '<select aria-label="Drawing speed">'+[.25,.5,1,2,4].map(n=>'<option value="'+n+'">'+n+'×</option>').join('')+'</select>'+
    '<button class="showHand" title="Show or hide hand" aria-label="Show drawing hand" aria-pressed="true">'+icon('hand')+'</button>'+
    '<button class="finish">View final</button></div>';
  arttext.querySelector('h2').after(box);
  const page=document.createElement('canvas'),tool=document.createElement('canvas');
  page.className='paper';tool.className='hand';
  page.setAttribute('aria-hidden','true');tool.setAttribute('aria-hidden','true');
  print.append(page,tool);
  print.title='View the finished artwork full size';
  const get=sel=>box.querySelector(sel);
  const steps=[...box.querySelectorAll('[data-step]')],go=get('.go'),hand=get('.showHand');
  const range=get('input'),rate=get('select');
  let at=0,stop=end,show=true,frameId,last=0,drawing,prev=-1,active=true,priorPlay=false;
  let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  rate.value=String(speed);
  function state(){
    const label=playing?'Pause':at>=end?'Replay':'Play';
    go.innerHTML=icon(playing?'pause':at>=end?'replay':'play')+label;
    go.setAttribute('aria-label',label+' drawing');
    panel.dataset.playing=String(playing);
  }
  function paint(){
    const done=at>=end;
    let k=0;
    while(k<5&&at>=checkpoints[k+1]&&(stop!==at||done))k++;
    if(!done&&stop===at)k=Math.max(0,checkpoints.indexOf(at)-1);
    if(prev!==k||done){
      prev=k;
      steps.forEach((b,i)=>{
        b.setAttribute('aria-current',i===k&&!done?'step':'false');
        b.classList.toggle('complete',done||k>i);
      });
      get('.tip').textContent=done?'Finished artwork. Choose a step to study it again, or replay the whole drawing.':advice[k];
    }
    panel.dataset.step=done?'final':String(k+1);
    range.value=String(at);
    range.style.setProperty('--progress',at/end*100+'%');
    get('.seek span').textContent=timestamp(at)+' / '+timestamp(end);
    drawing?.frame(k,(at-checkpoints[k])/(checkpoints[k+1]-checkpoints[k]),at,done,show);
  }
  function run(t){
    if(!playing||!active||!drawing)return;
    if(last)at=Math.min(stop,at+Math.min(.09,(t-last)/1000)*speed);
    last=t;paint();
    if(at>=stop){playing=false;state();return}
    frameId=requestAnimationFrame(run);
  }
  function schedule(){
    cancelAnimationFrame(frameId);last=0;
    state();paint();
    if(playing&&drawing)frameId=requestAnimationFrame(run);
  }
  function play(){
    if(at>=end)at=0;
    playing=!playing;
    if(playing&&at>=stop)stop=end;
    schedule();
  }
  function seek(value){
    at=Math.max(0,Math.min(value,end));stop=end;playing=false;schedule();
  }
  function single(k){
    at=checkpoints[k];stop=checkpoints[k+1];playing=true;schedule();
  }
  for(const [i,b] of steps.entries())b.onclick=()=>single(i);
  get('.finish').onclick=()=>seek(end);
  get('.rewind').onclick=()=>{at=0;stop=end;playing=true;schedule()};
  go.onclick=play;
  range.oninput=()=>seek(Number(range.value));
  rate.onchange=()=>speed=Number(rate.value);
  hand.onclick=()=>{show=!show;hand.setAttribute('aria-pressed',String(show));paint()};
  schedule();
  const image=new Image();image.src=url;
  image.decode().then(()=>{
    if(!active)return;
    drawing=makeDrawing(page,tool,image,guides[id],id,mono);
    panel.dataset.ready='true';
    schedule();
  }).catch(error=>{
    if(!active)return;
    console.error(error);box.textContent='Drawing replay unavailable. The finished artwork is shown.';
    page.remove();tool.remove();
  });
  return {
    pause(){priorPlay=playing;playing=false;cancelAnimationFrame(frameId)},
    resume(){playing=priorPlay;schedule()},
    key(event){
      if(event.target.matches('select,input')||event.repeat)return;
      if(event.code==='Space'){event.preventDefault();play()}
      else if(event.code==='ArrowRight')seek(at+2);
      else if(event.code==='ArrowLeft')seek(at-2);
    },
    dispose(){active=false;cancelAnimationFrame(frameId)}
  };
}
