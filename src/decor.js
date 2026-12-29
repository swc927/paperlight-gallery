// All dimensions are metres. Each material gets one vertex-coloured batch.
import * as T from 'three'

const TAU = 2 * Math.PI
const v = (x, y, z) => new T.Vector3(x, y, z)
const yUp = v(0, 1, 0)
const hue = n => new T.Color(n)
const tint = (c, k) => hue(c).multiplyScalar(k)
const plus = (p, u, scale) => p.clone().addScaledVector(u, scale)
const polar = (a, r, y) => v(r*Math.cos(a), y, r*Math.sin(a))
const rng = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)

class Batch {
  vertices = []
  colors = []
  indices = []

  point(p, c) {
    if (!c.isColor) c = hue(c)
    this.vertices.push(p.x,p.y,p.z)
    this.colors.push(c.r,c.g,c.b)
    return this.vertices.length / 3 - 1
  }

  tri(a,b,c,clr) {
    this.indices.push(this.point(a,clr), this.point(b,clr), this.point(c,clr))
  }

  quad(a,b,c,d,ca,cb=ca,cc=cb,cd=ca) {
    const n = this.point(a,ca)
    this.point(b,cb); this.point(c,cc); this.point(d,cd)
    this.indices.push(n,n+1,n+2, n,n+2,n+3)
  }

  finish(group, material='matte') {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.vertices, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    const opts = {vertexColors:true, side:T.DoubleSide}
    const m = material === 'glaze' ?
      new T.MeshPhongMaterial({...opts, shininess:36, specular:0x474038}) :
      material === 'ink' ? new T.MeshBasicMaterial(opts) :
      new T.MeshLambertMaterial(opts)
    group.add(new T.Mesh(g, m))
  }
}

// Smoothly taper a branch along a hand-drawn centre line.
function stem(wood, path, base, tip, bark, sides=6, steps=5) {
  const curve = new T.CatmullRomCurve3(path)
  let lateral = v(-.24,0,1).normalize()
  const stripes = Array.from({length:sides}, (_,i) => .95+.17*Math.sin(i*4.3))
  for (let i=0; i<=steps; i++) {
    const t = i / steps, center = curve.getPoint(t), tangent = curve.getTangent(t)
    const across = tangent.clone().cross(lateral).normalize()
    lateral = across.clone().cross(tangent).normalize()
    const R = tip+(base-tip)*Math.pow(1-t,1.22)
    for (let j=0; j<sides; j++) {
      const a = TAU*j/sides
      const p = plus(center, lateral, Math.cos(a)*R).addScaledVector(across, Math.sin(a)*R)
      const n = wood.point(p, tint(bark, stripes[j]*(.78+.27*t)))
      if (i) {
        const m = j === sides-1 ? n-j : n+1
        wood.indices.push(n-sides,m-sides,m, m,n,n-sides)
      }
    }
  }
  return curve
}

function vessel(group, large) {
  const glaze = new Batch(), brass = 0xd99745, light = 0xfbd482
  const wall = large ? 0x5baba4 : 0xf6e8d4, low = large ? 0x216068 : 0xb69777
  const scale = large ? 1 : .66
  // radius, height and glaze colour along the profile, from foot to soil.
  const profile = [
    [.32,0,low],[.34,.028,brass],[.34,.05,light],[.32,.066,low],
    [.31,.105,low],[.36,.145,low],[.415,.26,wall],[.443,.415,wall],
    [.45,.534,wall],[.452,.54,brass],[.452,.553,light],[.447,.559,wall],
    [.44,.582,wall],[.454,.59,light],[.455,.612,brass],[.445,.62,light],
    [.408,.62,light],[.398,.595,low],[.397,.558,0x452f38],[0,.559,0x463136]
  ]
  const radialSegments = large ? 96 : 64
  for (let j=1; j<profile.length; j++) {
    const [r,y,c] = profile[j-1], [s,h,d] = profile[j]
    const point = (n,r,y) => polar(TAU*n/radialSegments,scale*(r+(n%2 && y>=.145 && y<=.415 ? .005 : 0)),scale*y)
    for (let i=0;i<radialSegments;i++) {
      const k = (i%2 && j>=5 && j<=8) ? .89 : 1
      glaze.quad(point(i,r,y),point(i,s,h),point(i+1,s,h),point(i+1,r,y),tint(c,k),tint(d,k))
    }
  }
  if (large) {
    for(let j=0; j<32; j++) {
      const a = TAU*j/32
      const P = (angle,y) => polar(angle, .451+(y-.416)*.06, y)
      const length = j%2 ? .045 : .115
      glaze.quad(P(a-.037,.472), P(a,.529), P(a+.037,.472), P(a,.472-length),
        brass,light,light,brass)
    }
  }
  glaze.finish(group,'glaze')
}

