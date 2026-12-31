import {traitLabels} from './language.js';
import {collectionLook} from './collection-look.js';

const originalNames=[
  'Maple','Pip','Beryl','Taro','Clover','Nori',
  'Juno','Lychee','Teddy','Nico','Waffle','Poppy',
  'Alba','Finn','Clove','Yuzu','Ollie','Ruby',
  'Pico','Kiko','Fable','Dot','Peony','Acorn',
  'Plum','Tofu','Biscuit','Sage','Pesto','Milk',
  'Rio','Bonnie','Willow','Echo','Mochi','Lumi',
  'Basil','Kumo','Chai','Cocoa','Juniper','Mint',
  'Lemon','Dusk','Fig','Miso','Fern','Penny',
  'Arlo','Sunny','Blu','Hazel','Silk','Olive',
  'Moss','Pickle','Iris','Chive','Oat','Gabi',
  'Kiri','Lulu','Momo','Jelly','Rumi','Toast',
  'Fennel','Lotus','Opal','Oren','Mimi','Bao',
  'Zuzu','Kaya','Pearl','Bean','Tilly','Dew',
  'Koi','Hana','Bram','Soba','Pebble','Sky',
  'Teal','Mango','Ember','Crumb','Ivy','Sesame'
];
const names=[...originalNames,'Copper','Wasabi','Indigo'];
const fur=[0xe85399,0x9573e4,0xff853c,0xffca2f,0xefede5,0x76b69a,0x2a2e3c,0x83d9ed,0xcf7155,0x7f8ea8,0xc27deb,0x255a55];
const cloth=[
  [0x192034,0xff915c],[0x15768d,0x73efde],[0x192858,0xffc544],
  [0xab303d,0xeee8d4],[0x2d409a,0xff7594],[0x166454,0xade17b],
  [0x383348,0xff7ca8],[0xed7043,0xffdb61],[0xe3dfdb,0x292e55],
  [0x4d3982,0x96e6ef],[0x1f3141,0x65b4ff],[0x912849,0xeabd7f]
];
const eyes=[0xffa34a,0x51fae0,0xffce46,0xff7894,0x79e7ff,0xcb93ff];
const hats=['Panel cap','Ribbed beanie','Bucket hat','Trail hat','Top hat','Western hat'];
const coats=['Varsity jacket','Hoodie','Field jacket','Denim','Sweater','Suit'];
const props=['Duffel','Satchel','Music case','Backpack','Tote','Sling'];
const paints=new Map(Object.entries({
  'PINK':0xff83ac,'DARK GREEN':0x12705a,'YELLOW':0xffc733,'WHITE':0xf5f3ea,
  'MAGENTA':0xf0469e,'PURPLE':0x9164db,'ORANGE':0xf67b25,'BLACK':0x232333,
  'DEEP PURPLE':0x583a97,'NAVY':0x233976,'FOREST':0x278360,'BEIGE':0xe7c79a,
  'LIGHT BLUE':0x87d8fe,'GREEN':0x54c559,'LIGHT GREY':0xb3bac7,'NATURAL':0xc58352,
  'DARK GREY':0x535463,'BONE':0xe8deca
}));
const family=(text,rules,fallback)=>{
  const index=rules.findIndex(r=>r.test(text));
  return index<0?fallback:index;
};
const hatTypes=[/CAP/,/BEANIE/,/BUCKET/,/BOONIE|FESTIVAL/,/TOP HAT/,/WESTERN/];
const coatTypes=[/SOUVENIR|MA-1/,/HOODIE|ZIP THROUGH/,/COACH|M65/,/DENIM/,/SWEATER|JERSEY/,/SUIT|UNIFORM/];
const bagTypes=[/DUFFEL/,/SHOULDER/,/GIG/,/PACK/,/TOTE/,/GUARDER|BAG/];
const lighting=[[/COPPER/,0xff9044],[/GOLD|YELLOW/,0xffcf42],[/BLUE|NAVY/,0x63caff],
  [/RED|MAGENTA|PINK/,0xff608e],[/GREEN/,0x72ffba],[/WHITE/,0xd4f8ff]];

// Keep the original family mapping for editions without a complete look.
export function companions(numbers=[],wardrobe=[],slots=[]){
  const keys=numbers.length?numbers:originalNames.map((_,i)=>String(i+1));
  return keys.map((number,i)=>{
    const original=slots[i]??i,group=Math.floor(original/6),seed=1+original*67;
    const t=wardrobe[i]||{};
    const outfit=family(t.Clothes,coatTypes,i%6);
    const hat=family(t.Head,hatTypes,(i+group)%6);
    const prop=family(t.Bag,bagTypes,(i+group*2+Math.floor(group/6))%6);
    const [coat,accent]=cloth[(i+group*3)%cloth.length];
    const cap=/WHITE/.test(t.Head)?0xf6f2df:/BROWN/.test(t.Head)?0x915234:
      /BLACK| BK$/.test(t.Head)?0x202035:/ KH$/.test(t.Head)?0xc8af81:coat;
    const iris=lighting.find(([rule])=>rule.test(t.Glasses))?.[1]??eyes[(i*5+group)%6];
    return {i,number,name:names[original%names.length]+(original>=names.length?' II':''),seed,
      fur:paints.get(t.Skin)??fur[(i+group*7)%fur.length],coat,accent,iris,hat,outfit,prop,cap,
      style:[hats[hat],coats[outfit],props[prop]],pitch:.96+(original*11%13)*.008,...collectionLook(t)};
  });
}
export function lookup(bear,q){
  const words=[bear.name,'#'+bear.number,...bear.style,...Object.values(bear.traits??{}),traitLabels(bear.traits)].join(' ').toLowerCase();
  return q.trim().toLowerCase().split(/\s+/).every(part=>/^#\d+$/.test(part)?part==='#'+bear.number:words.includes(part));
}
export function party(count,first=0){
  return Array.from({length:6},(_,i)=>(first+i)%count);
}
// Keep a visitor and their chosen partner in different speaking roles.
export function assign(members,current,id,guest=false){
  const next=members.slice();
  let slot=next.indexOf(id);
  if(slot<0){
    // A new guest prefers their own voice. Resolve a collision by
    // rotating through the other five roles as the roster advances.
    const voice=id%6;
    slot=guest?(voice===current?(current+1+Math.floor(id/6)%5)%6:voice):current;
    next[slot]=id;
  }
  return {members:next,player:guest?current:slot,slot};
}
