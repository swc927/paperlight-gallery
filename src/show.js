import {Vector3} from 'three';

// An uninterrupted light cycle while exploring. Presets recall a colour state
// without snapping the moving fixtures back to the start of their sweep.
export const lighting=['Auto','Amber','Moonlight','Rose'];
export const views=['Stage','Piano','Ceiling','Paintings','Balcony','Clock','Aisle','Box seat'];
export const takeLength=7;

export function lightCue(seconds,choice=0){
  const point=seconds*Math.PI/27-.54;
  const weight=n=>Math.pow(.5+.5*Math.cos(point-n*2*Math.PI/3),3);
  const total=weight(0)+weight(1)+weight(2);
  const blue=choice?Number(choice===2):weight(1)/total;
  const rose=choice?Number(choice===3):weight(2)/total;
  return {blue,rose,power:.72+.16*Math.sin(seconds*.68)+.12*Math.cos(seconds*.38)};
}
// Front row of the two velvet opera boxes. The camera looks inward over
// the rail and misses the opposite gold pilaster even on the narrowest view.
export function balconySeat(side=1,row=0){
  const s=side<0?-1:1,x=s*4.88,z=row?-.24:-.93;
  return {eye:new Vector3(x,6.08,z),position:new Vector3(s*5.46,5.445,row?-.29:-1.1),
    yaw:Math.atan2(x-.18*s,z+10.78),pitch:Math.atan2(1.42,Math.hypot(z+10.78,x))};
}

export function showClock(reduced=false){
  let time=0,style=0,moving=!reduced,live=!reduced,opened=0;
  const cue=lightCue(0);
  return {
    get live(){return live},
    concert(value){
      live=!!value;
      if(live){moving=true;opened=time}
    },
    get time(){return time},get style(){return style},get moving(){return moving},
    move(value){moving=value},
    lighting(i){if(i>=0&&i<lighting.length)style=i},
    step(dt){
      const d=Math.max(0,Math.min(.1,dt));
      if(moving)time+=d;
      const target=lightCue(time,style),k=moving?1-Math.exp(-d*2.35):1;
      for(const key of ['blue','rose','power'])cue[key]+=(target[key]-cue[key])*k;
      cue.concert=live;
      cue.running=moving;
      cue.act=time-opened;
      return cue;
    }
  };
}

// Camera tracks in metres. Every cut has a separate heading for tall phones.
export function shot(index,u,aspect){
  const f=.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,u)));
  const portrait=aspect<.86,narrow=Math.min(1,Math.max(0,(1.4-aspect)*1.08));
  const a=f*2-1;
  const select=[
    [[a*1.22,2+f*1.23,2.62-2.6*f+3*narrow],[0,4.84,-9.4],56+3*f+21*narrow],
    [[-3.25+3.91*f,3.22-.67*f,-6.77+1.16*narrow-.56*f],[-.55,2.04,-10.83],39+35*narrow],
    [[.82*a,3.65+f*.73,.1-1.34*f],[0,10.7,-4.6-.26*a],74+16*narrow],
    [[-2.83+1.34*narrow,1.89,-3.16-3.45*f],[-6.7,1.99,-4.15-f*.73],54+14*narrow],
    [[1.58-2*f,5.74+.62*f,3.75-4.75*f],[6.75,6.62,1.65-1.6*f],45+15*narrow],
    [[-.98+1.96*f,4.67-.82*f,-6.15+3*narrow],[0,4.8,-13.31],56+20*narrow],
    [[0,3.81-2.27*f,2.05+5.77*f],[0,4.45,-11.4],54+10*narrow],
    [[4.88-.16*f,6.08+.07*f,-.93-.21*f],[.17,4.69,-10.78],64+23*narrow]
  ][index];
  if(portrait&&index===2)select[1][2]= -4.86;
  return {eye:select[0],focus:select[1],fov:select[2]};
}
