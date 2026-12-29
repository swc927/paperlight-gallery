// These are original characters. The catalogue contributes a reference
// number only. No print pixels, names or clothing descriptions enter the rig.
const names=[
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
const fur=[0xe7a466,0xbfe6ec,0xffc0b6,0x976452,0xf8d99e,0xbba7ef,0x92cfae,0xf6edde,0xdf8154,0x9096c9,0xf2a3cc,0xc9ad95];
const cloth=[
  [0xa62e43,0xffcc74],[0x2866ac,0xffac57],[0x146f72,0xffe891],
  [0x593985,0xf8a2b3],[0xec9854,0x253e61],[0x24344d,0xdbac61],
  [0xb64f77,0x91e5cd],[0x366552,0xffcc76],[0xdee6ed,0x375482],
  [0x558ec0,0xffdfc8],[0x7e4270,0xefd595],[0x8d4a34,0x93d7c7]
];
const eyes=[0x564038,0x187e89,0x4f6bb3,0x7c548d,0xa96a31,0x397960];
const hats=['Beret','Pom beanie','Flower crown','Baseball cap','Top hat','Aviator goggles','Paper boat','Straw boater'];
const coats=['Artist smock','Varsity jacket','Sailor suit','Duffel coat','Festival poncho','Waistcoat'];
const props=['Brush satchel','Camera','Rolled map','Travel pack','Sketchbook','Violin case'];

export function companions(numbers=[]){
  const keys=numbers.length?numbers:names.map((_,i)=>String(i+1));
  return keys.map((number,i)=>{
    const group=Math.floor(i/6),seed=1+i*67;
    const outfit=(i+group)%6,hat=(outfit+group)%8,prop=(outfit+Math.floor(group/8)+group*3)%6;
    const [coat,accent]=cloth[(i+group*3)%cloth.length];
    return {i,number,name:names[i%names.length]+(i>=names.length?' II':''),seed,
      fur:fur[(i+group*7)%fur.length],coat,accent,iris:eyes[(i*5+group)%6],hat,outfit,prop,
      style:[hats[hat],coats[outfit],props[prop]],pitch:.96+(i*11%13)*.008};
  });
}
export function lookup(bear,q){
  const words=[bear.name,'#'+bear.number,...bear.style].join(' ').toLowerCase();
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
