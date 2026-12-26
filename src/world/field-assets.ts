import * as THREE from 'three'
import { night, snowFree } from '../data/scenery'
import { addPlumes } from './plume'
import credits from '../data/field-credits.json'
import southModels from '../data/south-models.json'
import { southSites, southTrees, pinLamp, grove } from '../data/south'
import reduced from '../data/field-lod.json'
import resources from '../data/field-assets.json'
import { axisPlinth, byId, gateWorld, gates, westLamps } from '../data/campus'
import type { Prop } from './layout'
import type { Daylight } from './daylight'

const models = {...resources,...Object.fromEntries(Object.entries(southModels).map(([k,v])=>[k,v.levels[0]]))} as Record<keyof typeof resources|keyof typeof southModels,string>
type Key = keyof typeof models
type Site = { key: Key; x: number; z: number; yaw: number; h: number; w: number; y?:number }
const row = (v: number, y: number) => Math.abs(v-y)<.015
// The compact production packet drops source labels. Use the same mapped rows
// in both builds. Do not change a prop's footprint or its collision circle.
export function fieldKey(p: Prop): Key | undefined {
  if(p.kind==='broadleaf'&&southTrees(p.x,p.z))return 'laurel'
  if(p.kind==='lamp'&&pinLamp(p.x,p.z))return 'crook'
  if (p.kind === 'orchard' && p.x >= -301.01 && p.x <= -240.99 && (row(p.z,462)||row(p.z,469))) return 'orchard'
  if (p.kind === 'broadleaf' && p.x >= -150.01 && p.x <= -29.99 && (row(p.z,24.9)||row(p.z,64.5))) return 'laurel'
  if (p.kind === 'lamp' && p.x < -160 && p.x > -202 && p.z >= 80 && p.z <= 129) return 'arc'
}

// Indexed Blender triangles. A record has XYZ in millimetres, sRGB and a
// WorldKit surface code. Decode once, including when the page runs on file://.
function geometry(encoded: string, key?: Key) {
  const raw=Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0))
  const data=new DataView(raw.buffer), n=data.getUint32(0,true)
  const position=new Float32Array(n*3),color=new Uint8Array(n*3),surface=new Uint8Array(n*3)
  for(let i=0, off=4;i<n;i++,off+=10){
    for(let j=0;j<3;j++){
      position[i*3+j]=data.getInt16(off+j*2,true)*.001
      color[i*3+j]=raw[off+6+j]
    }
    const kind=surface[i*3]=raw[off+9]
    // Canopy exposure is in the source mesh's frame. A small shrub shares
    // the same instance data and still collects snow above its own shoulders.
    if(kind===19||kind===20) {
      const y=position[3*i+1]
      surface[i*3+1]=Math.round(255*THREE.MathUtils.clamp(
        kind===20 ? y : key==='laurel' ? (y-2.6)/4.5 : y/.83,0,1))
    }
    if (night) {
      const rgb = data.getUint32(off+6,false) >>> 8
      if (key==='letters' && rgb===0xf4f5f6) surface[i*3]=21
      // The gate pack stores glass without pane UVs. Resolve the
      // openings by their local dimensions rather than sampling (0,0).
      if (key==='lodge' && rgb===0x64868c) surface[i*3]=29
      if ((key==='crook' && rgb===0xf4f5f6) || (key==='pathLight' && rgb===0xdddcd6)) surface[i*3]=1
    }
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.BufferAttribute(position,3))
  geo.setAttribute('color',new THREE.BufferAttribute(color,3,true))
  geo.setAttribute('surface',new THREE.BufferAttribute(surface,3))
  const index=new Uint16Array(raw.buffer,4+n*10)
  // The Blender pack uses a separate snow material. Filter just those
  // triangles at decode time, preserving the washable white bark and stone.
  let count = 0
  if(snowFree && (key==='laurel'||key==='orchard'||key==='crag'||key==='tablet')){
    for(let i=0;i<index.length;i+=3) {
      const j=3*index[i]
      if(color[j]===243 && color[j+1]===247 && color[j+2]===250)continue
      index[count++]=index[i];index[count++]=index[i+1];index[count++]=index[i+2]
    }
  } else count=index.length
  geo.setIndex(new THREE.BufferAttribute(index.subarray(0,count),1))
  geo.computeBoundingSphere()
  return geo
}

