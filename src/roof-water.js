// One colour pass for water. The reflected sightline intersects the same
// cylindrical city as the sky. No second scene render or screen-sized buffer.
import * as T from 'three';
import {bayRadius} from './roof-bay.js';

function rippleField(){
  const pixels=new Uint8Array(256*256*4);
  const {sin,cos}=Math;
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const s=x*Math.PI/128,t=y*Math.PI/128,i=(y*256+x)*4;
    const a=sin(3*s+4*t+.4*cos(3*t))+.48*cos(5*s-9*t+.9*sin(2*s))+.29*sin(10*s+11*t);
    const b=cos(5*t+2*s+.96*sin(2*s-4*t))+.54*sin(9*t-3*s)+.28*sin(15*t+9*s);
    pixels[i]=128+a*68;
    pixels[i+1]=128+b*67;
    pixels[i+2]=255*Math.pow(.5+.5*cos(12*t+2*sin(6*s+3*t)+1.4*sin(4*s-9*t)),9);
    pixels[i+3]=255;
  }
  const texture=new T.DataTexture(pixels,256,256);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.generateMipmaps=true;texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;texture.needsUpdate=true;
  return texture;
}

export function infinityWater(scene,city,mobile){
  const waves=rippleField();
  const uniforms={town:{value:city},waves:{value:waves},time:{value:0},detail:{value:1}};
  const material=new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      varying vec3 place;
      varying vec3 horizon;
      varying float slope;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        place=p.xyz;
        vec3 v=p.xyz-cameraPosition;
        v.y=abs(v.y);
        vec3 ray=v/max(.04,length(v.xz));
        float proj=dot(ray.xz,p.xz);
        float R=${bayRadius.toFixed(1)};
        float t=-proj+sqrt(proj*proj-dot(p.xz,p.xz)+R*R);
        horizon=p.xyz+ray*t;
        slope=ray.y;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      uniform sampler2D town,waves;
      uniform float time,detail;
      varying vec3 place;
      varying vec3 horizon;
      varying float slope;
      void main(){
        vec2 p=place.xz;
        vec2 tide=vec2(time*.014,-time*.018);
        vec3 n=texture2D(waves,p*vec2(.092,.145)+tide).rgb;
        vec3 m=texture2D(waves,p*vec2(.157,.236)-tide*vec2(.64,1.2)).rgb;
        vec2 ripple=n.xy-.5+(m.xy-.5)*.7;
        float coast=min(9.-abs(p.x),6.-abs(p.y+4.));
        vec2 proj=vec2(.5+atan(horizon.x,-horizon.z)/6.2831853,.34375+horizon.y*.009645);
        vec2 lens=proj+ripple*vec2(.008,.045);
        vec3 sky=texture2D(town,lens).rgb;
        if(detail>.5)sky=.58*sky+.21*(texture2D(town,lens+vec2(.00042,.0013)).rgb+
          texture2D(town,lens-vec2(.00042,.0013)).rgb);
        float sparkle=dot(sky,vec3(.25,.56,.19));
        vec3 colour=vec3(.0015,.17,.227);
        float wash=clamp(1.-slope*1.3,0.,1.);
        float edge=exp(-coast*1.6);
        float lamp=max(0.,1.-length(vec2((fract(p.x/3.)-.5)*1.45,coast*.58)));
        vec2 tile=fract((p+ripple*.048)*4.5);
        float mortar=1.-smoothstep(0.,.12,min(tile.x,tile.y));
        colour*=.89-mortar*.11+.15*ripple.y;
        colour+=vec3(.0,.16,.14)*(n.z*.58+m.z*.3)*(.42+edge);
        colour+=vec3(.03,.48,.4)*edge+vec3(.16,.55,.42)*lamp*lamp*edge;
        colour=mix(colour,sky*vec3(.87,1.14,1.23),.26+.50*wash);
        colour+=vec3(.006,.049,.10)+vec3(.002,.19,.22)*edge;
        colour+=sky*min(2.,sparkle*4.)*(.8+.58*ripple.x)*wash;
        colour+=vec3(.6,1.,1.)*smoothstep(.77,1.1,ripple.y)*(.58+.52*edge);
        gl_FragColor=vec4(colour,1.);
        #include <colorspace_fragment>
      }`
  });
  const pool=new T.Mesh(new T.PlaneGeometry(18,12,48,32),material);
  pool.rotation.x=-Math.PI/2;
  pool.position.set(0,-.026,-4);
  scene.add(pool);
  return {
    step(t,low){uniforms.time.value=t;uniforms.detail.value=mobile||low?0:1},
    dispose(){waves.dispose()}
  };
}
