// One material for the joint batches, including a curved, interactive display.
// All body parts share the same gallery probe as the portrait studio.
import * as T from 'three';

const vertexShader=`
  attribute float finish;
  attribute vec3 tint;
  varying vec3 p,n,rgb,world;
  varying float kind;
  void main(){
    p=position;kind=finish;rgb=tint;
    world=(modelMatrix*vec4(position,1.)).xyz;
    n=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`;

const fragmentShader=`
  varying vec3 p,n,rgb,world;
  varying float kind;
  uniform float blink,smile,pattern;
  uniform vec2 gaze;
  uniform vec3 iris;
  uniform samplerCube probe;

  float capsule(vec2 q,vec2 halfSize,float radius){
    vec2 d=abs(q)-halfSize+radius;
    return length(max(d,0.))+min(max(d.x,d.y),0.)-radius;
  }
  vec3 display(vec3 ref,vec3 N,vec3 V){
    // The emitters sit behind the lens. Blink compresses the two bars
    // into narrow dashes and talk changes their curvature independently.
    vec2 xy=p.xy-vec2(.085*gaze.x,.044+.086*gaze.y);
    xy.x=abs(xy.x)-.157;
    float closed=smoothstep(.04,.98,blink);
    xy.y+=(smile-.25)*min(.034,xy.x*xy.x*9.);
    float aa=clamp(fwidth(xy.x)*.72,.00045,.009);
    vec2 extent=mix(vec2(.030,.060),vec2(.052,.007),closed);
    // Four equalizer motifs keep the silhouettes distinct at a distance.
    float rim=capsule(xy,extent,min(extent.x,extent.y)*.88);
    float live=1.-closed;
    if(pattern>.5&&pattern<1.5){
      vec2 q=vec2(abs(xy.x-.22*xy.y),xy.y);
      rim=mix(rim,capsule(q-vec2(.025,0.),vec2(.014,.054),.011),live);
    }else if(pattern>1.5&&pattern<2.5){
      vec2 q=vec2(abs(xy.x),xy.y);
      float bars=min(capsule(q-vec2(.039,0.),vec2(.012,.036),.009),
                     capsule(xy,vec2(.012,.062),.009));
      rim=mix(rim,bars,live);
    }else if(pattern>2.5){
      vec2 q=xy;q.y-=.028-clamp(abs(q.x)*.72,.0,.064);
      rim=mix(rim,capsule(q,vec2(.061,.016),.016),live);
    }
    float eye=1.-smoothstep(-aa,aa,rim);
    float pulse=exp(-max(rim,0.)*48.);
    vec3 rear=mix(vec3(.005,.004,.017),iris*.068+.009,smoothstep(-.035,.19,p.y));
    vec2 cell=fract((p.xy+1.)*149.)-.5;
    float mesh=(1.-smoothstep(.23,.44,length(cell)))*(1.-smoothstep(.001,.005,aa));
    rear+=.009*mesh;
    float sheen=smoothstep(.02,.112,p.y+.14*p.x);
    vec3 lens=rear+ref*(.082+.16*sheen);
    lens+=iris*(.31*pulse+.05*sheen);
    lens+=eye*(iris*1.14+vec3(.63,.60,.59)*smoothstep(-.045,.066,xy.y))*(.93+.07*mesh);
    float flare=abs(p.y-(.106-.047*p.x-.33*p.x*p.x));
    lens+=vec3(.21,.22,.35)*exp(-flare*60.)*sheen;
    lens+=vec3(.49,.76,1.)*pow(1.-max(0.,dot(N,V)),4.)*.56;
    return lens;
  }
  void main(){
    vec3 N=normalize(n),V=normalize(cameraPosition-world);
    vec3 L=normalize(vec3(-.64,.97,.56)+V*.22);
    vec3 R=reflect(-V,N);
    vec3 ref=vec3(.16,.22,.28)*smoothstep(-.6,.96,R.y);
    #ifdef PROBE
      ref=min(textureCube(probe,R).rgb,vec3(1.4));
    #endif
    float facing=clamp(dot(N,V),0.,1.);
    float side=pow(1.-facing,3.);
    float metal=smoothstep(1.12,1.55,kind);
    float clear=kind<-.5?.92:smoothstep(.12,1.,kind);
    float key=max(.0,dot(N,L));
    vec3 base=rgb;
    if(kind<-.5){
      float front=smoothstep(.07,.3,p.z);
      float under=smoothstep(.138,.27,p.y);
      base*=1.-.49*under;
      base*=1.-.35*front*exp(-max(0.,abs(p.y-.037)-.134)*30.);
      base*=.76+.24*smoothstep(-.34,-.025,p.y);
      // Recessed fine mould line around the back shell.
      float seam=abs(p.z+.078);
      float aa=max(.001,fwidth(p.z));
      base*=1.-.32*(1.-smoothstep(.001,.002+aa,seam))*min(1.,.003/aa);
      base+=.057*exp(-abs(seam-.004)*350.)*min(1.,.003/aa);
    }
    vec3 light=mix(vec3(.28,.24,.31),vec3(.61,.62,.76),N.y*.5+.5);
    light+=vec3(.71,.655,.596)*key;
    float shine=pow(max(.0,dot(normalize(V+L),N)),mix(58.,164.,clear));
    float strip=exp(-abs(R.x+.61)*48.)*smoothstep(.05,.4,R.y);
    float soft=pow(max(0.,dot(R,normalize(vec3(.94,.54,.14)))),34.);
    vec3 col=base*light;
    vec3 coat=vec3(1.,.89,.77)*(.28*shine+.20*strip)+vec3(.7,.84,1.)*.27*soft;
    col+=clear*(coat+ref*(.042+.22*side));
    col+=vec3(.080,.11,.15)*side*(.72+clear);
    col=mix(col,base*(.29+ref*1.22+smoothstep(.02,.09,R.y)*.25)+coat*1.65,metal);
    if(kind>2.5)col=display(ref,N,V);
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`;
export function vinylFinish(uniforms){
  return new T.ShaderMaterial({uniforms,defines:uniforms.probe.value?{PROBE:1}:{},vertexShader,fragmentShader});
}