export function fieldSites(props: Prop[]) {
  const sites: Site[]=[]
  const add=(key:Key,x:number,z:number,yaw=0,h=1,w=1)=>sites.push({key,x,z,yaw,h,w})
  const west=gates.find(g=>g.id==='west_gate')!
  for(const {s,u,v} of westLamps){
    const [x,z]=gateWorld(west,u,v)
    add(x< -155?'arc':'pan',x,z,-s*Math.PI/2)
  }
  add('crag',axisPlinth.x,axisPlinth.z,-Math.PI/2)
  const p=byId.hongde
  add('tablet',p.x+54,p.z+21,Math.PI/2)
  add('slot',p.x+55.1,p.z+13.4,Math.PI/2)
  for (const prop of props) {
    const key=fieldKey(prop)
    if(!key)continue
    const {x,z,yaw,crown,size}=prop
    if(key==='orchard')add(key,x,z,yaw,size/3.35,(crown??4.2)/4.2)
    if(key==='laurel')add(key,x,z,yaw,size/7.52,(crown??6.1)/6.7)
    if(key==='crook')add(key,x,z,x<39?Math.PI:0)
    if(key==='arc')add(key,x,z,x< -170?Math.PI:0)
  }
  for(const [k,u,v,yaw] of southSites)add(k,39+u,506.3+v,yaw)
  // Dense verge at the bend. Reuse only the leafy upper part of the crown,
  // with the lower bare trunk entirely below the terrain.
  for(const [u,v,h] of grove)sites.push({key:'laurel',x:39+u,z:506.3+v,y:-h*.406,yaw:v*3,h:h/7.52,w:h/5.31})
  return sites
}


