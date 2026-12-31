// Four flown lanterns and two pairs of footlights. All positions use the
// theatre's world coordinates, including the centre of its raised oval deck.
import * as T from 'three';
import {concertSet} from './concert-set.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const H=Math.PI/2,deck=.679;
const steel=0x282337,brass=0xbd8244,ebony=0x161221;
const V=(...p)=>new T.Vector3(...p);

// Turn the lens hood, heatsink, vents, trunnions and collar as one rigid
// head. The yoke below is a separate part because it pans without tilting.
function lantern(){
  const pieces=[];
  function add(g,colour){
    const flat=g.toNonIndexed(),n=flat.attributes.position.count;
    flat.deleteAttribute('uv');
    const rgb=new Float32Array(n*3),c=new T.Color(colour);
    for(let i=0;i<n;i++)c.toArray(rgb,i*3);
    flat.setAttribute('color',new T.BufferAttribute(rgb,3));
    pieces.push(flat);
  }
  function barrel(start,end,a,b,c){
    add(new T.CylinderGeometry(b,a,end-start,24).rotateX(H).translate(0,0,(start+end)*.5),c);
  }
  barrel(-.25,-.12,.137,.199,steel);
  barrel(-.12,.115,.197,.19,ebony);
  barrel(.115,.223,.19,.16,steel);
  barrel(.216,.304,.154,.182,ebony);
  barrel(.302,.316,.182,.182,brass);
  barrel(.315,.33,.166,.166,steel);
  for(let i=0;i<5;i++)barrel(-.24+.024*i,-.227+.024*i,.157+i*.013,.162+i*.013,ebony);
  for(const s of [-1,1]){
    add(new T.CylinderGeometry(.087,.087,.12,18).rotateZ(H).translate(s*.22,0,0),steel);
    add(new T.CylinderGeometry(.047,.047,.035,18).rotateZ(H).translate(s*.272,0,0),brass);
  }
  return mergeGeometries(pieces);
}

