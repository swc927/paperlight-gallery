// Each hat is one indexed mesh. Coordinates are local to the bear's head, facing +Z.
import * as T from 'three';

const {sin,cos,PI,abs}=Math,tau=2*PI;
const cream=0xfff3ce,ink=0x191828,brass=0xf5ae47,leather=0x793832;
const mix=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t).getHex();
const names=['Panel cap','Folded rib beanie','Bucket hat','Trail boonie','Top hat','Western hat'];

export function headwear(head,spec){
  const {hat,seed,coat,accent}=spec,base=spec.cap??coat;
  const dark=mix(base,ink,.57),light=mix(base,cream,.16),thread=mix(base,cream,.57);
  const side=seed%2?1:-1;
  const positions=[],colours=[],indices=[],palette=new Map();
  function vertex(p,c,shade=1){
    if(!palette.has(c))palette.set(c,new T.Color(c));
    const {r,g,b}=palette.get(c);
    colours.push(r*shade,g*shade,b*shade);
    positions.push(...p);
    return positions.length/3-1;
  }
  // Profile order goes from the underside, around the edge, then across the top.
  // A pole has one vertex, so closing a crown creates no degenerate triangles.
  function rings(levels,n,point,closed=true){
    let last;
    for(const level of levels){
      const row=[];
      for(let i=0;i<(level[1]===0?1:n);i++)row.push(point(level,i/(closed?n:n-1)));
      if(last)for(let i=0;i<(closed?n:n-1);i++){
        const j=(i+1)%n,a=last[i]??last[0],b=last[j]??last[0],c=row[j]??row[0],d=row[i]??row[0];
        if(a!==b)indices.push(a,b,c);
        if(c!==d)indices.push(c,d,a);
      }
      last=row;
    }
  }
  const round=(a,[y,w,d,,x=0,z=0])=>[x+w*sin(a),y,z+d*cos(a)];
  function shell(rows,n=40,shape=round,shade=()=>1){
    rings(rows,n,(row,t)=>vertex(shape(t*tau,row),row[3],shade(t*tau,row)));
  }
  // Raised piping follows the exact same surface deformation as its parent.
  function piping(c,y,w,d,r,shape=round,n=40){
    shell([[-1,0],[-.5,.87],[.5,.87],[1,0],[.5,-.87],[-.5,-.87],[-1,0]]
      .map(([h,b])=>[y+h*r,w+b*r,d+b*r,c]),n,shape);
  }
  function cord(points,c,r){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const g=new T.TubeGeometry(path,points.length*2,r,5,false),attr=g.attributes.position;
    const start=positions.length/3;
    for(let i=0;i<attr.count;i++)vertex([attr.getX(i),attr.getY(i),attr.getZ(i)],c);
    for(const i of g.index.array)indices.push(start+i);
    g.dispose();
  }
  // Badges, rivets and webbing lie on the curved crown. Positive inset lifts
  // a layer along the surface normal. The slope is the crown's local taper.
  function patch(y,w,d,angle=0,slope=0){
    function at(x,h,inset){
      const a=angle+x/w,offset=inset-h*slope;
      return [(w+offset)*sin(a),y+h,(d+offset)*cos(a)];
    }
    function tab(c,width,height,x=0,h=0,depth=.005,exponent=.35){
      const signed=k=>Math.sign(k)*abs(k)**exponent;
      const n=exponent===1?(width<.025?8:16):20;
      rings([[depth-.011,.93],[depth-.003,1],[depth,.94],[depth+.001,0]],n,([z,s],t)=>{
        const a=t*tau;
        return vertex(at(x+width*s*signed(cos(a))/2,h+height*s*signed(sin(a))/2,z),c);
      });
    }
    function facet(c,depth,...coords){
      const start=positions.length/3;
      for(const [x,h,lift=0] of coords)vertex(at(x,h,depth+lift),c);
      for(let i=1;i<coords.length-1;i++){
        const [x,y]=coords[0],[a,b]=coords[i],[u,v]=coords[i+1];
        if((a-x)*(v-y)>(b-y)*(u-x))indices.push(start,start+i,start+i+1);
        else indices.push(start,start+i+1,start+i);
      }
    }
    function plane(s=1){
      const point=[.076*s,.043*s],crease=[-.021*s,-.009*s,.009];
      facet(cream,.015,[-.077*s,.016*s],point,crease);
      facet(brass,.015,crease,point,[-.022*s,-.041*s]);
      facet(cream,.016,[-.004*s,-.017*s,.004],point,[.024*s,-.047*s]);
    }
    function chevrons(){
      for(const h of [-.023,.007])for(const sign of [-1,1])
        facet(h>0?cream:accent,.015,[0,h+.022],[.04*sign,h],[.04*sign,h-.014],[0,h+.008]);
    }
    function eyelet(){
      tab(brass,.035,.035,0,0,.006,1);
      tab(ink,.022,.022,0,0,.009,1);
    }
    return {tab,facet,plane,chevrons,eyelet};
  }
  if(hat===0){
    // A domed six-panel crown with a rolled sandwich bill and inset stitch line.
    const dome=[[.204,.33,.275,dark],[.209,.396,.332,dark],[.229,.397,.333,base],
      [.29,.373,.325,base],[.358,.32,.293,base],[.409,.239,.231,base],
      [.439,.131,.131,base],[.448,.041,.041,base],[.449,0,0,base]];
    shell(dome,48);
    for(let i=0;i<6;i++){
      const a=(i+.5)*tau/6;
      cord(dome.slice(2,-1).map(row=>round(a,row)),light,.0038);
    }
    for(const s of [-1,1])patch(.35,.328,.298,s*1.02,.68).eyelet();
    shell([[.441,.036,.036,dark],[.45,.04,.04,accent],[.462,.026,.026,accent],[.464,0,0,accent]],20);
    const bill=(a,row)=>{
      const [x,y,z]=round(a,row);
      return [x,y-.024*(x/.355)**2-.012*cos(a),z+.283];
    };
    shell([[.22,0,0,dark],[.22,.337,.222,dark],[.223,.351,.229,dark],[.228,.355,.232,accent],
      [.234,.355,.232,accent],[.24,.352,.23,dark],[.246,.336,.22,base],[.246,0,0,base]],48,bill);
    piping(thread,.246,.32,.209,.0025,bill,48);
    const p=patch(.325,.35,.309,0,.48);
    p.tab(dark,.18,.115,0,0,.008);
    p.plane();
    // Rear adjuster, with a recessed arch and a brass slide above the nape.
    const strap=patch(.257,.389,.33,PI,.12);
    strap.tab(ink,.196,.09,0,0,.004,.74);
    strap.tab(base,.248,.044,0,-.022,.009);
    strap.tab(brass,.058,.053,.068,-.022,.014);
    strap.tab(dark,.034,.028,.068,-.022,.017);
    for(const x of [-.074,-.045,-.016,.013])strap.tab(ink,.012,.012,x,-.022,.012,1);
  }else if(hat===1){
    // Fine alternating knit valleys run continuously over the slouched crown.
    const rib=(a,row)=>{
      const [x,y,z]=round(a,row),lift=.004*cos(24*a)*Math.min(1,row[1]*6);
      return [x+lift*sin(a),y,z+lift*cos(a)];
    };
    const knit=(a,row)=>row[1]>.065?.91+.09*cos(24*a):1;
    shell([[.25,.36,.31,dark],[.326,.367,.313,base],[.4,.324,.276,base,.011*side],
      [.46,.248,.207,base,.038*side],[.49,.161,.14,base,.065*side],
      [.505,.077,.071,base,.082*side],[.508,0,0,base,.085*side]],96,rib,knit);
    shell([[.203,.335,.273,dark],[.201,.382,.321,dark],[.21,.407,.344,base],
      [.23,.414,.348,base],[.243,.415,.349,accent],[.254,.415,.349,accent],
      [.259,.415,.349,cream],[.265,.414,.348,cream],[.272,.413,.347,base],
      [.308,.401,.338,base],[.319,.389,.328,light],[.322,.362,.303,dark]],96,rib,knit);
    const label=patch(.259,.414,.349,side*.36,.08);
    label.tab(ink,.122,.112,0,0,.008);
    label.chevrons();
    for(const h of [-.044,.044])label.facet(thread,.014,[-.036,h],[.036,h],[.036,h+.004],[-.036,h+.004]);
  }else if(hat===2){
    // A soft flared brim with shallow waves and twin concentric rows of stitching.
    const fold=(a,row)=>{
      const [x,y,z]=round(a,row);
      return [x,y+(.006*sin(3*a)+.004*cos(5*a))*Math.max(0,(row[1]-.34)/.12),z];
    };
    shell([[.271,.354,.302,dark],[.279,.36,.309,base],[.414,.302,.265,base],
      [.432,.296,.26,base],[.441,.283,.246,light],[.445,.23,.197,base],[.443,0,0,base]]);
    shell([[.226,.304,.255,dark],[.203,.443,.375,dark],[.205,.459,.39,accent],
      [.216,.461,.39,accent],[.224,.452,.383,base],[.28,.368,.316,base],
      [.293,.358,.308,base],[.298,.349,.302,dark]],48,fold);
    for(const f of [.25,.55])piping(thread,.224+.056*f,.452-.084*f,.383-.067*f,.0025,fold,48);
    piping(accent,.421,.301,.265,.005);
    for(const s of [-1,1])for(const a of [1,1.22])patch(.373,.322,.281,s*a,.4).eyelet();
    const badge=patch(.355,.333,.289,0,.36);
    badge.tab(ink,.161,.092,0,0,.006);
    badge.plane(.81);
    for(const a of [-2.54,2.54]){
      cord([[.359,.31,.293],[.335,.29,.344],[.306,.27,.408]].map(([w,d,y])=>round(a,[y,w,d])),light,.0035);
    }
  }else if(hat===3){
    // A snap-up trail brim. The deep front pleat and webbing stand off the shell.
    const snap=(a,row)=>{
      const [x,y,z]=round(a,row);
      const f=Math.max(0,(row[1]-.35)/.167);
      return [x,y+f*(.092*Math.max(0,side*sin(a))**4+.012*sin(3*a)),z];
    };
    shell([[.25,.31,.271,dark],[.272,.367,.31,base],[.348,.339,.288,base],
      [.398,.302,.254,base],[.419,.276,.234,light],[.421,.226,.187,base],[.397,0,0,dark]]);
    shell([[.23,.296,.251,dark],[.209,.492,.402,dark],[.211,.512,.424,dark],
      [.219,.517,.427,accent],[.229,.509,.419,base],[.248,.453,.382,base],
      [.266,.37,.317,base],[.275,.362,.311,base]],48,snap);
    piping(thread,.241,.477,.398,.003,snap,48);
    shell([[.263,.358,.303,dark],[.271,.375,.317,ink],[.32,.36,.304,ink],
      [.326,.357,.301,accent],[.333,.353,.297,accent],[.333,.337,.284,dark]]);
    for(let j=0;j<10;j++){
      const g=patch(.297,.37,.312,tau*(j+.5)/10,.28);
      g.tab(j===0||j===9?accent:base,.051,.084);
    }
    for(const s of [-1,1])for(const a of [.76,1])patch(.371,.324,.274,s*a,.69).eyelet();
    const tag=patch(.296,.37,.312,0,.28);
    tag.tab(brass,.119,.064);
    tag.tab(dark,.095,.043,0,0,.009);
    tag.facet(cream,.014,[-.035,-.009],[.035,.012],[.013,-.013]);
    for(const s of [-1,1]){
      cord([[s*.077,.296,-.306],[s*.037,.298,-.328],[s*.034,.309,-.35],
        [s*.059,.286,-.36],[s*.087,.252,-.367]],accent,.006);
    }
    patch(.298,.37,.313,PI,.28).tab(dark,.086,.05,0,0,.026);
  }else if(hat===4){
    // Satin stove-pipe with double welts, a flared lip and an asymmetrical pin.
    shell([[.213,0,0,dark],[.211,.417,.354,dark],[.216,.443,.372,dark],
      [.226,.45,.379,base],[.238,.443,.373,base],[.244,.422,.354,light],[.247,.34,.287,base]]);
    piping(brass,.227,.449,.377,.004);
    shell([[.235,.354,.303,dark],[.264,.35,.299,base],[.361,.321,.278,base],
      [.433,.316,.27,base],[.55,.34,.293,base],[.576,.353,.303,base],
      [.588,.351,.301,light],[.593,.341,.293,base],[.588,.303,.26,base],[.584,0,0,base]]);
    piping(dark,.577,.353,.303,.007);
    shell([[.245,.35,.299,dark],[.254,.364,.31,accent],[.263,.362,.31,accent],
      [.328,.342,.294,accent],[.338,.339,.291,accent],[.341,.319,.272,dark]]);
    for(const [y,w,d] of [[.262,.362,.31],[.329,.342,.294]])piping(brass,y,w,d,.0035);
    const pin=patch(.296,.353,.303,side*.51,.26);
    pin.tab(ink,.133,.133,0,0,.006,1);
    pin.tab(brass,.12,.12,0,0,.009,1);
    pin.tab(dark,.105,.105,0,0,.011,1);
    pin.plane(.62);
    const knot=patch(.296,.353,.303,PI,.26);
    for(const s of [-1,1])knot.facet(mix(accent,ink,.36),.007,[0,0],[s*.085,.04],[s*.085,-.04]);
    knot.tab(accent,.043,.069,0,0,.014);
  }else{
    // High rolled sides and a front pinch fold over a sunken cattleman crease.
    const brim=(a,row)=>{
      const [x,y,z]=round(a,row),k=Math.max(0,(row[1]-.35)/.204);
      return [x,y+k*(.131*abs(sin(a))**4-.013*cos(a)),z];
    };
    shell([[.241,.31,.27,dark],[.214,.498,.411,dark],[.216,.541,.436,dark],
      [.223,.555,.443,leather],[.236,.554,.441,leather],[.245,.541,.435,base],
      [.247,.497,.41,base],[.262,.379,.32,base],[.274,.34,.29,base]],56,brim);
    piping(brass,.234,.556,.445,.0045,brim,56);
    const pinch=(a,row)=>{
      const [x,y,z]=round(a,row),f=Math.max(0,(y-.34)/.16);
      return [x,y+f*(.022*sin(a)**2-.023*cos(a)**2),z-.036*f*Math.max(0,cos(a))**6];
    };
    shell([[.249,.365,.308,dark],[.322,.334,.285,base],[.413,.302,.25,base],
      [.469,.272,.216,base],[.486,.225,.174,light],[.471,.177,.147,base],
      [.438,.096,.112,dark],[.421,0,0,dark]],48,pinch);
    shell([[.26,.357,.303,dark],[.267,.372,.312,leather],[.318,.348,.296,leather],[.325,.331,.282,dark]]);
    for(const [y,w,d] of [[.272,.37,.311],[.316,.35,.297]])piping(brass,y,w,d,.0035);
    for(const s of [-1,1])for(const a of [.34,.57,.81,1.06])patch(.294,.361,.305,a*s,.33).tab(brass,.019,.019,0,0,.005,1);
    const buckle=patch(.296,.36,.305,0,.34);
    for(const [w,c,z] of [[.082,brass,.01],[.064,ink,.013],[.048,accent,.016]])
      buckle.facet(c,z,[-w,0],[0,.68*w],[w,0],[0,-.68*w]);
    for(const s of [-1,1]){
      const clasp=patch(.294,.36,.305,PI+s*.15,.34);
      clasp.tab(leather,.046,.072);
      clasp.tab(brass,.02,.02,0,0,.009,1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  g.setIndex(indices);g.computeVertexNormals();
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:hat===1?.72:.51,metalness:.042}));
  mesh.name=names[hat];head.add(mesh);
}