// A single gently bowed surface faces the eye. Never intersect a top sheet
// with the standing tree. The plan projection is reserved for steep views.
// Keep the Blender trunk and scattered individual sprays in the middle tier.
function crownProjection(full:THREE.BufferGeometry, mid:THREE.BufferGeometry, light:Daylight) {
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=512
  const ctx=canvas.getContext('2d')!
  const p=full.getAttribute('position'),c=full.getAttribute('color'),index=full.index!
  const surf=full.getAttribute('surface')
  const ab=new THREE.Vector3(),ac=new THREE.Vector3(),base=new THREE.Vector3()
  for(const top of [false,true]){
    const depth=(i:number)=>top?p.getY(index.getX(i)):p.getZ(index.getX(i))
    const order=Array.from({length:index.count/3},(_,i)=>i*3).sort((a,b)=>depth(a)-depth(b))
    for(const i of order){
      const v=index.getX(i)
      if(top&&p.getY(v)<2)continue
      const mult=.60+p.getY(v)*.045+.078*p.getZ(v)-.047*p.getX(v)
      const rgb=[c.getX(v),c.getY(v),c.getZ(v)]
      if(!snowFree&&surf.getX(v)===19) {
        base.fromBufferAttribute(p,v)
        ab.fromBufferAttribute(p,index.getX(i+1)).sub(base)
        ac.fromBufferAttribute(p,index.getX(i+2)).sub(base)
        const up=Math.abs(ab.cross(ac).normalize().y)
        const {x,y,z}=base
        const drifts=.16*Math.sin(x*4.73+z*2.32+y)+.12*Math.sin(z*6.4-x*1.42-y*4.34)
        const coverage=THREE.MathUtils.smoothstep(.41*up+.63*surf.getY(v)/255+drifts,.50,.79)
        for(let k=0;k<3;k++)rgb[k]=THREE.MathUtils.lerp(rgb[k],.87+k*.046,coverage)
      }
      for(let k=0;k<3;k++)rgb[k]=Math.round(rgb[k]*mult*255)
      ctx.strokeStyle=ctx.fillStyle='rgb('+rgb.join(',')+')'
      ctx.beginPath()
      for(let j=0;j<3;j++){
        const q=index.getX(i+j),x=(top?768:256)+60*p.getX(q),y=top?256+p.getZ(q)*60:511-p.getY(q)*60
        if(j)ctx.lineTo(x,y)
        else ctx.moveTo(x,y)
      }
      ctx.closePath();ctx.fill();ctx.lineWidth=.45;ctx.stroke()
    }
  }
  const tex=new THREE.CanvasTexture(canvas)
  tex.colorSpace=THREE.SRGBColorSpace;tex.userData.snowAUFE=credits.laurel
  const material=new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide,alphaTest:.32,alphaToCoverage:true,vertexColors:true})
  // Use the same coverage intervals as the original leaves. Both the LOD
  // and oblique-to-overhead transition must not render two opaque silhouettes.
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec2 coverageRange; varying vec2 interval;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ninterval=coverageRange;')
    shader.fragmentShader='varying vec2 interval;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`
      #include <alphatest_fragment>
      if (interval.x>0. || interval.y<1.) {
        float sampleAt=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        if(sampleAt<interval.x || sampleAt>=interval.y) discard;
      }
    `)
  }
  light.relight(material,{crown:1})
  function project(top:boolean,branch:boolean){
    const pos:number[]=[],uv:number[]=[],ix:number[]=[],color:number[]=[]
    const nx=branch?6:3,ny=branch?6:3
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const u=i/nx,v=j/ny,x=(u-.5)*512/60,y=v*512/60
      const bend=Math.max(0,1-(x*x+(y-5.2)**2)/14)
      if(top)pos.push(x,5.78+1.25*bend,(.5-v)*512/60)
      else pos.push(x,y,bend*(branch?1.08:.62))
      uv.push((top?.5:0)+.5*u,v)
      color.push(1,1,1)
      if(i&&j){
        const b=pos.length/3-1
        ix.push(b-nx-2,b-nx-1,b,b-nx-2,b,b-1)
      }
    }
    if(branch){
      const attr=mid.getAttribute('position'),rgb=mid.getAttribute('color'),surf=mid.getAttribute('surface')
      for(let i=0;i<mid.index!.count;i+=3){
        const k=mid.index!.getX(i)
        if(surf.getX(k)===19){
          // Skip only the large polygonal cores, retaining small leaf pairs.
          const a=mid.index!.getX(i+1),b=mid.index!.getX(i+2)
          if([a,b].some(q=>Math.hypot(attr.getX(k)-attr.getX(q),attr.getY(k)-attr.getY(q),attr.getZ(k)-attr.getZ(q))>.43))continue
        }
        for(let j=0;j<3;j++){
          const v=mid.index!.getX(i+j)
          ix.push(pos.length/3);pos.push(attr.getX(v),attr.getY(v),attr.getZ(v))
          uv.push(.984,.969)
          color.push(...[rgb.getX(v),rgb.getY(v),rgb.getZ(v)].map(a=>Math.pow(a,2.2)*.85))
        }
      }
    }
    const geo=new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
    geo.setAttribute('color',new THREE.Float32BufferAttribute(color,3))
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(ix)
    geo.userData.snowAUFE=credits.laurel
    return geo
  }
  // Reserve a solid white texel for branches outside both UV domains.
  ctx.fillStyle='#fff';ctx.fillRect(992,0,32,32)
  const front=project(false,false),near=project(false,true),top=project(true,false)
  for(const g of [top]) {
    const uv=g.getAttribute('uv')
    for(let i=0;i<uv.count;i++)uv.setXY(i,Math.min(uv.getX(i),.96),uv.getY(i))
  }
  const proxy=new THREE.IcosahedronGeometry(1,1).scale(3.13,2.39,3.04).translate(0,5.03,0)
  proxy.setAttribute('surface',new THREE.BufferAttribute(new Uint8Array(proxy.attributes.position.count*3),3))
  proxy.setAttribute('color',new THREE.BufferAttribute(new Uint8Array(proxy.attributes.position.count*3),3,true))
  proxy.userData.snowAUFE=credits.laurel
  return {front,top,near,material,proxy,mid}
}

export function addFieldAssets(scene:THREE.Scene,props:Prop[],light:Daylight,mobile:boolean){
  const sites=fieldSites(props)
  const updatePlumes=addPlumes(scene,props,light,geometry,mobile)
  const matrix=new THREE.Matrix4(), scale=new THREE.Vector3()
  // Use the same source at three resolutions, including for cached light maps.
  const groups=(Object.keys(models) as Key[]).map(key=>{
    const entries=sites.filter(p=>p.key===key), geo=geometry(models[key],key)
    const gate=southModels[key as keyof typeof southModels]
    const tiers=gate?gate.levels.slice(1):reduced[key as keyof typeof reduced]
    const batch=(g:THREE.BufferGeometry)=>{
      const ranges=new THREE.InstancedBufferAttribute(new Float32Array(entries.length*2),2)
      g.setAttribute('coverageRange',ranges)
      const mesh=new THREE.InstancedMesh(g,light.material,entries.length)
      mesh.name='Blender/'+key
      mesh.userData.snowAUFE=g.userData.snowAUFE=gate?.snowAUFE??credits[key as keyof typeof resources]
      mesh.frustumCulled=false
      mesh.layers.enable(1)
      if (mobile && (key === 'laurel' || key === 'crag')) mesh.layers.enable(3)
      mesh.count=0
      scene.add(mesh)
      return {mesh,ranges}
    }
    const levels=[batch(geo),...tiers.map(str=>batch(geometry(str,key)))]
    levels.forEach(({mesh},i)=>{mesh.userData.level=i})
    const tree=key==='laurel'||key==='orchard'
    const refs=entries.map(({x,z,yaw,h,w,y=0})=>{
      const m=matrix.makeRotationY(yaw).scale(scale.set(w,h,w)).setPosition(x,y,z).clone()
      return {m,x,y,z,h,w,bounds:geo.boundingSphere!.clone().applyMatrix4(m)}
    })
    const distant=key==='laurel'&&mobile?crownProjection(geo,levels[1].mesh.geometry,light):null
    const far=levels[2].mesh,shadow=far.geometry
    if (distant) {
      distant.proxy.setAttribute('coverageRange',levels[2].ranges)
      distant.near.setAttribute('coverageRange',levels[1].ranges)
      distant.front.setAttribute('coverageRange',levels[2].ranges)
      // Two views of the same far LOD. A pan or a tilt at a fixed point
      // never changes them. Only elevation relative to each tree blends them.
      const top=batch(distant.top)
      top.mesh.userData.level=2
      top.mesh.userData.planView=true
      const plan:THREE.InstancedMesh=top.mesh
      plan.material=distant.material
      levels.push(top)
      far.addEventListener('dispose',()=>{
        // Cached light-map proxies are detached between shadow passes.
        for(const geo of [distant.mid,shadow,distant.proxy,distant.near,distant.front])
          if(geo!==far.geometry&&geo!==levels[1].mesh.geometry)geo.dispose()
      })
    }
    return {key,levels,refs,tree,distant,shadow}
  })
  const clip=new THREE.Matrix4(),frustum=new THREE.Frustum()
  return (camera:THREE.Camera,low:boolean,over:boolean,origin?:THREE.Vector3)=>{
    updatePlumes(camera,low,over,origin)
    const high=over?1:THREE.MathUtils.smoothstep(camera.position.y,55,80)
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(const {key,levels,refs,tree,distant,shadow} of groups){
      if(distant){
        const middle:THREE.InstancedMesh=levels[1].mesh
        middle.geometry=origin?distant.mid:distant.near
        middle.material=origin?light.material:distant.material
        const far:THREE.InstancedMesh=levels[2].mesh
        far.geometry=origin?(over?distant.proxy:shadow):distant.front
        far.material=origin?light.material:distant.material
      }
      for(const g of levels)g.mesh.count=0
      for(const {m,x,y,z,w,h,bounds} of refs){
        if(!frustum.intersectsSphere(bounds))continue
        const d=Math.max(0,bounds.distanceToPoint(origin??camera.position))
        // A campus-wide shadow texel cannot resolve a pole or fine twig.
        if(origin && over && key!=='crag' && key!=='laurel')continue
        if(!mobile && !origin){
          const {mesh,ranges}=levels[0]
          ranges.setXY(mesh.count,0,1)
          mesh.setMatrixAt(mesh.count++,m)
          continue
        }
        // The high camera sees the whole site. Extend the distance limit
        // progressively during ascent, just like the native tree batches.
        const reach=tree||key==='crag'?290:160
        const opacity=origin?1:1-(1-high)*THREE.MathUtils.smoothstep(d,reach*.91,reach*1.09)
        if(opacity<=0)continue
        const near=key==='laurel'?(low?8:13):key==='orchard'?15:key==='crag'?21:25
        const mid=(key==='letters'||key==='grille')?70:low?36:56
        const a=origin?1:Math.max(high,THREE.MathUtils.smoothstep(d,near,near+4))
        // A cache recenter must project the same silhouette at a fixed world
        // point. Pick casters by shadow-map resolution only, never by the
        // distance from the cache origin. View geometry is independent.
        // Far daytime stems omit both diffusers. Keep the reduced lit head
        // and arms at night rather than introducing a floating sprite.
        const keepHead=night&&(key==='crook'||key==='pathLight')
        const b=origin?Number(over||low):keepHead?0:Math.max(high,THREE.MathUtils.smoothstep(d,mid,mid+8))
        const angle=distant&&!origin?(camera.position.y-bounds.center.y)/Math.max(.01,bounds.center.distanceTo(camera.position)):0
        const blend=THREE.MathUtils.smoothstep(angle,.57,.82)
        const top=a*blend, split=top+b*(1-blend)
        for(let i=0;i<levels.length;i++){
          const start=i===0?a:i===1?split:i===2?top:0
          const end=i===0?1:i===1?a:i===2?split:top
          if(start>=end)continue
          const g=levels[i]
          g.ranges.setXY(g.mesh.count,start*opacity,end*opacity)
          if(distant&&!origin&&(i===1||i===2)) {
            matrix.makeRotationY(Math.atan2(camera.position.x-x,camera.position.z-z)).scale(scale.set(w,h,w)).setPosition(x,y,z)
            g.mesh.setMatrixAt(g.mesh.count++,matrix)
          } else g.mesh.setMatrixAt(g.mesh.count++,m)
        }
      }
      for(const g of levels){
        g.mesh.visible=!!g.mesh.count
        if(g.mesh.visible){g.mesh.instanceMatrix.needsUpdate=true;g.ranges.needsUpdate=true}
      }
    }
  }
}
