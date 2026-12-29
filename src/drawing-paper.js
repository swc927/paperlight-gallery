import {clamp,drawPlan,pointOn,random} from './drawing-paths.js';
import {drawHand} from './drawing-hand.js';

function page(w,h,read=false){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  return canvas.getContext('2d',{willReadFrequently:read});
}

// Construct separate materials. The shading pass uses crosshatching and a local
// contrast term to preserve pencil edges in both light and dark areas.
function papers(source,mono,id){
  const {width:w,height:h}=source.canvas,rand=random(1983+id);
  const input=source.getImageData(0,0,w,h),rgba=input.data;
  const ink=page(w,h),fine=ink.createImageData(w,h);
  const paper=page(w,h),lead=page(w,h),chroma=page(w,h);
  const blank=paper.createImageData(w,h),shaded=lead.createImageData(w,h),glaze=chroma.createImageData(w,h);
  const gray=new Float32Array(w*h);
  for(let j=0;j<gray.length;j++){
    const i=j*4;gray[j]=rgba[i]*.26+rgba[i+1]*.62+rgba[i+2]*.12;
  }
  const reach=Math.ceil(w*.004);
  for(let y=0,p=0;y<h;y++)for(let x=0;x<w;x++,p++){
    const n=p*4,l=gray[p];
    const tooth=(rand()-.5)*10+(rand()-.5)*3;
    const light=1.6*Math.sin(y*.008)+1.2*Math.cos(x*.018);
    const dir=y+x*.68+Math.sin(x*.052)*.78,opposite=x-y*.6+Math.cos(y*.09);
    const cross=Math.sin(dir*1.63)*10+Math.cos(opposite*1.84)*7+(rand()-.5)*37;
    const average=(gray[y*w+Math.max(x-reach,0)]+gray[y*w+Math.min(x+reach,w-1)]+
      gray[Math.max(y-reach,0)*w+x]+gray[Math.min(y+reach,h-1)*w+x])/4;
    const edge=Math.max(0,average-l);
    const k=1-l/255;
    const tone=248-k*(mono?107:139)-edge*1.4+cross*(k+.14)+tooth;
    for(let j=0;j<3;j++){
      const ground=252-j*(j===2?5.5:4)+light+tooth;
      blank.data[n+j]=ground;
      fine.data[n+j]=ground-Math.min(219,edge*2.45+Math.max(0,80-l)*.76+19*k*k);
      shaded.data[n+j]=Math.min(ground,tone+(1-j)*3);
      glaze.data[n+j]=mono?Math.min(ground,242-181*k-edge*.84+cross*k+tooth+(1-j)*1.5):
        Math.min(ground,rgba[n+j]*.66+ground*.34-edge*.79+tooth+cross*k*.48);
    }
    fine.data[n+3]=blank.data[n+3]=shaded.data[n+3]=glaze.data[n+3]=255;
  }
  ink.putImageData(fine,0,0);paper.putImageData(blank,0,0);lead.putImageData(shaded,0,0);chroma.putImageData(glaze,0,0);
  return {ink:ink.canvas,paper:paper.canvas,lead:lead.canvas,chroma:chroma.canvas,rgba};
}

