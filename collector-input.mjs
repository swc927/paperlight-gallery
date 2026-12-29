// Optional private exhibit. Accept a local manifest or recover it from a
// previously packed game. Never evaluate the HTML or load external URLs.
export function collectorInput(raw){
  if(!raw)return null;
  const source=raw.match(/<script type="application\/json" id="prints">([^<]+)<\/script>/)?.[1]??raw;
  const data=JSON.parse(source);
  function clean(s,n=85){
    if(typeof s!=='string'||!s.trim()||s.length>n||/[\x00-\x1f]/.test(s))throw Error('Invalid print label');
    return s.trim();
  }
  if(!Array.isArray(data?.items)||data.items.length<1||data.items.length>180)throw Error('Supply 1–180 prints');
  const ids=new Set();
  const items=data.items.map(row=>{
    const {image}=row,number=clean(row.number,78);
    if(!/^\d+$/.test(number)||ids.has(number))throw Error('Expected unique numeric print IDs');
    ids.add(number);
    if(typeof image!=='string'||image.length>9000000||!/^data:image\/(avif|webp|png|jpeg);base64,[\w+/]+={0,2}$/.test(image))throw Error('Expected an embedded still');
    const pairs=Object.entries(row.traits??{});
    if(pairs.length>20)throw Error('Too many print details');
    const traits=Object.fromEntries(pairs.map(([key,value])=>[clean(key,30),clean(value)]));
    return {number,title:clean(row.title),traits,image};
  });
  return {label:clean(data.label,32),series:clean(data.series,40),items};
}
export const packPrints=data=>JSON.stringify(data).replaceAll('<','\\u003c');