// Irregular five-lobed fans. Pigment pools at the centre of each blossom.
function flower(batch, p, axis, radius, shade, rand) {
  const u = v(0,0,1).cross(axis).normalize(), w = axis.clone().cross(u)
  const spin = rand()*TAU
  const start = batch.point(p, shade.clone().lerp(hue(0xaa2457),.67))
  const edge = shade.clone().lerp(hue(0xfff6ef),rand()*.25)
  for(let i=0; i<5; i++) {
    const s = spin+i*TAU/5, h = radius*(.26+.38*rand()), r = radius*(.8+.26*rand())
    for(const [da,rad,height,col] of [[-.63,.45,.25,shade],[-.35,.96,.8,edge],[0,.9,1,shade],[.35,1,.78,edge]]) {
      const pt = plus(p,axis,h*height).addScaledVector(u,Math.cos(s+da)*r*rad).addScaledVector(w,Math.sin(s+da)*r*rad)
      const k = batch.point(pt,col)
      batch.indices.push(start,k,k===start+20 ? start+1 : k+1)
    }
  }
  if(rand()>.49) {
    const q = plus(p,axis,radius*.17)
    batch.tri(plus(q,u,radius*.13),plus(q,u,-radius*.13),plus(q,w,radius*.22),0xffdd87)
  }
}

export function blossom(seed=1) {
  const group = new T.Group(), rand = rng(seed), bark = new Batch(), bloom = new Batch()
  group.name = 'Flowering cherry'
  vessel(group,true)
  const swatch = [0xa82855,0xc73b69,0xe4537b,0xf57f9c,0xff92aa,0xffb2c5,0xffc5ce,0xffd7d7,0xffe2e3,0xfff3ee].map(hue)
  const jitter = (x,y,z) => v((rand()-.5)*2*x,(rand()-.5)*2*y,(rand()-.5)*2*z)
  const wood = (path,a,b=.005) => stem(bark,path,a,b,0x613549,a>.09?12:7,Math.max(3,path.length*2))
  for (let i=0;i<8;i++) {
    const a = i*TAU/8
    wood([v(0,.75,0),polar(a,.143,.595),polar(a,.29,.548)],.058,.013)
  }
  const spine = [[0,.53,0],[-.05,.89,.01],[-.205,1.21,.085],[-.165,1.45,.02],[.112,1.76,-.07],[.21,1.94,-.084],[.157,2.22,0],[.04,2.55,.113],[.17,2.91,.05],[.022,3.13,0]].map(p=>v(...p))
  wood(spine,.155,.032)
  // These fans stagger in height, leaning alternately towards and away from the viewer.
  const sprays = [
    [2,[-.5,1.48,-.04],[-.88,1.59,.08],[-1.18,1.95,.17]],
    [3,[-.23,1.74,.23],[-.53,1.91,.43],[-.81,2.13,.55]],
    [4,[.4,1.91,-.19],[.78,2.02,-.13],[1.15,2.36,-.16]],
    [4,[.42,1.87,.21],[.59,1.99,.46],[.89,2.14,.59]],
    [5,[.18,2.18,-.32],[-.11,2.37,-.55],[-.26,2.6,-.72]],
    [6,[-.2,2.28,.04],[-.78,2.44,-.09],[-1,2.91,-.19]],
    [6,[.5,2.48,-.22],[.87,2.82,-.22],[1.12,2.99,-.08]],
    [7,[.04,2.78,.35],[-.17,2.92,.56],[-.29,3.04,.64]],
    [8,[.44,3,.26],[.72,3.14,.38],[.84,3.38,.3]],
    [8,[.27,3.19,-.19],[.45,3.24,-.38],[.51,3.56,-.48]],
    [8,[-.11,3.12,-.16],[-.44,3.2,-.31],[-.74,3.41,-.28]],
    [9,[-.08,3.32,.16],[-.3,3.52,.06],[-.32,3.75,-.07]],
    [9,[.02,3.39,.025],[.21,3.51,.085],[.25,3.65,.04]]
  ]
  for (const [index,...coords] of sprays) {
    const path = [spine[index], ...coords.map(p=>v(...p).add(jitter(.042,.04,.04)))]
    const limb = wood(path,index>7?.032:.061)
    const sign = Math.sign(path.at(-1).x)
    for (let j=0;j<9;j++) {
      const f = .25+.75*(j/8), a = limb.getPoint(f)
      const d = jitter(.16,.17,.21).add(v(.127*sign,j%3 ? .119 : -.085,j%2?.073:-.073))
      if(j===8) d.multiplyScalar(.3)
      const end = a.clone().add(d)
      const twig = wood([a,plus(a,d,.5).add(jitter(.05,.04,.035)),end],.015,.002)
      const tier = rand()*.33
      for(let k=0; k<3; k++) {
        const b = twig.getPoint(.32+k*.33)
        const c = b.clone().add(jitter(.118,.09,.101))
        const tip = c.clone().add(jitter(.046,.096,.034))
        stem(bark,[b,c,tip],.004,.0015,0x8b3847,4,2)
        const count = 5+Math.floor(rand()*5)
        for(let n=0;n<count;n++) {
          const dp = jitter(.085,.076,.085)
          const axis = dp.clone().normalize()
          const p = c.clone().lerp(tip,rand()).add(dp)
          const lightness = .18+tier+(p.y-1.6)*.075+(dp.y+.1)*2+.27*(rand()-.6)
          const shade = swatch[T.MathUtils.clamp(Math.floor(lightness*10),0,9)]
          flower(bloom,p,axis,.032+.041*rand(),shade,rand)
        }
      }
    }
  }
  // Petals on the soil vary with the tree but stay still in the wind.
  for(let k=0;k<48;k++) {
    const p = polar(TAU*rand(),.14+rand()*.23,.565+rand()*.007)
    bloom.tri(plus(p,v(1,0,-.5),.019),plus(p,v(-1,0,-.6),.019),plus(p,v(.5,0,1),.028),swatch[4+k%4])
  }
  bark.finish(group)
  bloom.finish(group,'ink')
  return group
}

