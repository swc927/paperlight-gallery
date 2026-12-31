import * as T from 'three';

// Cross-section, measured from the edge of the original print. The diffuser,
// velvet, enamel and two radiused bronze rails meet at real mitred corners.
// Closing the sides makes the thickness visible when approaching along a wall.
const profile=[
  [0,.332],[.009,.354,0x261720,.04],[.022,.359,0xffd28a,1],
  [.026,.37,0xb16834,.85],[.052,.372,0xffefc7,0],
  [.058,.348,0xcc803c,.84],[.081,.349,0x231026,.07],
  [.088,.395,0x874220,.84],[.103,.409,0xe79e4f,1],
  [.113,.413,0xffdb8e,1],[.139,.403,0xfec27b,1],
  [.149,.38,0xa76028,.9],[.157,.352,0x7b3e17,.87],
  [.164,.343,0x281316,.05],[.204,.34,0x172e35,.22],
  [.209,.358,0xaf592c,.7],[.218,.361,0xffdc93,1],
  [.221,.355,0xc87135,.91],[.237,.35,0x321b26,.07],
  [.244,.365,0xbb6b31,.91],[.25,.373,0xffd994,1],
  [.261,.374,0xfac278,1],[.277,.361,0xc58847,.93],
  [.281,.342,0x9a492a,.8],[.281,.25,0x472231,.18],
  [.285,.245,0xe8b06c,1],[.285,.208,0x754023,.83],
  [.274,.2,0x130b1a,.09],[.274,.146,0xffd086,0],
  [.26,.14,0x441d2d,.16],[.26,.012,0x150913,.08]
];
const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];

export function salonFrames(){
  const points=[],indices=[],tints=[],p=new T.Vector3(),c=new T.Color();
  function add(matrix,side,y,slot){
    for(let k=1;k<profile.length;k++){
      const [,,tint,shine]=profile[k];
      c.setHex(k===14?(slot===0?0x68213c:slot===1||slot===5?0x123b3d:0x2d2444):tint);
      for(let j=0;j<4;j++){
        const a=points.length/3;
        const vertex=(corner,step)=>{
          const [u,v]=corners[corner%4],[offset,z]=profile[step],radius=side/2+offset;
          p.set(u*radius,y+v*radius,z).applyMatrix4(matrix);
          points.push(p.x,p.y,p.z);tints.push(c.r,c.g,c.b,shine);
        };
        vertex(j,k-1);vertex(j,k);vertex(j+1,k);vertex(j+1,k-1);
        indices.push(a,a+1,a+2,a,a+2,a+3);
      }
    }
  }
  function finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('lacquer',new T.Float32BufferAttribute(tints,4));
    g.setIndex(indices);g.computeVertexNormals();
    // One opaque pass for all six frames. Reflections follow the eye and
    // pick up the chandelier and sconces without another reflection camera.
    const m=new T.ShaderMaterial({
      vertexShader:`
        attribute vec4 lacquer;
        varying vec4 coat;
        varying vec3 at,face;
        void main(){
          coat=lacquer;
          at=position;face=normal;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec4 coat;
        varying vec3 at,face;
        float glint(float x){return 1./(1.+x*x);}
        void main(){
          vec3 base=coat.rgb;
          if(coat.a>.0){
            vec3 n=normalize(face);
            vec3 v=normalize(cameraPosition-at);
            vec3 ray=reflect(-v,n);
            vec3 h=normalize(vec3(0.,5.,-.7)-at);
            float d=dot(h,n)*.42+.76;
            float f=pow(clamp(1.-dot(v,n),0.,1.),3.);
            float jewels=pow(max(dot(ray,h),0.),49.);
            float lamps=glint(9.*(ray.y-.095))*
              pow(.5+.5*cos(16.*atan(ray.z,ray.x)),4.);
            float band=ray.y+.16*sin(6.*ray.x+ray.z*.7);
            float sheen=.52+.65*band+.81*glint(12.*(band-.45))+.27*glint(28.*(band+.32));
            base*=d*mix(1.,max(.16,sheen),coat.a);
            base+=vec3(1.,.75,.43)*coat.a*(.18*f+1.24*jewels+.56*lamps);
          }
          gl_FragColor=vec4(base,1.);
          #include <colorspace_fragment>
        }`
    });
    const mesh=new T.Mesh(g,m);
    mesh.name='PhantaBear · Gilded lightboxes';
    return mesh;
  }
  return {add,finish};
}