export function makeDrawing(output,hand,image,guide,id,mono){
  const study=id>=6&&id<12;
  const [w,h]=id<6?[640,960]:[800,800];
  const source=page(w,h,true);
  if(study){
    const width=image.naturalWidth/3,height=image.naturalHeight/2;
    source.drawImage(image,id%3*width,Math.floor((id-6)/3)*height,width,height,0,0,w,h);
  }else source.drawImage(image,0,0,w,h);
  const layers=papers(source,mono,id),stages=drawPlan(source.canvas,guide,id);
  const s=Math.min(w,h);
  output.width=hand.width=w;output.height=hand.height=h;
  const ctx=output.getContext('2d'),top=hand.getContext('2d');
  const brushes=[null,null,...[layers.ink,layers.lead,layers.chroma,source.canvas].map(c=>ctx.createPattern(c,'no-repeat'))];
  const widths=[.0023,.0028,.039,.071,.082,.09].map(v=>s*v);
  ctx.lineCap=ctx.lineJoin='round';

  function strokePart(k,stroke,f){
    const {points,pressure}=stroke;
    const tip=pointOn(stroke,f);
    if(f<=0)return tip;
    ctx.beginPath();ctx.moveTo(...points[0]);
    for(let i=1;i<tip.index;i++)ctx.lineTo(...points[i]);
    ctx.lineTo(tip.x,tip.y);
    if(k<2){
      ctx.strokeStyle=['#8d6662','#383344'][k];
      ctx.lineWidth=widths[k]*pressure;
      ctx.globalAlpha=[.56,.80][k]*pressure;
      ctx.stroke();
      // The light return stroke makes construction lines less mechanical.
      if(k===0){
        ctx.save();ctx.translate(1.8,-1.6);ctx.globalAlpha=.19;ctx.lineWidth*=.59;
        ctx.stroke();ctx.restore();
      }
      ctx.globalAlpha=1;
    }else{
      ctx.lineWidth=stroke.eye?s*.032:widths[k];ctx.strokeStyle=brushes[k];ctx.stroke();
    }
    return tip;
  }

  // A checkpoint contains only completed strokes. The live fraction is
  // repainted from that checkpoint so seeking and playback are identical.
  const committed=page(w,h);
  let stage=-1,index=0,cache=-1;
  function rebuild(k,n){
    ctx.drawImage(layers.paper,0,0);
    for(let j=0;j<=k;j++){
      const count=j<k?stages[j].length:n;
      for(let i=0;i<count;i++)strokePart(j,stages[j][i],1);
    }
  }
  function frame(k,f,time,finished=false,showTool=true){
    top.clearRect(0,0,w,h);
    if(finished){
      ctx.drawImage(source.canvas,0,0);stage=-1;
      return;
    }
    const list=stages[k];
    let n=0;
    while(n<list.length&&f>=list[n].end)n++;
    if(k!==stage||index!==n){
      if(stage===k&&n>index){
        ctx.drawImage(committed.canvas,0,0);
        for(let i=index;i<n;i++)strokePart(k,list[i],1);
      }else rebuild(k,n);
      committed.drawImage(output,0,0);
      stage=k;index=n;cache=-1;
    }
    const line=list[n];
    if(!line)return;
    let x,y,lift=0;
    if(f<line.touch){
      const a=clamp((f-line.start)/(line.touch-line.start));
      const b=a*a*(3-2*a);
      lift=Math.sin(a*Math.PI);
      x=line.from[0]+(line.points[0][0]-line.from[0])*b;
      y=line.from[1]+(line.points[0][1]-line.from[1])*b-s*.012*lift;
      if(cache!==-1)ctx.drawImage(committed.canvas,0,0);
    }else{
      const fraction=clamp((f-line.touch)/(line.end-line.touch));
      ctx.drawImage(committed.canvas,0,0);
      const tip=strokePart(k,line,fraction);
      x=tip.x;y=tip.y;
    }
    cache=f;
    if(!showTool)return;
    let color=null;
    if(!mono&&k>=4){
      const p=line.points[Math.floor(line.points.length*.48)];
      const offset=4*(clamp(Math.floor(p[1]),0,h-1)*w+clamp(Math.floor(p[0]),0,w-1));
      color='#'+Array.from(layers.rgba.slice(offset,offset+3),v=>v.toString(16).padStart(2,'0')).join('');
    }
    const angle=.12*(y/h-.5)+.033*Math.sin(time*2.2)-.07*(x/w-.5);
    top.globalAlpha=k===5&&f>.966?clamp((1-f)/.034):1;
    drawHand(top,x,y,s,{angle,lift,pressure:line.pressure,color,time});
    top.globalAlpha=1;
  }
  return {frame,counts:stages.map(stage=>stage.length)};
}
