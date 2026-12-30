// A locally typeset number plate for a verified arrival. No photograph, metadata
// or character asset comes into the game from a marketplace or the photo viewer.
const enamel=['#236761','#8d3946','#244c7c','#673973','#935532','#426040'];
export function arrivalPlate(number){
  if(typeof number!=='string'||!/^(0|[1-9]\d{0,3}|10000)$/.test(number))throw Error('Expected a collector number');
  const n=Number(number),color=enamel[(n+Math.floor(n/11))%enamel.length];
  // Each panel has a pair of engraved fronds and a scalloped seal. Reuse the
  // same vector art for the thumbnail, 3D frame, catalogue and zoom view.
  const leaves=Array.from({length:9},(_,i)=>{
    const angle=i*8.5-30,k=1-i*.033;
    return `<g transform="rotate(${angle}) translate(-197 0) scale(${k})">
      <path d="M0 0Q-38 -9 -28 -42Q-4 -35 0 0M0 0Q27 -1 23 -36Q0 -26 0 0" fill="url(#foil)"/>
      <path d="M0 0L-22 -33M0 0L18 -28" stroke="${color}" fill="none"/></g>`;
  }).join('');
  const spokes=Array.from({length:24},(_,i)=>
    `<ellipse rx="25" ry="70" transform="rotate(${i*15+n%15}) translate(0 -101)"/>`).join('');
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="720" height="720" viewBox="-260 -260 520 520">
    <defs>
      <radialGradient id="field" cx=".46" cy=".35" r=".73"><stop stop-color="${color}"/><stop offset="1" stop-color="#191423"/></radialGradient>
      <linearGradient id="foil" x1="0" y1="0" x2=".94" y2=".75"><stop stop-color="#ffeabc"/><stop offset=".38" stop-color="#c18b45"/><stop offset=".72" stop-color="#fff4c4"/><stop offset="1" stop-color="#ce884d"/></linearGradient>
    </defs>
    <path fill="url(#field)" d="M-260 -260H260V260H-260Z"/>
    <g fill="none" stroke="url(#foil)">
      <rect x="-245" y="-245" width="490" height="490" rx="12" stroke-width="3"/>
      <rect x="-238" y="-238" width="476" height="476" rx="9"/>
      <circle r="175" stroke-dasharray="1 5" stroke-width="4"/>
      <circle r="147" stroke-width="1.5"/>
      <g opacity=".62">${spokes}</g><circle r="133" fill="url(#field)" stroke-width="2"/>
      <path d="M-120 0H120M-68 -70H68M-68 70H68" opacity=".38"/>
    </g>
    <g>${leaves}</g><g transform="scale(-1 1)">${leaves}</g>
    <g text-anchor="middle" font-family="Arial,sans-serif" font-weight="bold" fill="#ffe8bd">
      <text y="-194" font-size="18" letter-spacing="5">PAPERLIGHT</text>
      <text y="-44" font-size="14" letter-spacing="3">COLLECTION</text>
      <rect x="-121" y="-24" width="242" height="51" fill="#241725" opacity=".38" rx="6"/>
      <text y="24" font-family="Georgia,serif" fill="#fff3cc" font-size="${number.length===5?60:72}">#${number}</text>
      <text y="59" font-size="13" letter-spacing="3">PHANTABEAR</text>
      <text y="208" font-size="19" letter-spacing="4">ARRIVAL</text>
    </g>
  </svg>`;
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
