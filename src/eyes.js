import * as T from 'three';
import {visibilityGLSL} from './light.js';

// Horizontal sections of the skull, in head-local metres. The eyelid margins
// and skin are sampled from the same surface, including the orbital hollows.
const profile=[
  [-.134,.0001,.0001,.064],[-.129,.021,.024,.054],[-.118,.041,.047,.042],
  [-.098,.072,.075,.025],[-.071,.099,.099,.012],[-.041,.115,.114,.003],
  [0,.120,.120,0],[.04,.123,.12,-.004],[.081,.107,.105,-.006],
  [.113,.07,.072,-.006],[.119,.005,.005,0]
];
function slice(y){
  let k=0;
  while(k<profile.length-2&&y>profile[k+1][0])k++;
  const a=profile[Math.max(0,k-1)], b=profile[k], c=profile[k+1], d=profile[Math.min(profile.length-1,k+2)];
  const span=c[0]-b[0], t=(y-b[0])/span;
  return [1,2,3].map(j=>b[j]+(c[j]-b[j])*t*t*(3-2*t)+t*(1-t)*span*
    ((1-t)*(c[j]-a[j])/(c[0]-a[0])-t*(d[j]-b[j])/(d[0]-b[0])));
}
function relief(x,y){
  const bell=(cx,cy,w,h)=>Math.exp(-(((Math.abs(x)-cx)/w)**2+((y-cy)/h)**2));
  return .010*bell(0,-.021,.014,.039)+.012*bell(0,-.043,.011,.011)
    +.003*bell(.012,-.046,.009,.008)+.0038*bell(.068,-.047,.036,.023)
    -.004*bell(.050,-.009,.037,.023)+.0025*bell(.048,.024,.046,.015)
    +.0027*bell(0,-.073,.022,.005)+.003*bell(0,-.083,.017,.005);
}
export function sculptFace(grid){
  const rows=78;
  return grid(128,rows,(j,a)=>{
    const y=-.134+j/rows*.253, [w,d,z]=slice(y), x=w*Math.sin(a), f=Math.cos(a);
    return [x,y,z+(f>0?d*f**.65+relief(x,y):d*f)];
  });
}

const vertexShader=`
  attribute float side;
  attribute float dome;
  uniform float blink;
  varying vec3 worldPos,cam,axisX,axisY,axisZ;
  varying vec2 q;
  varying float s;
  void main(){
    q=uv; s=side;
    vec3 pt=position;
    pt.z+=dome*(1.-.78*blink);
    worldPos=(modelMatrix*vec4(pt,1.)).xyz;
    axisX=normalize(modelMatrix[0].xyz);
    axisY=normalize(modelMatrix[1].xyz);
    axisZ=normalize(modelMatrix[2].xyz);
    vec3 v=cameraPosition-worldPos;
    cam=vec3(dot(v,axisX),dot(v,axisY),dot(v,axisZ));
    gl_Position=projectionMatrix*viewMatrix*vec4(worldPos,1.);
  }`;
