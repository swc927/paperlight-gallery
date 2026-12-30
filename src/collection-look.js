import {outfitPalette} from './collection-outfit.js';

// The head, muzzle and nose are separate paints. Several near neighbours,
// especially Pale and White, have completely different nose colours.
const skin=new Map(Object.entries({
  MAGENTA:[0xfd1ab0,0xffbde9,0xfd1ab0],PURPLE:[0xb70afb,0xf18dff,0xb70afb],
  ORANGE:[0xff8d22,0xffd99b,0xff8d22],YELLOW:[0xfbba0c,0xfff7df,0x4f3e2e],
  WHITE:[0xffffff,0xdddcdc,0x949494],FOREST:[0x46862c,0xd1e8c8,0x224e10],
  BEIGE:[0xffecc4,0xfbf7ef,0x2c2c2c],BLACK:[0x2c2c2c,0xcfcfcf,0x181312],
  PINK:[0xff759a,0xffb2c7,0xff759a],'DARK GREEN':[0x2c5330,0xba9471,0x4e3729],
  'DEEP PURPLE':[0x6000a3,0xbf87e5,0x6000a3],'LIGHT BLUE':[0x73bbe8,0xdbf1fe,0xdf009b],
  NAVY:[0x122281,0x6c76ad,0xff7400],GREEN:[0x396c53,0xbcd0c6,0x274838],
  'LIGHT GREY':[0x595959,0xeff2f4,0x595959],NATURAL:[0xffecba,0xf7f5f1,0x3072b7],
  'DARK GREY':[0x545353,0xd5d4d4,0x3a3a3a],BONE:[0xfff81e,0xfee9dc,0xfc6b0d],
  PALE:[0xffffff,0xc7c7c7,0x991c1b]
}));
const optics=new Map(Object.entries({
  COPPER:[0xe77708,0xfff3a2],NAVY:[0x007ae2,0xfed01d],YELLOW:[0xbd9000,0x00e9ff],
  RED:[0xb00020,0x141414],PINK:[0xc20c8e,0x9e9d9e],'BLUE GOLD':[0x18458c,0xfec114],
  GOLD:[0xd39900,0x060606],BLUE:[0x062982,0xdb9a3d],'GLOW GREEN':[0x16dc00,0xfea0eb],
  WHITE:[0xdcdada,0xc4c2be],'DOUBLE GOLD':[0xff9c0b,0xfed66b],'DEEP BLUE':[0x030b65,0x2a2b2b],
  'MAGIC GOLD':[0xbe9600,0x553667],MAGENTA:[0x9a0058,0xffcae7],'DARK BLUE':[0x0b1c3a,0x2d2d2d]
}));
const title=s=>s.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase()).replaceAll('Phantaci','PHANTACi').replaceAll('Phc','PHC');
export function collectionLook(t){
  const colors=skin.get(t.Skin),glass=optics.get(typeof t.Glasses==='string'?t.Glasses.replace(/ GLASSES$/,''):'');
  // The optional collection is user input. Only plain wardrobe labels can
  // enter the album and a partial record uses the original companion rig.
  const keys=['Skin','Glasses','Clothes','Head','Bag','Accessories','Necklace'];
  if(!colors||!glass||!keys.every(k=>typeof t[k]==='string'&&/^[A-Za-z0-9 -]{1,60}$/.test(t[k])))return null;
  const traits=Object.fromEntries(keys.map(k=>[k,t[k]]));
  const [fur,muzzle,nose]=colors,[frame,lens]=glass,[coat,accent]=outfitPalette(t);
  return {traits,fur,muzzle,nose,frame,lens,coat,accent,
    style:[title(t.Head),title(t.Clothes),title(t.Bag)]};
}
