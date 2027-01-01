// Original square prints for the fan exhibit, indexed by studio release.
// Work in one 640-unit square so the same plate can be printed or downsampled.
const catalogue=[
  ['周杰倫',2000,'#edd39f','#b66540','#211a22'],
  ['范特西',2001,'#370f42','#de3253','#ffe9c0'],
  ['八度空間',2002,'#101e49','#158e9f','#ccffed'],
  ['葉惠美',2003,'#f5e7c8','#c88f74','#542832'],
  ['七里香',2004,'#144b53','#82a66a','#fff5cf'],
  ['十一月的蕭邦',2005,'#311832','#964638','#ffdf9c'],
  ['依然范特西',2006,'#e8ce95','#a47845','#251f2a'],
  ['我很忙',2007,'#6b2223','#f99f43','#fff0bd'],
  ['魔杰座',2008,'#171334','#4c408b','#f8da9a'],
  ['跨時代',2010,'#102b39','#497972','#ffe5a3'],
  ['驚嘆號',2011,'#f3deac','#f19e49','#172e46'],
  ['十二新作',2012,'#171818','#63635e','#fdf3d6'],
  ['唉呦不錯哦',2014,'#ffc3b6','#ec668e','#4d203e'],
  ['周杰倫的床邊故事',2016,'#0e1d44','#614687','#fff3cc'],
  ['最偉大的作品',2022,'#112f34','#377e72','#fff1bc'],
  ['太陽之子',2026,'#26132c','#b03532','#ffe3a1']
];

