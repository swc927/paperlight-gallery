// Moving light falls on a separate transparent cover. No print pixels or
// hit geometry are changed. All time-dependent effects use the theatre clock.
import {Uniform} from 'three';
export const glassFinish=new Uniform(1);
export const glazingFrag=`
  uniform float time,finish;
  uniform vec3 cue;
  varying vec3 world,n;
  varying vec2 st;
  float bell(float x){return exp(-x*x);}
  float sparkle(vec2 q,float size){
    vec2 p=abs(q)/size;
    float beam=exp(-min(p.x,p.y)*9.-max(p.x,p.y)*.97);
    return min(1.,beam*1.25+.72*exp(-dot(p,p)*12.));
  }
  void main(){
    if(finish<.5)discard;
    vec3 V=normalize(cameraPosition-world);
    vec3 R=reflect(-V,n);
    float facing=clamp(dot(n,V),0.,1.);
    float fresnel=pow(1.-facing,3.);
    vec3 gold=vec3(1.,.88,.66);
    vec3 wash=mix(mix(gold,vec3(.64,.86,1.),cue.x),vec3(1.,.70,.72),cue.y);
    // Project the opposite row of warm wall sconces into the clear coat.
    float lamp=0.;
    if(abs(n.x)>.9&&abs(R.x)>.12){
      vec3 p=world+R*(13.07/abs(R.x));
      float dz=mod(p.z+1.5,3.)-1.5;
      lamp=bell(dz*5.)*bell((p.y-2.4)*2.85)*(1.-smoothstep(9.,9.6,abs(p.z)));
    }
    vec2 e=min(st,1.-st);
    float rim=min(e.x,e.y);
    float edge=exp(-35.*rim);
    float bevel=bell((rim-.009)*240.);
    float pixel=max(fwidth(st.x),fwidth(st.y));
    // Oblique bands follow the eye. A smooth moving highlight sweeps the
    // glaze periodically, offset along each wall like a travelling spotlight.
    float tangent=dot(R,vec3(n.z,0.,-n.x));
    float axis=st.x-.44*st.y-.28;
    float pane=axis+.87*tangent+.51*R.y;
    float soft=bell(5.2*(pane+.15))+.39*bell(19.*(pane-.135));
    float location=n.x*world.z+n.z*world.x;
    float timer=time*.091+.044*location+.013*world.y;
    float pass=axis+.25*tangent-2.3*(fract(timer+.38)-.5);
    float ribbon=bell(10.*pass)+.31*bell(53.*(pass+.082));
    float tint=.5+.5*sin(14.*pass+2.*st.y+R.x);
    vec3 nacre=mix(vec3(.59,.90,1.),vec3(1.,.84,.62),tint);
    float upper=bell(2.1*(st.x-.48))*bell(5.*(1.-st.y));
    float wave=.55+.45*sin(time*.78+location*1.7);
    float pin=sparkle(st-vec2(.115+.033*tangent,.891-.035*R.y),.022)*pow(wave,5.);
    pin+=sparkle(st-vec2(.894-.021*tangent,.181+.042*R.y),.017)*pow(1.-wave,5.);
    pin*=1.-smoothstep(.006,.035,pixel);
    float reflected=(.071+.077*fresnel)*soft+.19*lamp;
    float sweep=ribbon*(.116+.036*cue.z);
    float contour=edge*(.125+.15*upper)+.27*bevel+.048*upper;
    #ifdef MINI
      reflected*=.5;
      sweep*=.53;
      contour*=.61;
      pin*=.7;
    #endif
    vec3 colour=(vec3(.89,.96,1.)*reflected+nacre*sweep+wash*contour+gold*pin);
    float strength=reflected+sweep+contour+pin;
    // The lightbox remains readable from the aisle, including its darkest prints.
    gl_FragColor=vec4(colour/max(strength,.0001),min(strength,.34+.38*pin));
    #include <colorspace_fragment>
  }`;
