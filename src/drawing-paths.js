// Page coordinates are shared by the paths, the paper and the tip of the pencil.
// Tables describe the position of an individual subject, not a generic anime face.
const {abs,sin,cos,hypot,PI,min,max}=Math;
export const clamp=(n,a=0,b=1)=>min(b,max(a,n));
export const distance=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
export function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}

function path(points){
  const lengths=[0];
  for(let i=1;i<points.length;i++)lengths.push(lengths[i-1]+distance(points[i-1],points[i]));
  return {points,lengths,len:lengths.at(-1)};
}
function guidesFor(w,h,guide){
  const list=[];
  for(const [x,y,a,b,tilt] of guide.heads){
    const r=tilt*PI/180;
    const map=(u,v)=>[.01*(x*w+a*w*cos(r)*u-b*h*sin(r)*v),.01*(y*h+a*w*sin(r)*u+b*h*cos(r)*v)];
    const oval=Array.from({length:85},(_,i)=>{
      const t=i/80*PI*2-2;
      return map(cos(t)*(1-.06*max(0,sin(t))),sin(t));
    });
    list.push(oval,
      Array.from({length:27},(_,i)=>map(.053*sin(i*PI/26),i/11-1.16)));
  }
  for(const line of guide.lines||[]){
    const row=[];
    for(let i=0;i<line.length;i+=2)row.push([line[i]*.01*w,line[i+1]*.01*h]);
    list.push(row);
  }
  return list;
}

function soften(points,jitter,rand){
  const out=[];
  for(let i=0;i<points.length;i++){
    const a=points[max(i-1,0)],b=points[i],c=points[min(i+1,points.length-1)];
    const q=axis=>(a[axis]+2*b[axis]+c[axis])/4+(rand()-.5)*jitter;
    out.push(i&&i<points.length-1?[q(0),q(1)]:b);
  }
  return out;
}

// Thin local gradient maxima to one-pixel edges, then walk them from
// both ends. Directional continuity keeps the pencil on the same contour
// where two strokes meet. Small breaks can be bridged in the same direction.
function trace(source,guide){
  const factor=360/max(source.width,source.height);
  const w=Math.round(source.width*factor),h=Math.round(source.height*factor),n=w*h;
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingQuality='high';ctx.drawImage(source,0,0,w,h);
  const pixels=ctx.getImageData(0,0,w,h).data;
  const values=new Float32Array(n),energy=new Float32Array(n),angle=new Int32Array(n);
  const edge=new Uint8Array(n);
  for(let p=0;p<n;p++)values[p]=(pixels[4*p]+2*pixels[4*p+1]+pixels[4*p+2])/4;
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const i=y*w+x;
    const a=values[i+w+1]-values[i-w-1],b=values[i-w+1]-values[i+w-1];
    const dx=2*(values[i+1]-values[i-1])+a+b,dy=2*(values[i+w]-values[i-w])+a-b;
    energy[i]=Math.sqrt(dx*dx+dy*dy)/4;
    angle[i]=abs(dx)>abs(dy)*2.41?1:abs(dy)>abs(dx)*2.41?w:dx*dy>0?w+1:w-1;
  }
  const seeds=[];
  for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
    const i=y*w+x,v=energy[i],d=angle[i];
    if(v>=9&&v>=energy[i-d]&&v>energy[i+d]){
      edge[i]=1;
      if(v>=22)seeds.push(i);
    }
  }
  seeds.sort((a,b)=>energy[b]-energy[a]);
  const offsets=[];
  for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++){
    const length=hypot(x,y);
    if(length&&length<2.3)offsets.push([x+y*w,x/length,y/length,length]);
  }
  function follow(i){
    let dx=0,dy=0;
    const chain=[];
    while(true){
      let next=0,best=-1,tx,ty;
      for(const [d,u,v,len] of offsets){
        if(!edge[i+d])continue;
        const dot=dx*u+dy*v;
        if(dot<-.2)continue;
        const score=1+dot+.004*energy[i+d]-(len-1)*1.18;
        if(score>best){next=i+d;tx=u;ty=v;best=score}
      }
      if(!next)break;
      chain.push(next);edge[next]=0;i=next;dx=tx;dy=ty;
    }
    return chain;
  }
  const chains=[];
  for(const i of seeds){
    if(!edge[i])continue;
    edge[i]=0;
    const indices=follow(i).reverse().concat(i,follow(i));
    if(indices.length<5)continue;
    const mid=indices[Math.floor(indices.length/2)],x=(mid%w)*100/w,y=Math.floor(mid/w)*100/h;
    const face=guide.heads.some(([cx,cy,a,b])=>hypot((x-cx)/a,(y-cy)/b)<1.27);
    const strength=indices.reduce((s,i)=>s+energy[i],0)/indices.length;
    const points=indices.map(p=>[(p%w+.5)*source.width/w,(Math.floor(p/w)+.5)*source.height/h]);
    const rank=(face?2.36:1)*Math.sqrt(strength+10)*indices.length;
    const interest=guide.heads.reduce((value,[cx,cy,rx,ry])=>
      max(value,Math.exp(-((x-cx)**2/(rx*.86)**2+(y-cy)**2/(ry*.56)**2))),0);
    chains.push({points,rank,detail:rank*(1+5*interest)});
  }
  chains.sort((a,b)=>b.rank-a.rank);
  return chains;
}

// Nearby landmarks share a stroke sequence. The hand lifts between disconnected lines.
function route(lines,origin){
  const result=[];
  while(lines.length){
    let best=Infinity,index,reverse;
    for(let i=0;i<lines.length;i++){
      const p=lines[i].points;
      const a=distance(origin,p[0]),b=distance(origin,p.at(-1));
      const score=min(a,b)*(1+i/lines.length*.7);
      if(score<best){best=score;index=i;reverse=b<a}
    }
    const p=lines.splice(index,1)[0].points;
    if(reverse)p.reverse();
    result.push(p);
    origin=p.at(-1);
  }
  return result;
}