export function drawSleeve(ctx,index){
  const [title,year,sky,base,ink]=catalogue[index];
  const turn=Math.PI*2,ivory='#fff1cd',gold='#eeb356',red='#bc2c34',night='#201827';
  ctx.save();
  ctx.lineCap='butt';ctx.lineJoin='miter';ctx.textAlign='center';
  ctx.beginPath();ctx.rect(0,0,640,640);ctx.clip();
  function place(x,y,a,fn){
    ctx.save();ctx.translate(x,y);ctx.rotate(a);fn();ctx.restore();
  }
  function rect(x,y,w,h,color){
    ctx.fillStyle=color;ctx.fillRect(x,y,w,h);
  }
  function paint(p,color,width=0){
    if(width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(p)}
    else{ctx.fillStyle=color;ctx.fill(p)}
  }
  function path(d,color,w){paint(new Path2D(d),color,w)}
  function oval(x,y,w,h,color,stroke){
    const p=new Path2D();p.ellipse(x,y,w,h,0,0,turn);paint(p,color,stroke);
  }
  function disc(x,y,r,color,w){oval(x,y,r,r,color,w)}
  function sweep(x,y,n,fn){
    for(let j=0;j<n;j++)place(x,y,j*turn/n,()=>fn(j));
  }
  function fade(a,b,y=130,z=640){
    const g=ctx.createLinearGradient(0,y,0,z);
    g.addColorStop(0,a);g.addColorStop(1,b);return g;
  }
  function star(x,y,r,c=ivory){
    place(x,y,0,()=>{ctx.scale(r/20,r/20);path('M0 -24Q2 -2 16 0Q2 2 0 24Q-2 2 -16 0Q-2 -2 0 -24',c)});
  }
  function sparks(n=44){
    for(let j=1;j<=n;j++){
      const x=27+(j*193+j*j*53)%586,y=196+(j*137+j*j*63)%414;
      if(j%4===1)star(x,y,6+j%12,gold);
      else disc(x,y,1+j%3,ivory);
    }
  }
  function keys(x,y,w,h,n){
    rect(x,y,w,h,ivory);
    for(let j=1;j<n;j++){
      const t=x+w*j/n;
      rect(t-1.3,y,2.6,h,night);
      if(j%7!==3&&j%7!==0)rect(t-w/n*.31,y,w/n*.62,h*.62,night);
    }
  }
  function clock(x,y,r){
    disc(x,y,r,night);disc(x,y,r-7,gold,4);disc(x,y,r-33,gold,1.8);
    sweep(x,y,60,j=>{
      const major=j%5===0;
      rect(-1,-r+12,major?5:2,major?16:7,major?ivory:gold);
    });
    for(const a of [-1.04,.88])place(x,y,a,()=>rect(-4,-r*.7,8,r*.8,ivory));
    disc(x,y,10,gold);
  }

  rect(0,0,640,640,fade(sky,base));
  switch(index){
    case 0: { // Grand piano and brass soundboard
      disc(350,405,217,'#cb4f35');
      for(let j=0;j<10;j++)disc(350,405,217+6*j,'#ffe8be60',1.4);
      place(325,415,-.29,()=>{
        path('M-156 246V-107C-156 -257 19 -279 43 -137C68 -6 159 -74 159 65V246Z',night);
        path('M-133 62V-114C-133 -224 -1 -243 24 -119C44 -17 144 -32 137 62Z','#c78342');
        for(let j=0;j<28;j++)rect(-126+j*9,54,2,-(79+157*Math.exp(-((j-7)**2)/64)),gold);
        path('M-132 -100Q-92 16 135 16M-65 -200L-105 62M5 -110L-20 62',night,10);
        rect(-145,78,292,5,red);keys(-145,84,292,104,19);
      });
      star(506,281,33);star(138,460,16);
      break;
    }
    case 1: { // Magic hat and a burst of cards
      sparks();disc(320,416,186,'#e84445');
      for(const a of [-.67,0,.67])place(315,464,a,()=>{
        const black=!a;
        rect(-62,-247,132,186,'#401731');rect(-66,-252,132,186,ivory);
        ctx.translate(0,-165);
        path(black?'M0 -55C-9 -31 -49 -18 -43 6C-39 33 -14 35 -5 19L-16 48H16L5 19C14 35 39 33 43 6C49 -18 9 -31 0 -55':a<0?'M0 -50L37 0L0 50L-37 0Z':'M0 48C-9 35 -54 7 -46 -25Q-37 -58 0 -32Q37 -58 46 -25C54 7 9 35 0 48Z',black?night:red);
        star(-49,-66,9,black?night:red);
      });
      place(316,488,-.1,()=>{
        path('M-138 0L-100 178H100L138 0Z',night);
        path('M-128 36L-119 85Q0 120 119 85L128 36Z',red);
        oval(0,0,210,47,night);oval(0,-7,196,36,gold,5);oval(0,-8,147,22,'#100c21');
      });
      star(454,443,36);star(150,209,19);
      break;
    }
    case 2: { // Eight bevelled facets
      sparks(24);
      for(let j=0;j<5;j++)disc(320,408,190+j*14,'#71ecf087',1.5);
      sweep(320,408,8,j=>{
        const colors=['#ffad71','#ffe7af','#e6655f','#563b86','#4063d7','#35cad9','#b3ffef','#ff7a6a'];
        path('M0 -210L148 -148L0 0Z',colors[j]);
        path('M0 -210L29 -71L0 0Z','#00073950');
        path('M0 -210L148 -148L29 -71Z','#ffffff28');
        path('M0 -210L148 -148L0 0Z','#152957',3);
      });
      disc(320,408,84,'#141b4c');
      path('M236 408Q320 320 404 408Q320 496 236 408',ivory);
      disc(320,408,39,'#41bdcb');disc(320,408,23,'#141b4c');star(335,390,16);
      break;
    }
    case 3: { // A pressed rose inside an oval cameo
      oval(320,441,211,251,'#582937');
      for(const d of [0,9,30])oval(320,441,207-d,247-d,gold,d===9?6:2);
      for(let j=0;j<60;j++)disc(320+184*Math.cos(j*turn/60),441+224*Math.sin(j*turn/60),4,'#f8dc9f');
      path('M325 395Q275 498 372 660','#cebb83',12);
      for(const [x,y,a] of [[310,551,-1],[332,593,1.16],[296,486,-1.24]]){
        place(x,y,a,()=>{
          path('M0 0Q-72 -49 0 -123Q58 -40 0 0','#88a67c');
          path('M0 0V-105M0 -48L-24 -79M0 -26L20 -51','#395946',4);
        });
      }
      for(let j=0;j<11;j++)place(327,365,j*2.4,()=>{
        const r=126-8*j;
        oval(0,-r*.4,r*.77,r*.63,j%2?'#c43843':'#ea6351');
        oval(0,-r*.43,r*.75,r*.59,'#ffae73',4);
      });
      star(144,317,18);star(509,512,24);
      break;
    }
    case 4: { // White blossoms in sunlight
      disc(333,407,213,'#e89b43');disc(333,407,222,ivory,2);
      for(let j=0;j<16;j++)place(305,442,j*2.4,()=>{
        const r=169+j%5*23;
        ctx.scale(1,r/250);
        path('M0 0Q-115 -128 0 -250Q109 -125 0 0',j%2?'#195752':'#54855a');
        path('M0 0V-240M0 -98L33 -146M0 -130L-30 -180','#93b268',4);
      });
      for(const [x,y,r] of [[237,336,107],[460,390,82],[326,532,122]]){
        sweep(x,y,5,()=>{
          ctx.scale(r/100,r/100);
          path('M0 0C-76 -59 -7 -130 27 -91Q53 -55 0 0','#fffcdd');
          path('M0 0Q-18 -51 6 -87L0 0','#ebdba7');
        });
        disc(x,y,r*.17,'#cc6843');sweep(x,y,10,()=>disc(0,-r*.21,5,gold));
      }
      break;
    }
    case 5: { // Autumn over a curved keyboard
      disc(323,432,230,'#dd7641');
      for(let j=0;j<20;j++)place(205,840,-.42+j*.078,()=>{
        path('M-16 -404L16 -404L27 -614L-27 -614Z',night);
        path('M-14 -414L14 -414L22 -604L-22 -604Z',ivory);
      });
      for(let j=1;j<20;j++)if(j%7!==3&&j%7!==0)place(205,840,-.459+j*.078,()=>rect(-14,-614,28,123,night));
      for(const [x,y,a,r] of [[182,444,-.5,1.1],[374,560,.85,1.45],[488,267,.4,.67],[66,209,-.9,.48]]){
        place(x,y,a,()=>{
          ctx.scale(r,r);
          path('M0 -108L18 -63L38 -73L33 -25L73 -52L67 -28L96 -25L60 8L74 21L7 27L0 78L-7 27L-74 21L-60 8L-96 -25L-67 -28L-73 -52L-33 -25L-38 -73L-18 -63Z',r>1.3?gold:red);
          path('M0 41V-80M0 24L64 -17M0 24L-64 -17',ivory,2);
        });
      }
      break;
    }
    case 6: { // A detective's loupe over a London clock tower
      disc(320,413,203,'#c05637');
      for(let j=0;j<15;j++){
        const h=52+j*227%135;
        rect(j*45,640-h,46,h,'#413541');
        rect(j*45+14,614-h,14,30,'#413541');
        rect(j*45+12,666-h,12,22,ivory);
      }
      rect(213,390,134,250,night);
      path('M185 319L226 293L280 186L334 293L375 319Z',night);
      for(let j=0;j<6;j++)rect(225+20*j,440,10,200,'#94643c');
      clock(280,388,102);
      place(280,388,-.79,()=>{
        rect(-22,144,44,290,night);rect(-28,204,56,12,gold);
        disc(0,0,163,night,34);disc(0,0,164,gold,4);disc(0,0,145,'#f7df9825');
        path('M-121 -54Q-97 -114 -23 -128',ivory,9);
      });
      star(433,323,32);
      break;
    }
    case 7: { // Desert mesa
      disc(338,378,180,'#ffda77');
      for(let j=0;j<6;j++)rect(0,349+22*j,640,3+j*2,'#e77136');
      path('M0 435L62 400L100 317H206L235 395L271 431L439 427L486 383L511 322H590L640 409V640H0Z','#ab462c');
      path('M100 317H144L137 385L194 452L44 415L62 400Z','#8f3a2b');
      path('M0 428L160 478L325 449L477 465L640 418V640H0Z','#78312a');
      path('M0 536Q202 478 391 527Q530 536 640 509V640H0Z','#3a2331');
      path('M263 640Q544 549 375 512Q236 473 343 450Q196 470 349 522Q419 553 88 640Z','#e8924f');
      for(const [x,y,r] of [[119,581,1.2],[549,556,.66],[445,488,.41]])place(x,y,0,()=>{
        ctx.scale(r,r);ctx.lineCap='round';
        path('M0 10V-215M0 -79Q-58 -79 -58 -123V-154M0 -106Q58 -106 58 -150V-182',night,30);
      });
      break;
    }
    case 8: { // Constellation and twin spiralling horns
      sparks(76);
      disc(320,408,202,'#191832');
      for(const r of [182,196,202])disc(320,408,r,'#b5905d',2.3);
      sweep(320,408,36,()=>rect(-1,-195,2,10,gold));
      for(const side of [-1,1])place(320,378,0,()=>{
        ctx.scale(side,1);
        path('M42 63C-51 -154 197 -201 224 -54S91 85 123 5Q131 -14 153 -11C114 36 203 38 177 -35S59 -73 76 2Z','#ffcb72');
        path('M36 26C8 -131 188 -173 207 -42Q219 24 163 48C292 -89 22 -176 54 14Z','#c48551');
        path('M0 12L72 -18L142 40L84 56L54 135L0 193Z',side>0?'#a66345':'#f0a753');
        path('M0 23L74 49L42 124L0 168Z',side>0?'#2d284a':'#403760');
        path('M19 61L63 48L46 72Z',ivory);
      });
      star(320,289,47);star(320,424,18);
      break;
    }
    case 9: { // The skyline emerges from an antique clock
      clock(320,413,222);
      path('M0 311L79 380V449L138 392V484L216 521L261 493L299 518H457L480 464L589 443L640 349V640H0Z','#438578');
      for(let j=0;j<9;j++){
        const x=j*76,y=458+Math.round(Math.sin(j*4)*42);
        rect(x,y,78,640-y,'#143b46');
        for(let k=0;k<3;k++)rect(x+k*21+12,y+16,7,32,gold);
      }
      path('M0 568L111 526L175 540V405L221 328L252 414L277 356L320 216L370 356L389 421L423 340L463 424V553L541 523L640 572V640H0Z','#0c1b2d');
      path('M243 640V448L320 334L397 448V640Z','#8d7550');
      path('M263 640V464Q269 425 320 371Q371 425 377 464V640Z','#171929');
      for(let j=0;j<5;j++)rect(282+17*j,413+Math.abs(j-2)*25,7,192,gold);
      star(320,221,31);
      break;
    }
    case 10: { // Lighthouse over breaking waves
      disc(320,430,218,'#f07a48');
      path('M0 400L320 237L640 400V265L320 230L0 265Z',ivory);
      path('M251 552L281 246H359L389 552Z',ivory);
      path('M271 347L362 290L369 352L266 410ZM261 454L373 394L381 467L254 528Z',red);
      rect(261,268,118,15,night);rect(280,208,80,61,night);rect(292,218,56,41,gold);
      path('M262 207L320 185L378 207Z',night);star(320,240,18);
      for(let j=0;j<5;j++){
        const y=421+41*j;
        place(j%2?640:0,y,0,()=>{
          if(j%2)ctx.scale(-1,1);
          path('M0 -45C207 -50 214 156 394 37Q523 -73 640 -25V241H0Z',['#437f91','#1c5671','#0c4158','#122c45','#0b1d35'][j]);
          path('M0 -45C207 -50 214 156 394 37Q523 -73 640 -25',ivory,6);
        });
      }
      for(let j=0;j<16;j++)disc(26+j*87%209,294+(j*73+j*j*17)%144,3+j%6,ivory);
      break;
    }
    case 11: { // Twelve silver blades on a turntable
      disc(320,412,218,'#110f16');
      for(let i=0;i<24;i++)disc(320,412,218-i*6,'#999689',1);
      sweep(320,412,12,j=>{
        path('M0 -208L43 -175Q-11 -123 22 -41Q-65 -114 0 -208',j%3===0?gold:'#e8e3d4');
        path('M0 -208Q-33 -127 22 -41Q-65 -114 0 -208',j%3===0?'#a77b4a':'#aaa79e');
      });
      disc(320,412,66,red);disc(320,412,57,ivory,2);disc(320,412,12,night);
      break;
    }
    case 12: { // Mixtape
      disc(321,415,206,'#a93a6f');sparks(32);
      place(316,408,-.22,()=>{
        rect(-216,-123,452,286,ink);rect(-226,-143,452,286,ivory);
        rect(-205,-120,410,198,'#ff7974');rect(-205,-44,410,122,'#672647');
        rect(-205,47,410,26,'#599b9e');rect(-205,31,410,17,'#ffbd55');
        rect(-152,-56,304,93,ink);rect(-48,-37,96,52,'#ffb185');
        for(const x of [-101,101]){
          disc(x,-10,43,ivory);disc(x,-10,27,ink);
          sweep(x,-10,6,()=>rect(-5,-32,10,14,ivory));
        }
        for(const x of [-212,212])for(const y of [131,-131])disc(x,y,6,ink);
        path('M-138 143L-116 91H116L138 143Z','#ca7170');
        for(const x of [-82,82])disc(x,119,10,ink);
        for(let j=0;j<39;j++){
          const h=5+34*Math.abs(Math.cos(.31*j)*Math.sin(.52*j));
          rect(-155+8*j,-83-h/2,5,h,ivory);
        }
      });
      star(540,449,36);star(104,285,24);
      break;
    }
    case 13: { // A night sky unfolding from an open book
      sparks(74);
      path('M411 215A145 145 0 1 0 480 411A134 134 0 0 1 411 215',gold);
      star(419,329,36);
      for(let j=0;j<15;j++){
        const x=44+39*j,y=408+j*133%84;
        rect(x,y,40,580-y,'#14244d');rect(x+12,y+13,9,14,ivory);
        path('M'+x+' '+y+'l20 -38l20 38Z','#14244d');
      }
      for(const side of [1,-1])place(320,549,0,()=>{
        ctx.scale(side,1);
        path('M0 -6Q133 -84 284 -41V43Q167 27 0 84Z','#311d47');
        path('M0 0Q133 -84 269 -61V22Q167 8 0 65Z','#d6ae7e');
        path('M0 0Q113 -97 246 -99L269 0Q124 -4 0 51Z',ivory);
        for(let i=0;i<3;i++)place(0,i*11,0,()=>path('M26 0Q153 -65 229 -64','#bb835e',2));
      });
      break;
    }
    case 14: { // Painted hills and a gilt frame
      for(let j=0;j<5;j++){
        const d=j*9;
        rect(79+d,203+d,482-2*d,390-2*d,[gold,'#6b4734','#b98945',ivory,gold][j]);
      }
      rect(123,247,394,302,fade('#73a8b6','#ebc9a1',247,443));
      disc(326,341,61,'#f28a48');
      path('M123 413L171 375L214 397L294 349L435 412L517 374V550H123Z','#42696c');
      path('M123 429L225 417L281 454L396 398L452 440L517 420V550H123Z','#163e4d');
      rect(123,468,394,81,'#618c93');
      for(let j=0;j<24;j++)rect(262+j*31%96,471+j*11%76,15+j%4*9,4,gold);
      place(450,470,.5,()=>{
        path('M-13 1L-5 230H5L13 1Z','#ae523f');
        rect(-17,-71,34,85,ivory);rect(-17,-65,34,12,gold);
        path('M-17 -71Q-60 -116 0 -208Q43 -103 17 -71Z',night);
        path('M-26 -107Q-36 -156 0 -208Q25 -142 24 -111Z','#df5935');
      });
      star(81,206,28);star(518,592,28);
      break;
    }
    case 15: { // Solar corona
      disc(320,416,208,'#ce4528');
      for(let j=0;j<3;j++)disc(320,416,219-18*j,'#ffb55d',2);
      sweep(320,416,48,j=>{
        const r=[-242,-174,-201,-174][j%4];
        path('M-8 -103L0 '+r+'L9 -103Z',gold);
        path('M0 -103L0 '+r+'L9 -103Z',ivory);
      });
      disc(320,416,121,'#ffea9c');disc(320,416,109,fade('#972f29',night,311,459));
      for(let j=0;j<4;j++)disc(320,416,103-j*8,'#bf503b',2);
      star(320,416,54);star(413,353,38);
      break;
    }
  }

  // Letterpress masthead and catalogue number stay legible at thumbnail size.
  ctx.fillStyle=ink;
  ctx.textBaseline='middle';
  ctx.textAlign='left';ctx.font='bold 24px Arial, sans-serif';
  ctx.fillText('J A Y   C H O U',34,43);
  ctx.textAlign='right';ctx.fillText(year+'   /   '+String(index+1).padStart(2,'0'),606,43);
  rect(34,65,572,2,ink);
  ctx.textAlign='center';
  const glyphs=Array.from(title),size=Math.min(84,536/glyphs.length);
  ctx.font='bold '+size+'px "Songti TC","Noto Serif CJK TC","PingFang TC",serif';
  glyphs.forEach((g,j)=>ctx.fillText(g,320+(j-(glyphs.length-1)/2)*(size+5),126));
  ctx.restore();
}
