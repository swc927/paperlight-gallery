// A short playout buffer keeps motion continuous between room updates. The
// leader watches this same timeline. Only the local controller is immediate.
const bound=(n,min,max)=>Math.max(min,Math.min(max,n));
const angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
export function roomTracks(){
  const frames=[],people=new Map(),guards=new Map(),swim=new Map();
  let offset=0,last=0,active;
  function add(data,now,transit=0){
    const prev=frames.at(-1);
    const reset=!prev||prev.key!==data.key||data.time<prev.time||data.time-prev.time>600;
    if(reset){frames.length=0;last=0}
    const delta=data.time/1000-now+bound(transit,0,.14);
    // Slew small clock corrections. Never rewind during a lag spike.
    offset=reset?delta:offset+bound((delta-offset)*.18,-.006,.006);
    frames.push(data);
    if(frames.length>6)frames.shift();
  }
  function clear(){
    frames.length=0;people.clear();guards.clear();swim.clear();active=null;last=0;
  }
  function update(map,rows,next,t,kind){
    for(const row of rows){
      const id=row[0],q=next.find(v=>v[0]===id)??row;
      let p=map.get(id);
      if(!p){p={shared:true};map.set(id,p)}
      const k=Math.abs(q[1]-row[1])+Math.abs(q[2]-row[2])>220?0:t;
      const value=i=>(row[i]+((q[i]??row[i])-row[i])*k)/100;
      p.frame=active;p.x=value(1);p.z=value(2);
      p.yaw=angle(row[3]/100,q[3]/100,k);
      p.speed=value(4);
      if(kind==='patrol'){
        p.stride=value(5);p.pivot=value(6);p.gaze=value(7);p.attention=value(8);
      }else{
        p.turning=row[3]!==q[3];
        p.flag=row[5];p.stride=row.length>6?value(6):null;
        p.lookX=row.length>7?value(7):0;p.lookY=row.length>7?value(8):0;p.tilt=row.length>7?value(9):0;
      }
    }
  }
  function draw(now){
    const end=frames.at(-1);
    if(!end)return;
    const time=Math.max(last,Math.min(end.time/1000,now+offset-(end.buffer??105)/1000));
    let i=0;
    while(i+1<frames.length&&frames[i+1].time<=time*1000)i++;
    const a=frames[i],b=frames[i+1]??a;
    const t=bound((time*1000-a.time)/(b.time-a.time||1),0,1);
    active=a;last=Math.max(time,a.time/1000);
    update(people,a.people,b.people,t);
    update(guards,a.guards||[],b.guards||[],t,'patrol');
    update(swim,a.swim||[],b.swim||[],t);
    for(const view of a.arches||[]){
      const next=b.arches?.find(q=>q.key===view.key)??view;
      update(people,view.people,next.people,t);
      update(guards,view.guards||[],next.guards||[],t,'patrol');
    }
    return a;
  }
  function at(map,id){
    const p=map.get(id);
    return p?.frame===active?p:null;
  }
  return {add,draw,clear,get time(){return last},get sample(){return active},
    actor:id=>at(people,id),patrol:id=>at(guards,id),swimmer:id=>at(swim,id)};
}