// Nested, bent hatching runs. Adjacent strokes overlap locally and the
// working direction changes between patches. There is no straight reveal edge.
function hatching(w,h,pass,guide,rand){
  const s=min(w,h),cols=Math.round(w/(.34*s)),rows=Math.round(h/(.34*s));
  const out=[],face=guide.heads[0]||[45,40];
  const dx=w/cols,dy=h/rows;
  // Warp the seams in page space, so they remain shared by neighbouring
  // patches without forming straight borders as the page fills.
  const bend=(x,y)=>{
    const a=x+s*sin(PI*x/w)*(.047*sin(y*7.4/s+pass*2.3)+.014*cos(y*17/s));
    const b=y+s*sin(PI*y/h)*(.055*sin(a*6.9/s-pass)+.009*sin(a*15/s));
    return [clamp(a,0,w),clamp(b,0,h)];
  };
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const left=x*dx,top=y*dy;
    const rank=hypot((x+.5)/cols-face[0]/100,(y+.5)/rows-face[1]/100)+rand()*.18;
    const points=[],skew=rand()*.27+.15,side=rand()>.5?1:-1,vertical=(x+y+pass)%2===0;
    const steps=pass===3?11:10;
    for(let j=0;j<=steps;j++){
      const reverse=j%2===1;
      for(let k=0;k<=10;k++){
        const u=reverse?1-k/10:k/10;
        // Taper the tilt towards each seam. The first and last strokes
        // now trace the exact curved boundary shared by both patches.
        const t=j/steps;
        const v=t+sin(PI*t)*(side*skew*.62*(u-.5)+.018*sin(u*PI*2+j*.4)+(rand()-.5)*.01);
        const a=u+sin(PI*u)*((rand()-.5)*.045+.027*cos(j*1.5));
        points.push(bend(left+dx*(vertical?v:a),top+dy*(vertical?a:v)));
      }
    }
    out.push({rank,points});
  }
  return out.sort((a,b)=>a.rank-b.rank).map(p=>p.points);
}

function timeline(lines,start,rand,roughness,s){
  const strokes=[];
  let end=0;
  for(const line of lines){
    if(line.length<2)continue;
    const stroke=path(roughness===0?line:soften(line,roughness,rand));
    stroke.eye=!!line.eye;
    if(stroke.len<.1)continue;
    const first=stroke.points[0];
    const gap=distance(start,first);
    stroke.from=start;
    stroke.pressure=.63+.35*rand();
    stroke.start=end;
    stroke.touch=end+(gap?gap*.78+s*.013:0);
    end=stroke.end=stroke.touch+stroke.len*(stroke.eye?1.7:1);
    strokes.push(stroke);start=stroke.points.at(-1);
  }
  for(const item of strokes){
    item.start/=end;item.touch/=end;item.end/=end;
  }
  return strokes;
}

function eyesFor(w,h,guide){
  return (guide.eyes||[]).map(([x,y])=>{
    const head=guide.heads.reduce((a,b)=>hypot(b[0]-x,b[1]-y)<hypot(a[0]-x,a[1]-y)?b:a,guide.heads[0]);
    const r=clamp((head?.[2]||18)*.0041*w,.032*w,.089*w),angle=(head?.[4]||0)*PI/180;
    // Short curved movements build the lids, iris, lashes and catchlights.
    const run=Array.from({length:96},(_,i)=>{
      const a=i/95*PI*8,d=(1-i/100)*r;
      const u=d*cos(a),v=d*.75*sin(a);
      return [clamp(w*x/100+u*cos(angle)-v*sin(angle),0,w),clamp(h*y/100+u*sin(angle)+v*cos(angle),0,h)];
    });
    run.eye=true;
    return run;
  });
}

export function drawPlan(source,guide,id){
  const w=source.width,h=source.height,s=min(w,h),rand=random(94242+id);
  const base=guidesFor(w,h,guide),chains=trace(source,guide);
  const start=[w*.48,h*.38];
  const count=min(42,Math.ceil(chains.length*.35));
  const contours=route(chains.slice(0,count),base.at(-1)?.at(-1)??start);
  const eyes=eyesFor(w,h,guide);
  const small=chains.slice(count).sort((a,b)=>b.detail-a.detail).slice(0,105);
  const detail=eyes.concat(route(small,eyes.at(-1)?.at(-1)??contours.at(-1)?.at(-1)??start));
  const passes=[base,contours,detail,...[3,4,5].map(index=>hatching(w,h,index,guide,rand))];
  let previous=base[0]?.[0]??start;
  return passes.map((lines,k)=>{
    const strokes=timeline(lines,previous,rand,[0,.32,.21,.14,.14,.14][k],s);
    previous=strokes.at(-1)?.points.at(-1)??previous;
    return strokes;
  });
}

// Arc-length parameterisation makes the tip and the last painted pixel use
// exactly the same interpolation, including a seek to a fractional stroke.
export function pointOn(stroke,t){
  const {points,lengths,len}=stroke;
  const d=clamp(t)*len;
  let lo=0,hi=points.length-1;
  while(hi-lo>1){
    const j=(lo+hi)>>1;
    if(lengths[j]<d)lo=j;else hi=j;
  }
  const f=(d-lengths[lo])/(lengths[hi]-lengths[lo]||1);
  const a=points[lo],b=points[hi];
  return {x:a[0]+(b[0]-a[0])*f,y:a[1]+(b[1]-a[1])*f,index:hi};
}
