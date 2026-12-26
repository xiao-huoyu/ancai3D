import * as THREE from 'three'
import { buildings, byId, portico, south, tracks } from '../data/campus'
import { artsFootprint } from '../data/arts'
import { crossing } from '../data/minghu'
import { passage } from '../data/south'
import { fieldKey, fieldSites } from './field-assets'
import type { Prop } from './layout'

const width = 2048, height = 2560
const clamp = (n: number) => Math.min(1, Math.max(0, n))

// The map covers 1024 × 1280 world metres. R is the square root of summed
// irradiance, GB the energy-weighted horizontal light direction, A the
// fixture height. One filtered fetch for every receiver, including on phones.
// Keep direction and height premultiplied for smooth fades at pool edges.
function bakeLights(props: Prop[]) {
  const data = new Uint8Array(width * height * 4)
  const trees = props.filter(p => p.kind !== 'lamp' && p.kind !== 'bench' && p.kind !== 'rock')
    .map(p => {
      const shrub = p.size < 2 || p.kind === 'bush' || p.kind === 'globe' || p.kind === 'greenBall'
      const sparse = p.kind === 'twig' || p.kind === 'orchard' || p.kind === 'ginkgo'
      return {
        x:p.x, z:p.z, top:p.size, trunk:shrub ? 0 : Math.min(.38, p.size*.026),
        spread:p.crown ? p.crown*.45 : p.size*(shrub ? .62 : .263),
        base:shrub ? 0 : p.size*(p.kind === 'pine' || p.kind === 'fir' ? .19 : .409),
        opacity:shrub ? .75 : sparse ? .24 : .68,
      }
    })
  // Opaque edges stop incident light, including light from other entrances.
  // Use the campus footprint for each wall, never a single bounding rectangle
  // across an open court. Gate screens have their own local coordinates.
  const walls = buildings.map(b => b.placeId === 'yishu' ? artsFootprint : b.ring).flatMap(ring => ring.map(([x,z],i) => {
    const [u,v] = ring[(i+1)%ring.length]
    return {x,z,dx:u-x,dz:v-z}
  }))
  for (const [a,b] of [[-21.6,-16.65],[-12.6,12.6],[16.65,21.6]]) {
    walls.push({x:south.x+a,z:south.z,dx:b-a,dz:0})
  }

  // Horizontal illumination of a point source is proportional to cos(theta)
  // divided by distance squared. Canopies and shielded fittings have a wider
  // beam along one axis. Fade out the last few percent to limit the bake area.
  function cast(x: number, h: number, z: number, power: number, rx = h, rz = rx, yaw = 0) {
    const ca=Math.cos(yaw), sa=Math.sin(yaw)
    const reach=3.25*Math.max(rx,rz)
    const x0=Math.max(0,Math.floor((x+512-reach)*2)), x1=Math.min(width,Math.ceil((x+512+reach)*2))
    const z0=Math.max(0,Math.floor((z+670-reach)*2)), z1=Math.min(height,Math.ceil((z+670+reach)*2))
    const nearby=trees.filter(t => Math.abs(x-t.x)<reach+t.spread && Math.abs(z-t.z)<reach+t.spread)
    const edges=walls.filter(e => Math.abs(e.x+e.dx*.5-x)<reach+Math.abs(e.dx*.5)
      && Math.abs(e.z+e.dz*.5-z)<reach+Math.abs(e.dz*.5))
    // In each of the eight ray octants, skip trees outside the cone
    // widened by the largest possible penumbra. Round 2 sin(pi/16) up
    // to .391 for the longest chord to either edge. Keep the same order.
    const octants=Array.from({length:8},(_,i)=>{
      const a=Math.PI*(i+.5)/4, c=Math.cos(a), s=Math.sin(a)
      return nearby.filter(t=>{
        const px=t.x-x, pz=t.z-z, slack=.391*Math.sqrt(px*px+pz*pz)
        return c*px+s*pz>=-slack && Math.abs(c*pz-s*px)<Math.max(t.spread,t.trunk+.375)+slack
      })
    })
    for(let j=z0;j<z1;j++) for(let i=x0;i<x1;i++) {
      const dx=i*.5+.25-512-x, dz=j*.5+.25-670-z
      const u=(dx*ca-dz*sa)/rx, v=(dx*sa+dz*ca)/rz
      const q=u*u+v*v
      if(q>=10.5625)continue
      const d2=dx*dx+dz*dz, distance=Math.sqrt(d2)
      // The window only removes the numerical tail. It has zero slope at the
      // limit, so no ring shows where a pool of light ends on the pavement.
      const tail=q/10.5625, window=1-tail*tail
      let energy=power*window*window/((1+q)*Math.sqrt(1+q))
      if(energy<.00009)continue
      for (const e of edges) {
        const denominator=dx*e.dz-dz*e.dx
        if(Math.abs(denominator)<.0001)continue
        const ex=e.x-x, ez=e.z-z
        const t=(ex*e.dz-ez*e.dx)/denominator, s=(ex*dz-ez*dx)/denominator
        if(s>0 && s<1 && t>0 && t<1) {
          energy*=1-.96*clamp((1-t)*distance*1.7)
          break
        }
      }
      // Project each neighbouring tree away from this specific fixture.
      // The height at the crossing distinguishes bare stems, crown and sky.
      // A soft cone grows behind an occluder as the source is extended.
      const a=Math.abs(dx)>Math.abs(dz)?0:1
      const octant=dz<0 ? (dx<0?4+a:7-a) : (dx<0?3-a:a)
      for(const t of octants[octant]) {
        const px=t.x-x,pz=t.z-z
        const f=(dx*px+dz*pz)/Math.max(d2,.0001)
        if(f<=0 || f>1)continue
        const level=h*(1-f)
        if(level>t.top)continue
        const lateral=Math.abs(px*dz-pz*dx)/Math.max(distance,.001)
        const penumbra=.115+.26*(1-f)
        if(t.trunk && level<t.top*.74 && lateral<t.trunk+penumbra)
          energy*=1-.94*clamp((t.trunk+penumbra-lateral)/(penumbra*1.48))
        if(level>t.base && lateral<t.spread) {
          const a=(level-t.base)/(t.top-t.base)*2-1
          const cover=clamp((1-a*a-(lateral/t.spread)**2)*2.36)
          const holes=.78+.155*Math.sin(3.7*dx+5.4*dz)+.11*Math.sin(8.17*dz-4.7*dx)
          energy*=1-t.opacity*cover*holes
        }
      }
      const idx=((height-1-j)*width+i)*4
      const old=data[idx]/180, total=old*old+energy, factor=energy/total
      const prev=old>0 ? (1-factor)/data[idx] : 0
      const inv=1/Math.sqrt(d2+h*h)
      const scale=Math.min(255,Math.round(180*Math.sqrt(total)))
      data[idx]=scale
      data[idx+1]=Math.round(scale*(prev*data[idx+1]+factor*(.5-.5*dx*inv)))
      data[idx+2]=Math.round(scale*(prev*data[idx+2]+factor*(.5-.5*dz*inv)))
      data[idx+3]=Math.round(scale*(prev*data[idx+3]+factor*h/20))
    }
  }
  return {data,cast}
}

