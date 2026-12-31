// Only the host sets the game or marks a hiding visitor as found.
// Scores are friendly, non-financial and tied to one round.
export const spots=['Sakura Court','Moon Garden','Marina Bay rooftop'];
export function makePlaytime(){
  let mine=null,last=0,score=0,win='';
  let guest=false;
  function from(visit){
    if(visit?.active&&visit.mine()?.id!=='host'){
      guest=true;mine=null;
      return visit.rows.find(r=>r.id==='host')?.round;
    }
    if(guest){
      // The new host inherits the old clock, scores and winner. Nobody has
      // to restart a photo run just because the room changed hands.
      guest=false;
      mine=visit?.mine()?.round||null;
    }
    return mine;
  }
  function start(game,visit){
    if(visit?.active&&visit.mine()?.id!=='host')return false;
    guest=false;mine={game,start:Date.now(),caught:[]};
    score=0;win='';
    return true;
  }
  function state(visit){
    const r=from(visit);
    if(r?.start!==last){
      last=r?.start;score=0;win='';
    }
    if(!r)return null;
    // A reconnecting seat keeps its found status until it returns. While
    // offline it should not count as an extra find on anyone's display.
    const caught=r.caught.length&&visit?.active?r.caught.filter(id=>visit.rows.some(g=>g.id===id)):r.caught;
    return {...r,caught,score,seconds:Math.max(0,Math.ceil((r.start+20000-Date.now())/1000)),win};
  }
  function packet(visit){
    const r=from(visit);
    return {round:mine&&r===mine?mine:null,points:r?score:0,turn:r?.start||0};
  }
  function step(visit,me){
    const r=state(visit);
    if(!r)return;
    if(r.game==='seek'&&mine&&visit?.active){
      const friends=visit.others();
      if(mine.caught.length!==r.caught.length)
        mine.caught=mine.caught.filter(id=>r.caught.includes(id)||visit.holding?.(id));
      if(r.seconds)return;
      for(const g of friends)if(g.wing===me.wing&&!r.caught.includes(g.id)&&
        Math.abs((g.y||0)-(me.y||0))<1.1&&Math.hypot(g.x-me.x,g.z-me.z)<2)
          mine.caught=[...mine.caught,g.id];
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
  function end(){guest=false;mine=null;score=0;win='';last=0}
  return {start,state,packet,step,snap,end};
}
