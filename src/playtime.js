// Only the host sets the game or marks a hiding visitor as found.
// Scores are friendly, non-financial and tied to one round.
export const spots=['Sakura Court','Moon Garden','Marina Bay rooftop'];
export function makePlaytime(){
  let mine=null,last=0,score=0,win='';
  const from=visit=>visit?.active&&visit.mine()?.id!=='host'?visit.rows.find(r=>r.id==='host')?.round:mine;
  function start(game,visit){
    if(visit?.active&&visit.mine()?.id!=='host')return false;
    mine={game,start:Date.now(),caught:[]};
    score=0;win='';
    return true;
  }
  function state(visit){
    const r=from(visit);
    if(r?.start!==last){
      last=r?.start;score=0;win='';
    }
    if(!r)return null;
    return {...r,score,seconds:Math.max(0,Math.ceil((r.start+20000-Date.now())/1000)),win};
  }
  function packet(visit){
    const r=from(visit);
    return {round:mine&&r===mine?mine:null,points:r?score:0,turn:r?.start||0};
  }
  function step(visit,me){
    const r=state(visit);
    if(!r)return;
    if(r.game==='seek'&&mine&&visit?.active&&!r.seconds){
      for(const g of visit.others())if(g.wing===me.wing&&!r.caught.includes(g.id)&&
        Math.abs((g.y||0)-(me.y||0))<1.1&&Math.hypot(g.x-me.x,g.z-me.z)<2)
          mine.caught=[...mine.caught,g.id].slice(-6);
    }
    if(r.game==='race'&&!win&&visit?.active){
      // All peers agree on the first finish witnessed by the host.
      if(mine&&mine.winner==null){
        const g=visit.rows.find(g=>g.turn===r.start&&g.points===3);
        if(g)mine.winner=g.bear;
      }
      if(r.winner!=null)win=r.winner===visit.mine().bear?'You finished first':'First finish · #'+r.winner;
    }
  }
  function snap(visit,location){
    const r=state(visit);
    if(r?.game!=='race'||score>=spots.length||location!==spots[score])return false;
    score++;return true;
  }
  function end(){mine=null;score=0;win='';last=0}
  return {start,state,packet,step,snap,end};
}