// Snow changes meshes but never lamp or footprint coordinates. Retain one
// CPU atlas per live scene and create a fresh WebGL texture on each rebuild.
// Keeping only bytes allows the old GPU bindings and targets to be released.
const baked = new WeakMap<THREE.Scene, Uint8Array<ArrayBuffer>>()
function lightTexture(data: Uint8Array<ArrayBuffer>) {
  const map = new THREE.DataTexture(data,width,height)
  map.name = 'Night · incident light & direction'
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.magFilter = THREE.LinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

export function nightLights(scene: THREE.Scene, props: Prop[]) {
  const previous=baked.get(scene)
  if (previous) return lightTexture(previous)
  const {data,cast}=bakeLights(props)
  let sources=0
  function lamp(x:number,y:number,z:number,power:number,spread=y){
    sources++
    cast(x,y,z,power,spread)
  }
  for (const p of props) {
    if (p.kind !== 'lamp' || fieldKey(p)) continue
    lamp(p.x,(p.elevation??0)+p.size*(3.6/4.2),p.z,.37)
  }
  for (const { key, x, z, yaw, h, w } of fieldSites(props)) {
    function head(dx:number,y:number,power:number,spread=y) {
      lamp(x+Math.cos(yaw)*dx*w,y*h,z-Math.sin(yaw)*dx*w,power,spread*h)
    }
    if (key==='arc') head(-1.89,7.76,.51,7.67)
    if (key==='pan') head(0,3.16,.39,3.62)
    if (key==='slot') head(0,2.43,.35,2.24)
    if (key==='crook') {
      head(1.462,4.48,.49,5.72)
      head(-.64,4.14,.266,4.28)
    }
    if (key==='pathLight') head(0,.54,.37,1.06)
  }
  for (const s of [-1, 1]) {
    for (let i=0; i<6; i++)
      lamp(crossing.x+s*11.25,1.55,177+8.8*i,.49,4.17)
    for (const {x,z,w,d} of tracks) for (const t of [-1,1])
      lamp(x+s*(w*.41-.52),16,z+d*.3*t,.32,18.4)

    // Architectural washes are inferred lighting design, separate from
    // the modelled lamp-head coordinates. No camera-facing emissive cards.
    const west=byId.west_gate
    for (const u of [1.42,4.25,7.08,9.9,14.3,19.1,27.6])
      cast(west.x-2.16,4.9,west.z+s*u,.29,3.16,1.9)
    cast(west.x-4.7,6,west.z+s*8,.13,5.8,6.5)
    for (const v of [-1.65,0,1.65]) cast(west.x-.7-v,2.986,west.z+s*19.185,.212,2.66,3.4)
    for (const u of [1.9,5.7,9.5,11.65,16.9,20.88]) {
      cast(south.x+u*s,3.5,south.z+2.35,.42,2.4,2.96)
      cast(south.x+u*s,3.5,south.z-1.62,.156,2.7,2.32)
    }
    cast(south.x+s*passage,3.8,south.z,.45,3.54,4.87)
    cast(south.x+s*3.2,2.05,south.z+8.99,.426,3.45,2.55)
  }
  for (const b of buildings) {
    if (b.kind==='shop') continue
    const {x,z,yaw,width}=portico(b)
    cast(x+Math.sin(yaw)*2.43,3.9,z+Math.cos(yaw)*2.43,.44,width*.64+1.4,4.7,yaw)
  }
  // The market's shop windows and its strings of lanterns light the lane.
  const market=byId.qingchun_market
  for (const b of buildings) {
    if (b.kind!=='shop') continue
    const s=Math.sign(b.area.x-market.x)
    const front=b.area.x-s*(b.area.w/2+.7)
    for (const v of [-11.4,-3.8,3.8,11.4]) cast(front,1.9,b.area.z+v,.34,2.5,4.1)
  }
  const string=Math.abs(buildings.find(b=>b.kind==='shop')!.area.x-market.x)-5
  for (const v of [-64,-49,-31,-8,8,31,49,64]) for (const u of [-.5,0,.5])
    cast(market.x+u*string,4.55,market.z+v,.10,3.6)
  const lib=byId.library
  // The actual canopy downlights are along the stair landings. Leave the
  // rest of the perimeter dark, especially the unlit faces by the water.
  for (const s of [-1,1]) {
    cast(lib.x+s*34.55,6.77,lib.z,.36,4.54,8.96)
    cast(lib.x,6.5,lib.z+s*24.4,.33,8.3,4.6)
  }
  scene.userData.nightLampCount=sources
  baked.set(scene,data)
  return lightTexture(data)
}