const fragmentShader=`
  uniform float blink,slant,boy,focus,aperture,dilation,joy;
  uniform vec3 hue;
  uniform vec2 gaze;
  uniform samplerCube probe;
  ${visibilityGLSL}
  varying vec3 worldPos,cam,axisX,axisY,axisZ;
  varying vec2 q;
  varying float s;
  float edge(float d,float aa){return 1.-smoothstep(-aa,aa,d);}
  float oval(vec2 p,vec2 size,float aa){return edge((length(p/size)-1.)*min(size.x,size.y),aa);}
  float sparkle(vec2 p,float r,float aa){return edge(length(p)-r,aa);}
  void main(){
    vec3 view=normalize(cam);
    float x=q.x,y=q.y;
    float aa=clamp(fwidth(x)*.58+fwidth(y)*.28,.003,.19);
    float shape=pow(max(.0,1.-x*x),.63);
    float line=slant*x-.028;
    float base=line+(-.255+.48*joy)*shape;
    float top=mix(line+shape*(.558+.071*x+aperture),base,blink);
    float low=mix(line-(.49+.48*aperture)*shape,base,blink);
    float opening=max(max(y-top,low-y),abs(x)-1.);
    float lashWidth=(.055+.078*smoothstep(-.88,.66,x))*(1.-boy*.21);
    float upper=edge(abs(y-top-lashWidth*.27)-lashWidth*.56,aa)
                *smoothstep(-1.02,-.59,x)*(1.-smoothstep(.79,1.015,x));
    float flick=smoothstep(.51,.77,x)*(1.-smoothstep(.78,1.24,x));
    float wing=edge(abs(y-(.332+slant+.10*(x-.8)+1.23*(x-.82)*(x-.82)-blink*(.48-.24*joy)+.50*aperture*(1.-blink)))-.088*flick,aa)*step(.01,flick);
    float lashes=max(upper,wing);
    for(int j=0;j<3;j++){
      float i=float(j);
      vec2 v=vec2(x-.56-i*.125,y-(.50-.073*i+slant*.76+aperture*.65*(1.-blink)-blink*(.7-.055*i-.38*joy)));
      float t=dot(v,vec2(.75,.66));
      float hair=edge(abs(dot(v,vec2(-.66,.75)))-.037*clamp(1.-t*4.,0.,1.),aa);
      lashes=max(lashes,hair*smoothstep(-.05,.01,t)*(1.-smoothstep(.10,.27,t))*(1.-.55*boy));
    }
    float lower=edge(abs(y-low+.007)-.018,aa)*smoothstep(.00,.45,x)*(1.-smoothstep(.82,1.,x));
    float crease=edge(abs(y-top-.235+.044*x)-.014,aa)*smoothstep(-.93,-.51,x)*(1.-smoothstep(.27,.71,x))*(1.-blink);
    float area=edge(opening,aa)*(1.-smoothstep(.92,1.,blink));
    float alpha=max(max(lashes,area),max(.76*lower,.5*crease));
    alpha*=smoothstep(-.10,.12,view.z);
    if(alpha<.025) discard;

    // The iris lies behind the transparent cornea. Use a small, bounded
    // refractive offset at oblique views, plus separate involuntary eye motion.
    vec2 center=vec2(-.077*s,.058)+gaze+view.xy*focus*vec2(.31,.20);
    vec2 u=(vec2(x*s,y)-center+view.xy*.083)/vec2(.607-.054*boy,.627);
    float r=length(u), a=atan(u.y,u.x);
    float shade=1.-smoothstep(.023,.287,top-y);
    vec3 sclera=mix(vec3(1.,.982,.948),vec3(.42,.333,.445),shade*.78+.15*x*x);
    sclera=mix(sclera,vec3(.91,.49,.43),smoothstep(.63,1.04,abs(x))*.47);
    vec3 ink=vec3(.018,.008,.03);
    vec3 jewel=pow(hue,vec3(.70));
    float sweep=smoothstep(-.54,.78,-u.y);
    float grain=sin(69.*a+sin(29.*a+6.*r)*1.35)+.55*sin(133.*a-3.*r)+.35*sin(213.*a+7.*r);
    grain*=smoothstep(.36,.72,r)*(1.-smoothstep(.87,1.,r))*(1.-smoothstep(.017,.052,aa));
    vec3 iris=mix(ink*.65+jewel*.032,jewel*1.05,sweep*sweep);
    iris+=jewel*(.08+.07*grain)*smoothstep(.33,.65,r);
    iris+=pow(jewel,vec3(.32))*(.28+.10*grain)*exp(-90.*pow(abs(r-.746),2.))*smoothstep(.1,.74,-u.y);
    iris=mix(iris,ink+jewel*.03,smoothstep(.82,.99,r));
    float pupil=length(u*vec2(.95,.75))*dilation;
    iris+=jewel*.26*exp(-450.*pow(abs(pupil-.37),2.))*(.48-.47*u.y);
    iris=mix(iris,vec3(.007,.003,.017),edge(pupil-.337,aa*1.3));
    iris*=1.-shade*.57;
    iris+=vec3(1.,.92,.65)*(.68*oval(u-vec2(.44,-.49),vec2(.06,.093),aa)
                             +.88*sparkle(u-vec2(-.34,-.615),.034,aa)
                             +.65*sparkle(u-vec2(.23,-.68),.027,aa));
    vec3 col=mix(sclera,iris,edge(r-1.,aa*1.6));
    // The inner rim catches the warm light along the lower lid.
    float rim=edge(abs(y-low-.021)-.009,aa)*smoothstep(.04,.45,x)*(1.-smoothstep(.68,.89,x));
    col+=vec3(.87,.70,.53)*rim*.38;

    // Local optical axes stay parallel, even on the curved side of the face.
    vec2 p=vec2(x*s,y)*vec2(.63,.76);
    vec3 N=normalize(axisX*p.x+axisY*p.y+axisZ*sqrt(max(.15,1.-dot(p,p))));
    vec3 V=normalize(cameraPosition-worldPos);
    vec3 R=reflect(-V,N);
    vec3 env=textureCube(probe,R).rgb;
    float lit=contact(worldPos,axisZ);
    float fresnel=.042+.54*pow(1.-clamp(dot(V,N),0.,1.),4.);
    col*=.75+.25*lit;
    col+=env*(fresnel+.14*max(0.,R.y)+.21*smoothstep(.60,1.,env.r))*smoothstep(.0,.14,top-y);
    vec3 key=normalize(vec3(0.,2.5,-6.35)-worldPos);
    float arch=dot(key,R);
    col+=vec3(1.,.85,.65)*(.12*lit*pow(max(0.,arch),58.));
    // Broad studio fill and two softbox pinlights over the reflective layer.
    vec2 light=vec2(x*s,y)-view.xy*vec2(.63,.48)+vec2(.205,-.198);
    float catchlight=oval(light,vec2(.091,.101),aa)+.90*sparkle(light-vec2(-.125,-.122),.038,aa);
    col+=vec3(1.,.95,.88)*(.23*exp(-32.*dot(light,light))+1.55*catchlight);
    col+=vec3(.8,.92,1.)*sparkle(light-vec2(.555,-.50),.039,aa);
    col+=vec3(1.,.8,.64)*edge(abs(y-low-.036)-.015,aa)*smoothstep(.45,.82,x)*.64;
    col=mix(col,vec3(.26,.085,.066),crease);
    col=mix(col,vec3(.102,.024,.034),lower);
    vec3 lash=mix(ink,vec3(.15,.034,.025),smoothstep(.25,1.18,x)*.76);
    col=mix(col,lash,max(lashes,1.-area)*(1.-crease)*(1.-lower));
    col=mix(col,lash,smoothstep(.90,.998,blink));
    gl_FragColor=vec4(col,alpha);
    #include <colorspace_fragment>
  }`;