const additive={
  blending:T.AdditiveBlending,transparent:true,depthWrite:false
};
function shafts(clock,count){
  const skin=new T.CylinderGeometry(1,1,1,36,1,true);
  skin.translate(0,-.5,0).rotateX(-H);
  skin.setAttribute('beam',new T.InstancedBufferAttribute(new Float32Array(2*count),2));
  const material=new T.ShaderMaterial({...additive,uniforms:{clock},vertexShader:`
    attribute vec2 beam;
    varying vec3 tint,radial,axis,world;
    varying float progress,gain;
    void main(){
      progress=position.z;
      tint=instanceColor;
      axis=normalize(instanceMatrix[2].xyz);
      gain=beam.y;
      vec3 p=vec3(position.xy*mix(.125,beam.x,progress),progress);
      radial=mat3(instanceMatrix)*vec3(p.xy,0.);
      world=(instanceMatrix*vec4(p,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
    fragmentShader:`
      uniform float clock;
      varying vec3 tint,radial,axis,world;
      varying float progress,gain;
      void main(){
        vec3 eye=normalize(cameraPosition-world);
        vec3 side=eye-axis*dot(eye,axis);
        // The projected distance across the beam gives a soft profile at
        // oblique angles too. Break the haze into overlapping filaments.
        float crossBeam=dot(cross(axis,normalize(radial)),side)/max(.002,length(side));
        float radius=abs(crossBeam);
        float volume=1.-smoothstep(.14,.98,radius);
        volume*=.70+.3*exp(-6.*radius*radius);
        float rays=.83+.105*cos(crossBeam*19.+clock*.42)+.065*sin(crossBeam*36.-clock*.64);
        float mist=.89+.055*cos(dot(world,vec3(2.,3.,1.))+clock*.54)
                       +.055*sin(dot(world,vec3(-4.,1.,3.))-clock*.72);
        float falloff=.70+1.40*pow(1.-progress,5.);
        float tail=1.-smoothstep(.8,1.,progress);
        gl_FragColor=vec4(tint,gain*volume*mist*rays*falloff*tail);
        #include <colorspace_fragment>
      }`});
  return [skin,material];
}

function pools(clock){
  // Project a feathered, rotating iris in the same plane as the rug. The
  // side ratio for each ellipse is the secant of its incidence angle.
  const m=new T.ShaderMaterial({...additive,uniforms:{clock},vertexShader:`
    varying vec2 local,deck;
    varying vec3 tint;
    void main(){
      local=position.xy*2.;
      tint=instanceColor;
      vec4 p=instanceMatrix*vec4(position,1.);
      deck=(p.xz+vec2(0.,11.48))/vec2(5.92,2.46);
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,fragmentShader:`
    varying vec2 local,deck;
    varying vec3 tint;
    uniform float clock;
    void main(){
      float r=length(local),a=atan(local.y,local.x+.00001);
      float petals=cos(a*9.+clock*.58-1.25*r);
      float ripple=.54+.23*petals;
      float corona=1.-smoothstep(.03,.10,abs(r-ripple));
      float edge=1.-smoothstep(.88,.995,length(deck));
      float gobo=(.24+.22*petals+.54*corona)*smoothstep(.07,.38,r);
      float fill=(1.-smoothstep(.185,1.,r))*(.32+.78*gobo);
      gl_FragColor=vec4(tint,edge*fill);
      #include <colorspace_fragment>
    }`});
  return [new T.PlaneGeometry(),m];
}

// Soft source bloom plus a small, sharp core. Use a camera-facing plane
// so the apparent size is correct in the floor mirror and portrait probe.
function bloom(){
  const m=new T.ShaderMaterial({...additive,vertexShader:`
    varying vec2 st;
    varying vec3 tint;
    varying float strength;
    void main(){
      vec3 origin=instanceMatrix[3].xyz;
      vec3 axis=normalize(instanceMatrix[2].xyz);
      vec4 eye=viewMatrix*vec4(origin,1.);
      st=2.*position.xy;
      tint=instanceColor;
      strength=.48+.52*smoothstep(-.65,.78,dot(axis,normalize(cameraPosition-origin)));
      eye.xy+=position.xy*2.35;
      eye.z+=.14;
      gl_Position=projectionMatrix*eye;
    }`,fragmentShader:`
    varying vec2 st;
    varying vec3 tint;
    varying float strength;
    void main(){
      float r=length(st);
      float glint=exp(-min(abs(st.x),abs(st.y))*92.-6.*r);
      float halo=pow(max(0.,1.-r),4.);
      gl_FragColor=vec4(tint,strength*(.66*halo+glint*.9+1.05*exp(-r*r*57.)));
      #include <colorspace_fragment>
    }`});
  return [new T.PlaneGeometry(),m];
}

export function stageLights(scene,kit,halo){
  const lights=[];
  for(const side of [-1,1]){
    for(const [i,x,y,z] of [[0,3.16,8.92,-7.22],[1,5.15,7.74,-7.69],
      [2,4.9,1.13,-10.74],[3,2.68,1.13,-12.13]]){
      const X=side*x,fly=i<2,k=fly?1:-1;
      // Swivel chassis and the two hanging points above each flown lamp.
      kit.box(ebony,X,y+k*.395,z,.68,.135,.46);
      kit.box(brass,X,y+k*.352,z,.69,.025,.475);
      kit.post(steel,X,y+k*.31,z,.183,.064);
      if(fly){
        // The inboard drops pass through the dome ring. The outboard
        // pair clip into the flat soffit above the balcony.
        const bottom=y+.46,top=i===0?10.25:10;
        for(const s of [-1,1]){
          kit.post(steel,X+s*.185,(top+bottom)/2,z,.033,top-bottom);
          kit.post(brass,X+s*.185,bottom+.032,z,.056,.067);
          kit.post(brass,X+s*.185,9.54,z,.056,.087);
        }
        const bars=i===0?1:3,height=(9.54-bottom)/bars;
        for(let j=0;j<bars;j++){
          const a=j%2?1:-1;
          kit.box(steel,X,bottom+height*(j+.5),z,.037,Math.hypot(.37,height),.033,
            0,0,a*Math.atan2(.37,height));
        }
        kit.box(steel,X,9.62,z,.92,.13,.35);
        kit.lamp(0xffc880,X,9.56,z+.165,.88,.018,.044);
      }else{
        for(const s of [-1,1]){
          kit.box(0x0b0912,X+s*.18,deck+.004,z+.012,.091,.02,.436);
          kit.box(steel,X+s*.235,deck+.064,z+.235,.101,.052,.032);
          kit.lamp(0xffb970,X+s*.235,deck+.069,z+.252,.048,.009,.009);
        }
        halo(X,y+.11,z+.045,.91,0xffb271,.22);
      }
      lights.push({side,i,pos:V(X,y,z),flying:fly});
    }
  }

  // Five draw calls including all moving shafts, yokes and light pools.
  function group(name,g,m,n=lights.length){
    const inst=new T.InstancedMesh(g,m,n);
    inst.name=name;inst.frustumCulled=false;
    inst.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(inst);return inst;
  }
  const clock={value:0},performance=concertSet(scene,kit);
  const heads=group('Moving heads',lantern(),
    new T.MeshPhongMaterial({vertexColors:true,shininess:46,specular:0x765439}));
  const forks=group('Swivel arms',new T.BoxGeometry(.054,.36,.108).translate(0,.111,0),
    new T.MeshPhongMaterial({color:steel,specular:0x887267}),lights.length*2);
  const cones=group('Suspended haze',...shafts(clock,lights.length));
  const irises=group('Gobos on the deck',...pools(clock),4);
  const glints=group('Lens flares',...bloom());
  const lamp=new T.SpotLight(0xffe0bc,180,15,.46,.84,2);
  scene.add(lamp,lamp.target);

  const target=V(),direction=V(),pivot=new T.Object3D(),source=V(),right=V();
  const colour=new T.Color(),pool=new T.Color();
  const items=[heads,forks,cones,irises,glints];
  const amber=new T.Color(0xffcb7d),ice=new T.Color(0x72d4ff),pink=new T.Color(0xff779d);
  function update(t,cue){
    const {power,blue,rose}=cue;
    const show=performance(t,cue);
    clock.value=t;
    let footprint=0;
    for(let j=0;j<lights.length;j++){
      const {side:s,i,pos,flying}=lights[j];
      const phase=t*.408+.38*Math.sin(t*.23)+s*.24+show*.72*Math.sin(t*1.51+s*.5+i);
      let width;
      if(i===0){
        target.set(s*(.1+1.57*Math.sin(phase)),deck,-11.36+.54*Math.sin(phase*.85+s));
        width=1.49;
      }else if(i===1){
        target.set(-s*(1.57+1.52*Math.cos(phase*.82)),deck,-10.94+.48*Math.sin(t*.48));
        width=1.05;
      }else if(i===2){
        target.set(s*(2.22+1.25*Math.sin(phase*.74)),7.79,-13.73);
        width=1.01;
      }else{
        target.set(s*(4.71+.57*Math.cos(phase*1.21)),7.31,-13.04);
        width=.67;
      }
      const distance=direction.subVectors(target,pos).length();
      direction.multiplyScalar(1/distance);
      const pan=Math.atan2(direction.x,direction.z);
      pivot.scale.set(1,1,1);
      pivot.rotation.set(flying?0:Math.PI,pan,0,'YXZ');
      right.set(Math.cos(pan),0,-Math.sin(pan));
      for(let k=0;k<2;k++){
        pivot.position.copy(pos).addScaledVector(right,k?.24:-.24);
        pivot.updateMatrix();
        forks.setMatrixAt(j*2+k,pivot.matrix);
      }
      pivot.position.copy(pos);
      pivot.rotation.x=-Math.asin(direction.y);
      pivot.updateMatrix();heads.setMatrixAt(j,pivot.matrix);
      source.copy(pos).addScaledVector(direction,.331);
      pivot.position.copy(source);pivot.scale.z=distance-.331;pivot.updateMatrix();
      cones.setMatrixAt(j,pivot.matrix);glints.setMatrixAt(j,pivot.matrix);

      const pulse=.88+.12*Math.cos(phase*2+i*.81);
      const brightness=(.46+.79*power)*pulse*(1+show*(.38+.32*Math.sin(t*3.1+i)));
      colour.copy(i===1||i===3?ice:amber)
        .lerp(ice,blue*(i%2?.13:.8)).lerp(pink,rose*(i%2?.91:.59));
      if(show)colour.lerp(i%2?pink:ice,show*(.3+.27*Math.sin(t*.63+i*2+s)));
      glints.setColorAt(j,colour);
      if(flying){
        pivot.position.copy(target);pivot.position.y=deck+.007;
        pivot.rotation.set(-H,pan,0,'YXZ');
        pivot.scale.set(width*2,width*2/Math.abs(direction.y),1);
        pivot.updateMatrix();irises.setMatrixAt(footprint,pivot.matrix);
        irises.setColorAt(footprint++,pool.copy(colour).multiplyScalar(brightness*.21));
      }
      if(s===1&&i===0){
        lamp.position.copy(source);
        lamp.target.position.copy(target);
        lamp.color.copy(colour).lerp(amber,.24);
        lamp.intensity=215+90*power+show*72;
      }
      cones.setColorAt(j,colour);
      cones.geometry.attributes.beam.setXY(j,width,brightness*(flying?.242:.272));
    }
    for(const inst of items){
      inst.instanceMatrix.needsUpdate=true;
      if(inst.instanceColor)inst.instanceColor.needsUpdate=true;
    }
    cones.geometry.attributes.beam.needsUpdate=true;
  }
  update(0,{blue:0,rose:0,power:.65});
  return update;
}