export function plant(seed=1) {
  const group = new T.Group(), rand=rng(seed), foliage = new Batch()
  group.name = 'Fan palm'
  vessel(group,false)
  const stems = 18
  for(let j=0;j<stems;j++) {
    const a = j*2.39996+rand()*.34, f=j/(stems-1)
    const radial = polar(a,1,0), side = polar(a+Math.PI/2,1,0)
    const reach = .14+f*.46, rise = 1.05-.47*f+.12*(rand()-.6)
    const arch = .12+.29*f
    const q = t => plus(v(0,.37+(rise+arch)*t-arch*t*t*t*1.4,0),radial,.05+reach*t*t)
    const path = [0,.29,.52,.74,.9,1].map(q)
    const tone = hue([0x17625a,0x306f50,0x377c51,0x1d6754,0x478246][j%5]).multiplyScalar(1.2-.58*f)
    stem(foliage,path,.009,.002,0x889751,5,8)
    for (let i=0;i<11;i++) {
      const t = .37+.056*i
      for(const sign of [-1,1]) {
        const start=q(t+.014*rand()), A=.08+.119*Math.sin((i+1)*Math.PI/12)+.023*rand()
        const tangent = q(t+.04).sub(q(t)).normalize()
        const dir = plus(tangent.multiplyScalar(.45+i*.055),side,sign*(1-i*.035)).normalize()
        const perp = new T.Vector3().crossVectors(dir,tangent.clone().addScaledVector(side,sign*.36)).normalize()
        const shift = .019+.013*Math.sin((i+1)*Math.PI/12)
        let last
        for(const u of [0,.25,.62,1]) {
          const middle = plus(start,dir,A*u).addScaledVector(yUp,.038*Math.sin(u*Math.PI)-.085*u*u)
          const offset = tangent.clone().multiplyScalar(shift*Math.sin(u*Math.PI))
          const cut = plus(middle,perp,.009*sign*Math.sin(u*Math.PI))
          const L = cut.clone().add(offset), R = cut.clone().sub(offset)
          if(last) {
            const [l,m,r] = last
            const shade = tint(tone,.67+u*.6)
            foliage.quad(m,middle,L,l,tint(shade,1.46),tint(shade,1.68),shade,shade)
            foliage.quad(r,R,middle,m,tint(shade,.75),tint(shade,.89),shade,shade)
          }
          last=[L,middle,R]
        }
      }
    }
  }
  foliage.finish(group)
  return group
}

export function crane(color=0xffecd3) {
  const group=new T.Group(), paper=new Batch()
  group.name='Folded paper crane'
  const base=hue(color), ridge=v(0,.106,.009), belly=v(0,-.103,.004)
  const throat=v(0,.209,.267), head=v(0,.158,.245), beak=v(0,.164,.369)
  const tail=v(0,.207,-.376)
  for (const s of [-1,1]) {
    const fold=v(s*.073,.019,.005), chest=v(s*.024,.008,.112), back=v(s*.022,.005,-.1)
    const knee=v(s*.008,.188,.256)
    const edge=v(s*.5,.159,-.135), forward=v(s*.155,.032,.105), aft=v(s*.093,.009,-.107)
    const facet=(a,b,c,k)=>paper.tri(a,b,c,tint(base,k))
    facet(belly,fold,chest,.85)
    facet(belly,fold,back,.62)
    facet(fold,ridge,chest,1.16)
    facet(fold,ridge,back,.93)
    facet(chest,belly,head,.67)
    facet(chest,knee,head,.9)
    facet(chest,throat,knee,1.2)
    facet(chest,throat,ridge,.81)
    facet(head,knee,beak,.88)
    facet(knee,throat,beak,1.26)
    facet(tail,back,ridge,1.17)
    facet(tail,back,belly,.83)
    facet(fold,forward,chest,.93)
    facet(fold,back,aft,.67)
    facet(fold,forward,edge,1.14)
    facet(fold,aft,edge,.78)
  }
  paper.finish(group)
  return group
}