export function makeEyes(root,scale,i,iris,probe,shade){
  const boy=i%2, pos=[],uv=[],side=[],indices=[],dome=[];
  const width=boy ? .035 : .036, h=width*[1,.76,.95,.81,1.04,.73][i];
  const nx=48,ny=32;
  for(const s of [-1,1]){
    for(let j=0;j<=ny;j++){
      const v=(j/ny-.5)*2;
      const y=-.011+h*v,[w,d,b]=slice(y);
      for(let k=0;k<=nx;k++){
        const u=(k/nx-.5)*2.54;
        const x=s*(.049+width*u);
        const z=b+d*(1-(x/w)**2)**.325+relief(x,y);
        const n=pos.length/3;
        pos.push(x,y,z+.00056);
        dome.push(.0082*Math.max(0,1.-.96*u*u-1.97*v*v)**1.5);
        uv.push(u,v);side.push(s);
        if(k<nx&&j<ny)indices.push(n,n+1,n+nx+1,n+1,n+nx+2,n+nx+1);
      }
    }
  }
  const g=new T.BufferGeometry();
  for(const [key,values,size] of [['position',pos,3],['uv',uv,2],['side',side,1],['dome',dome,1]])
    g.setAttribute(key,new T.Float32BufferAttribute(values,size));
  g.setIndex(indices);
  const uniforms={...shade,aperture:{value:0},dilation:{value:1},joy:{value:0},blink:{value:0},boy:{value:boy},slant:{value:[.051,.155,.015,.061,.087,.18][i]},
    hue:{value:new T.Color('#'+iris)},gaze:{value:new T.Vector2()},focus:{value:0},probe:{value:probe||null}};
  const mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide,transparent:true}));
  mesh.material.forceSinglePass=true;
  const anchor=new T.Group(), holder=new T.Group();
  holder.scale.setScalar(scale);root.add(holder);holder.add(anchor);anchor.add(mesh);
  anchor.matrixAutoUpdate=false;
  if(i===3)for(const s of [-1,1]){
    const lens=new T.Mesh(new T.SphereGeometry(1,32,16),new T.MeshBasicMaterial({
      color:0xc5ebff,transparent:true,opacity:.058,envMap:probe||null,reflectivity:.64,combine:T.AddOperation,depthWrite:false
    }));
    lens.scale.set(.044,.043,.003);lens.rotation.y=.23*s;lens.position.set(.055*s,-.014,.140);
    lens.renderOrder=3;anchor.add(lens);
  }
  return function update(matrix,t,blink,focus,aperture,ponder,turn,listen,surprise,laugh,lookX=0,lookY=0){
    anchor.matrix.copy(matrix);anchor.matrixWorldNeedsUpdate=true;
    uniforms.blink.value=blink;
    uniforms.focus.value=lookX?0:focus;
    uniforms.aperture.value=aperture;
    uniforms.dilation.value=1+.09*surprise-.048*listen+.019*Math.sin(t*2.14);
    uniforms.joy.value=laugh;
    const beat=t*.59, slide=T.MathUtils.smoothstep(beat%1,.91,1.);
    const v=Math.floor(beat)+slide;
    const side=.047*Math.sin(v*2.86)+.006*Math.cos(7*t);
    uniforms.gaze.value.set(lookX+side*(1-.51*listen)+.13*turn-(lookX?.035:.124)*ponder,
      lookY+.026*Math.sin(v*4.05)+.087*ponder+.01*listen);
  };
}
