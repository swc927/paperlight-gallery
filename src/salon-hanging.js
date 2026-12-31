// OpenSea collection ranks, 31 Dec 2026. Each entry was checked against
// the visible rank, canonical token link, collection and 10,000 supply.
// This table never supplies or authorises an image.
export const ranks=Object.freeze({
  258:5614,316:2512,331:5229,720:2020,955:5301,975:3942,1081:163,
  1154:9054,1199:6334,1233:2586,1317:5987,1391:8948,1398:264,1587:6415,
  1596:2068,1663:1950,1664:1236,1700:7121,1768:4893,1848:7282,1981:3170,
  2353:5290,2403:2911,2559:187,2815:2762,2966:4368,3020:9001,3035:4522,
  3385:7118,3488:6087,3563:5411,3765:5410,3980:8298,4221:1175,4261:1280,
  4304:4443,4355:3036,4386:2761,4632:1177,4653:3792,4704:3868,4733:289,
  4843:5132,4900:9100,5215:3207,5252:7311,5441:4939,5506:2902,5580:8008,
  5798:6013,5801:5552,5912:3569,5922:4789,6020:353,6044:8774,6758:2073,
  6834:3779,6976:457,7059:3836,7161:7654,7195:8225,7216:4012,7261:3601,
  7515:649,7643:4807,7737:304,7900:4364,7927:4913,7952:5968,8049:6366,
  8369:3538,8387:4349,8515:2580,8524:9782,8574:3457,8587:3840,8673:4523,
  8734:92,8869:5562,9007:5219,9220:3576,9221:2787,9372:7087,9432:6552,
  9510:5979,9546:2085,9625:7579,9699:5370,9728:4883,9814:2623,525:9595,
  3606:9830,9483:2664,
});
export const rankOf=n=>Object.hasOwn(ranks,n)?ranks[n]:null;
export function salonHanging(bears,entries,face){
  // Keep each curator portrait at its own address while its neighbour
  // is booked. Never hang the same number as a paid print twice.
  const order=[0,1,5,2,4,3],used=new Set(entries.map(e=>e.number));
  const ranked=bears.filter(b=>rankOf(b.number)).sort((a,b)=>rankOf(a.number)-rankOf(b.number));
  const display=Array(6);
  for(const e of entries)if(e.slot>=0&&e.slot<6)display[e.slot]=e;
  for(const [i,slot] of order.entries()){
    const b=ranked[i];
    if(display[slot]||!b||used.has(b.number))continue;
    used.add(b.number);
    display[slot]={id:'house-'+b.number,number:b.number,house:true,image:face(b.i),slot};
  }
  for(const slot of order){
    if(display[slot])continue;
    const b=ranked.find(b=>!used.has(b.number));
    if(!b)continue;
    used.add(b.number);
    display[slot]={id:'house-'+b.number,number:b.number,house:true,image:face(b.i),slot};
  }
  return display;
}
