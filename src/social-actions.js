// The wire format only carries a choice from the gallery. Never accept an
// asset URL, a private recording, mesh names, or a player-specified transform.
export const tools={
  PAINTBRUSH:'paint','PLAYING CARDS':'cards','JOKER CARD':'cards',
  HAMBURGER:'burger',SKATEBOARD:'skate',BOOMBOX:'radio',TEAPOT:'tea',
  MICROPHONE:'mic',BASKETBALL:'ball',CASH:'money','MONEY GUN':'money',
  'GOLD INGOT':'gold','PHANTACi BOTTLE':'toast',WINE:'toast','ICE CREAM':'ice',
  WHIP:'spin',NUNCHUCKS:'spin'
};
export const durations={appraise:4.2,paint:6,cards:4,burger:4,skate:22,radio:6,tea:5,bag:4,necklace:4,
  mic:5,ball:4,money:4,gold:4,toast:4,ice:4,spin:4};
export const handheld=bear=>tools[bear?.traits?.Accessories]||'';
export const needsPartner=k=>['paint','burger','tea','ice','ball'].includes(k);
export const canPerform=(bear,k)=>!!bear?.traits&&(handheld(bear)===k||k==='bag'||k==='necklace'||k==='appraise');
export function propPose(input){
  if(!input||typeof input!=='object'||Array.isArray(input))return null;
  const {kind,target,variant,seq}=input;
  if(typeof kind!=='string'||!Object.hasOwn(durations,kind)||
     !Number.isInteger(target)||target< -1||target>=180||
     !Number.isInteger(variant)||variant<0||variant>(kind==='radio'?2:3)||
     !Number.isInteger(seq)||seq<0||seq>65535)return null;
  // Frame index only. A full 180-bear cast can have 36 more arrival cards.
  if(kind==='appraise'){
    const {frame}=input;
    return target===-1&&Number.isInteger(frame)&&frame>=0&&frame<216?
      {kind,target,variant,seq,frame}:null;
  }
  if(needsPartner(kind)&&target===-1)return null;
  return {kind,target,variant,seq};
}
