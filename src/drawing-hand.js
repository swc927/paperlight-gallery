// A right-handed tripod grip. The origin is the graphite contact point.
// Coordinates are in thousandths of the shorter paper edge, including the
// pencil, so the artist's grip stays put while changing paper orientation.
const curves=new Map();
function curve(d){
  if(!curves.has(d))curves.set(d,new Path2D(d));
  return curves.get(d);
}
export function drawHand(ctx,x,y,size,{angle=0,lift=0,pressure=.65,color=null,time=0}={}){
  const c=ctx,ink='#542e42',crease='#ab5e5d';
  const load=Math.max(0,Math.min(1,pressure))*(1-lift);
  const breathe=Math.sin(time*2.31),roll=.004*breathe+.012*lift-.009*load;
  function shape(d,paint,outline,width=2.15){
    const p=curve(d);
    if(paint){c.fillStyle=paint;c.fill(p)}
    if(outline){c.lineWidth=width;c.strokeStyle=outline;c.stroke(p)}
  }
  const line=(d,col=crease,w=1.3)=>shape(d,null,col,w);
  function wash(x,y,X,Y,...cols){
    const g=c.createLinearGradient(x,y,X,Y);
    cols.forEach((col,i)=>g.addColorStop(i/(cols.length-1),col));
    return g;
  }
  function shade(x,y,w,h,color){
    c.save();c.translate(x,y);c.scale(w,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color);g.addColorStop(1,'rgba(59,21,34,0)');
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  function swivel(x,y,a){
    c.translate(x,y);c.rotate(a);c.translate(-x,-y);
  }
  c.save();
  c.translate(x,y);c.scale(size/1000,size/1000);
  c.lineJoin=c.lineCap='round';
  c.rotate(-.325+angle+roll);

  // The tip touches the page but the upper part of the shaft is elevated.
  c.save();
  c.translate(8*lift,12*lift);c.globalAlpha*=1-.58*lift;
  c.rotate(.275);
  shape('M0 0L150 -14L230 -17L230 13L150 15Z',wash(0,0,220,0,'#46263591','#4f2d4646','#542c3d00'));
  c.restore();
  shade(1.1,1.8,10+load*3,5,load>.12?'#3815268c':'#391a240e');
  c.save();
  c.translate(6+lift*12,16+lift*14);
  c.globalAlpha*=1-.45*lift;
  shade(211,136,169,156,'#53233192');
  shade(148,83,95,98,'#52222a74');
  shade(83,23,46,56,'#44152b57');
  shade(153,161,75,77,'#5b2d3874');
  shade(256,248,183,145,'#36213592');
  c.restore();

  // The wrist rotates about the finger pads. The shaft pivots separately
  // about its tip. That permits small changes of pressure without tip drift.
  c.save();swivel(94,1,-roll*.65+.023*lift-.13*angle);
  const skin=wash(202,-34,188,225,'#fff0d8','#ffdac1','#f9c3b5');

  // Last three fingers curl into the palm, supporting the barrel from below.
  c.save();c.translate(-22,3);
  shape('M270 119Q275 164 247 194C232 211 181 205 153 183C138 172 130 158 131 143Q132 120 164 118L217 85Z',
    wash(160,136,136,178,'#ab565b','#ec9989','#ffc7a9'),ink);
  shape('M136 156Q150 180 189 183L212 165Q196 190 173 193Q146 184 136 156','#d57e74');
  c.translate(5,-3);
  shape('M213 98Q198 156 179 170C160 178 132 156 119 139Q102 119 100 86C101 62 118 51 150 48L207 62Z',
    wash(130,83,106,142,'#e18179','#ffccaf','#f2a492'),ink);
  shape('M117 131Q127 145 149 140L173 127L168 168Q138 161 117 131','#bd6567');
  line('M130 145Q138 148 148 144M133 150L142 151');
  c.translate(11,-2);
  shape('M203 44Q154 115 136 125Q119 129 101 113C87 98 78 73 70 51Q55 41 56 23C56 7 68 -6 87 -7Q111 -8 127 12L170 18Z',
    wash(100,-8,68,89,'#c66b6a','#ffe3c4','#f2a492'),ink);
  shape('M57 23Q64 10 86 13L111 62L143 117L131 124Q111 124 103 110Q86 87 78 51Q66 43 62 39Q78 44 81 32L79 18Q66 16 57 23','#d98479');
  shape('M60 21Q61 9 73 7Q62 14 60 21','#fff0d4');
  line('M71 51Q74 53 83 49M76 57L80 56');

  c.restore();
  shape('M90 -12Q108 -40 163 -46Q206 -28 213 28L133 88L106 19Z',wash(120,-34,148,58,'#bc665f','#e39078','#f5b793'),ink);
  line('M106 -1Q126 -18 149 -11M113 1Q130 -13 147 -7','#7d3848');

  // Dorsum, bent index and wrist. The side planes have a clean cel break.
  const hand='M172 245C167 205 158 180 145 155C136 141 130 118 131 93L138 49Q158 37 156 28Q154 20 149 11Q140 -4 132 -6C124 -9 114 -2 105 -1C99 0 94 1 88 1C77 1 69 -5 69 -18C70 -30 79 -42 89 -51Q98 -62 114 -68Q135 -76 152 -79C161 -79 169 -79 178 -72L199 -60Q204 -58 210 -52L244 -14Q256 -6 260 8Q262 12 270 18Q275 23 278 34Q281 42 288 48Q296 54 297 63L301 75Q312 84 313 102C319 123 312 143 308 163L302 192L309 234Z';
  shape(hand,skin,ink,2.55);
  c.save();c.clip(curve(hand));
  shape('M134 33L158 18Q173 11 179 -6Q198 27 231 64Q210 59 185 52C182 64 189 72 202 94L166 104L146 142L81 109Z','#ee9889');
  shape('M93 -13Q107 -31 111 -42Q113 -48 118 -49L146 -48Q152 -48 158 -43L187 -8L200 17L154 36L116 -17L75 4Z','#f5ac94');
  shape('M84 -42Q109 -57 126 -58L148 -58Q124 -52 113 -49Q108 -46 100 -39L82 -30Z','#ffeeda');
  shape('M109 -65Q138 -76 155 -76Q169 -78 175 -71L199 -57L168 -65Q154 -70 144 -69L116 -63Z','#fff8e8');
  shape('M175 -58L203 -48L234 -15L253 -6L271 29Q253 13 246 14L229 1L217 -23Z','#fff0db');
  shape('M311 85C305 86 300 99 294 117L281 127L275 137Q276 121 271 112L263 142Q250 176 226 190L190 197L156 184L174 287L363 260L341 59Z','#eb9f90');
  shape('M252 167Q284 158 302 126L320 96L325 159L301 223L164 258L162 207Z','#cf7779');
  shape('M255 213Q275 183 306 157L302 173L280 213L256 247Z','#f8b49c');
  shape('M128 -8L244 -13L270 6L249 14L181 26L144 22Q134 13 128 -8','#6a263a55');
  c.restore();

  shape('M167 -17Q149 -44 132 -40L121 -34Q131 -38 140 -34L150 -27Q164 -12 168 -7Z','#d57a72');
  line('M171 5Q158 -29 137 -30Q121 -31 112 -18',ink,1.8);
  line('M172 -14L158 -31M132 -25Q143 -25 148 -19M110 -52L117 -56M105 -54Q108 -59 113 -60M155 -68Q162 -65 166 -62M156 -63L162 -61M244 -7L251 -1M266 21L271 28M285 52L289 58M304 86L306 92','#c4786e',1.2);
  shape('M207 35L245 43L267 69Q248 50 234 49Z M247 71L262 85L270 101Q257 86 247 71','#ecac96');
  shape('M250 16Q263 14 272 29L277 42L258 30Z M271 47Q288 45 293 66Z M290 75Q302 76 304 90Z','#fff2d9');
  line('M251 21Q256 20 262 25M275 53Q281 53 284 57','#ffd1bd',1.6);
  // Index nail
  shape('M73 -17Q74 -31 88 -40Q97 -42 104 -35Q103 -27 91 -15Q82 -9 73 -17Z',
    wash(93,-33,101,-13,'#fff5de','#ffbea6','#ec9989'),'#c77065',1.3);
  shape('M74 -18Q76 -28 84 -35L82 -27L79 -16Z','#fff2de');
  line('M90 -37L95 -37','#fff6e7',1.8);

  // Indigo sleeve and ribbed turned-back cuff. The forearm continues out
  // of frame when the contact point reaches the far corner of the paper.
  c.save();swivel(251,215,.057*lift+.016*Math.sin(time*2.1-.8)-angle*.2);
  shape('M158 270L350 214L384 229L390 265L387 275C412 306 442 355 446 397L787 1810L445 1822L196 438Q184 414 188 387L169 356L170 330Q151 312 158 270Z',
    wash(169,260,383,272,'#575784','#33395d','#242544'),'#26213d',3);
  shape('M176 268L352 224L376 237L345 276L364 282Q315 322 222 313L288 318L224 335L191 330Q181 328 176 310Z','#1e203e');
  shape('M171 281L201 306Q256 337 275 354Q209 328 190 335L199 388L175 345Z','#7174a0');
  shape('M172 313L246 379Q223 365 190 353L215 385L203 384L192 404L188 389L178 352Z M199 431L204 407L226 461L219 479L252 555L225 500Z','#70719d');
  shape('M411 313L408 330L401 319Q377 309 365 311L394 317L421 346Z M255 377L234 355L193 346Z M222 389Q250 407 263 439L237 412L235 431Z','#252445');
  line('M198 380L195 402M207 446Q237 509 245 592','#333657',1.6);
  const cuff='M176 207C205 200 286 164 315 157Q330 154 339 165L371 233Q376 246 365 252C334 276 208 316 174 311Q159 311 157 297L146 235Q144 211 176 207Z';
  shape(cuff,wash(152,244,339,182,'#656897','#464c79','#31365c','#41446c'),'#25213a',3);
  c.save();c.clip(curve(cuff));
  shape('M164 212C213 220 327 155 333 164L343 185Q321 188 305 206Q267 216 255 216Q198 229 152 225Z','#313254');
  shape('M164 226L186 231L202 291L180 298Z','#9292bc55');

  for(let k=0;k<44;k++){
    const dx=143+4.65*k;
    c.beginPath();c.moveTo(dx,233-(dx-152)*.36);c.lineTo(dx+8+(dx-147)*.135,319-(dx-152)*.36);
    c.strokeStyle='#15183e39';c.lineWidth=1.1;c.stroke();
  }
  line('M156 282C186 290 332 249 365 222','#f9d692',3.5);
  line('M157 290C188 299 335 258 369 229','#e3a567',1.7);
  line('M157 295Q158 307 179 307L198 304','#9594bc',2.2);
  c.restore();
  // A small folded-crane embroidery, borrowed from the gallery mark.
  shape('M198 236L223 241L255 217L231 246L248 248L228 252L218 266L215 247Z','#f8c474','#382c49',1.6);
  shape('M223 241L255 217L228 248Z M198 236L223 241L216 245Z','#ffefc2');
  shape('M218 266L224 244L228 252Z','#dc7755');
  c.restore();
  c.restore();

  // One continuous hexagonal pencil runs underneath the thumb.
  const lacquer=color||'#334774';
  shape('M0 0L42 -10L345 -10Q349 -10 349 -7V7Q349 10 345 10H42Z',lacquer,'#34253a',2);
  shape('M43 -9H341V-4H43Z','#ffffff4a');
  shape('M42 4H343V9H42Z','#25132466');
  line('M45 -5H307','#fff1d56b',1);
  line('M178 4H309','#27213c44',1);
  const gold=wash(0,-10,0,10,'#a75b39','#fff5c4','#f1b567','#88442e');
  shape('M307 -9H310V9H307Z M314 -9H327V9H314Z',gold);
  shape('M327 -9H344Q348 -9 348 -5V6Q348 9 344 9H327Z','#24243d');
  shape('M327 -7H344L346 -4H327Z','#636986');
  shape('M329 -9H331V9H329Z',gold);
  shape('M276 0L280 -3L284 0L280 3Z M201 0L205 -3L209 0L205 3Z','#ffdc86');
  line('M211 0H274','#e9bd7c',1.05);
  if(!color)line('M287 -2Q289 -5 292 -3Q295 -1 288 3H294M298 -3H301Q306 -1 301 0Q306 2 301 3H298Z M298 0H301','#ffdb87',1.25);
  // Exposed cedar, facet cuts, lead.
  shape('M0 0L42 -9Q38 -6 45 -3Q41 0 44 4Q37 6 42 9Z','#f1b376');
  shape('M10 -2L42 -9Q38 -6 45 -3L11 0Z','#ffebbf');
  shape('M11 2L44 4Q37 6 42 9Z','#ae6052');
  line('M22 -1L36 -2M17 1L28 2','#c18056',.9);
  shape('M0 0L12 -2.8L14 -.3L12 2.8Z',color||'#282437');
  line('M4 -.7L11 -2','#ffffff9a',1);
  shape('M92 -9H142L159 8H73Z','#45192b67');

  // Opposing thumb with a foreshortened nail, a skin fold at each joint,
  // and a firmer pad at the barrel as the stroke becomes heavier.
  c.save();swivel(94,0,-roll*.65+.023*lift-.13*angle);
  shape('M171 198Q166 172 144 155Q121 135 102 88Q98 61 84 35C73 20 73 2 83 -7Q98 -21 114 -14Q133 -6 140 21L151 49C158 62 186 69 198 89Q228 121 217 160Q205 190 177 203Z',
    wash(172,1,106,90,'#ffefdb','#ffdbbe','#ffc9b1'));
  shape('M146 157Q119 127 102 88L84 35Q75 24 78 6C89 35 99 31 107 60L119 76C135 96 131 125 166 124L175 139Q193 159 218 144Q218 176 172 192Z','#f2a28f');
  shape('M124 8C132 33 139 48 149 57Q164 69 180 76Q196 83 204 105Q181 89 164 88Q155 81 144 79L125 45Z','#fff1d6');
  line('M165 180C162 168 153 165 139 150Q117 132 102 88Q96 59 84 35C73 20 73 2 83 -7Q98 -21 114 -14Q133 -6 140 21L151 49Q160 64 183 74Q193 79 202 93',ink,2.6);
  line('M141 47Q139 56 124 62M136 58L130 64M149 55L145 61M184 94Q191 99 193 103','#bd746b',1.3);
  c.save();swivel(119,29,.025*(load-.5));
  shape('M83 3Q86 -10 101 -11Q112 -12 121 1L128 17Q130 25 119 32Q110 38 101 33C92 25 87 13 83 3Z',
    wash(113,-10,90,30,'#fff0dc','#ffbcb1','#e79189'),'#b96662',1.5);
  shape('M85 4Q89 -8 102 -9L111 -5Q95 -3 88 10Z','#fff1dc');
  shape('M102 32Q107 28 116 29L124 26Q118 36 102 32','#ffd0bc');
  line('M111 -1Q118 4 121 16M119 19L119 21','#fff9e7',2.7);
  c.restore();c.restore();c.restore();
}
