import * as THREE from 'three'
import { snowFree } from '../data/scenery'
import { pillars } from '../data/campus'
import source from '../data/plume.json'
import credits from '../data/field-credits.json'
import type { Daylight } from './daylight'
import type { Prop } from './layout'

// Estimated patch between the east end of Shensi and the library. Keep a
// clear return towards the bike path, the north tree wells and the main axis.
const west = -73.6, east = -16.8, front = 10.8
const back = (x: number) => -5.2 + 0.0028 * (x + 46) ** 2 + 1.36 * Math.sin((x + 59) * 0.134)
const stamp = source.snowAUFE
function sampler(initial: number) {
  let seed = initial
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function plumeSites(props: Prop[]) {
  const random = sampler(332829)
  const plants: {x:number; z:number; size:number; height:number; yaw:number; tone:number}[] = []
  const inside = props.filter(p=>p.x>west-2 && p.x<east+2 && p.z>-12 && p.z<front+2)
  // Irregular spacing, room around existing tree roots, staggered outer leaves.
  for(let i=0;i<4900;i++){
    const x=west+.53+random()*(east-west-1.06)
    const z=back(x)+.45+random()*(front-back(x)-.94)
    const d=.59+.075*Math.sin(x*.53-z*.65)+.115*random()
    if(inside.some(p=>(x-p.x)**2+(z-p.z)**2<1.32**2))continue
    if(plants.some(p=>(x-p.x)**2+(z-p.z)**2<d*d))continue
    const wave=Math.sin(.67*x-.52*z)+.6*Math.sin(.89*z+.22*x)
    plants.push({x,z,size:.87+.41*random(),height:.85+.2*random()+.07*wave,
      yaw:random()*Math.PI*2,tone:.88+.18*random()+.024*wave})
  }
  return plants
}

// Derive the intermediate and distant sprays from the actual Blender
// triangles, including spaces between stalks. No photographic textures.
function sprayMap(geo:THREE.BufferGeometry) {
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=512
  const ctx=canvas.getContext('2d')!
  const p=geo.getAttribute('position'),c=geo.getAttribute('color'),index=geo.index!
  for(let i=0;i<index.count;i+=3){
    const v=index.getX(i)
    const lum=.73+.21*p.getY(v)+.034*p.getZ(v)
    const frost=snowFree?0:THREE.MathUtils.smoothstep(
      p.getY(v)+.18*Math.sin(p.getX(v)*14+p.getZ(v)*6)+.13*Math.sin(i),.61,1.15)
    const rgb=[c.getX(v),c.getY(v),c.getZ(v)].map((x,k)=>
      Math.round(THREE.MathUtils.lerp(x,.878+.038*k,frost)*255*lum))
    ctx.fillStyle=ctx.strokeStyle='rgb('+rgb.join(',')+')'
    ctx.lineWidth=.64
    ctx.beginPath()
    for(let j=0;j<3;j++){
      const q=index.getX(i+j)
      const u=384+386*p.getX(q),v=512-399*p.getY(q)
      if(j===0)ctx.moveTo(u,v)
      else ctx.lineTo(u,v)
    }
    ctx.closePath();ctx.fill();ctx.stroke()
  }
  const texture=new THREE.CanvasTexture(canvas)
  texture.colorSpace=THREE.SRGBColorSpace
  texture.userData.snowAUFE=stamp
  return texture
}

function sprays(far:boolean) {
  const xyz:number[]=[],uv:number[]=[],index:number[]=[]
  const rows=far?1:3, layers=far?3:4
  for(let layer=0;layer<layers;layer++){
    const a=layer*Math.PI/layers
    for(let j=0;j<=rows;j++){
      const t=j/rows
      const bend=(t*t-.2)*(.14+.04*layer)
      for(const s of [-1,1]){
        const u=s*(.94+layer*.015)
        xyz.push(u*Math.cos(a)+bend*Math.sin(a),t*(1.245+layer*.026),u*Math.sin(a)-bend*Math.cos(a))
        uv.push(s<0?0:1,t)
      }
      const n=xyz.length/3
      if(j)index.push(n-4,n-3,n-1,n-4,n-1,n-2)
    }
  }
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index)
  return g
}

function bed(scene:THREE.Scene,plants:ReturnType<typeof plumeSites>,light:Daylight) {
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=320
  const ctx=canvas.getContext('2d')!,random=sampler(89413)
  ctx.fillStyle=snowFree?'#918579':'#d2dce7';ctx.fillRect(0,0,1024,320)
  for(const p of plants){
    const x=(p.x-west)/(east-west)*1024,z=(p.z-back(p.x))/(front-back(p.x))*320
    const g=ctx.createRadialGradient(x,z,1,x,z,11*p.size)
    g.addColorStop(0,snowFree?'#302e23':'#64604f');g.addColorStop(.45,snowFree?'#484735c8':'#82785e93');g.addColorStop(1,'#6c695300')
    ctx.fillStyle=g;ctx.fillRect(x-16,z-16,32,32)
  }
  for(let i=0;i<17000;i++){
    ctx.fillStyle=snowFree||i%4?'#e8dcc258':'#ecf1ffad'
    ctx.fillRect(random()*1024,random()*320,.5+2*random(),.85)
  }
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace
  const pos:number[]=[],uv:number[]=[],ix:number[]=[]
  for(let j=0;j<=42;j++){
    const x=west+(east-west)*j/42
    pos.push(x,.037,back(x),x,.037,front)
    uv.push(j/42,1,j/42,0)
    const n=j*2
    if(j)ix.push(n-2,n-1,n,n,n-1,n+1)
  }
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix)
  const base=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map}))
  light.relight(base.material)
  base.name='E08 · 草床基土';base.userData.snowAUFE=stamp
  scene.add(base)
  // Only the two straight, paved edges get a narrow, jointed stone kerb.
  const kerb=new THREE.BoxGeometry(1,.124,1)
  const colors=new Uint8Array(kerb.attributes.position.count*3)
  for(let i=0;i<colors.length;i+=3)colors.set([177,171,158],i)
  kerb.setAttribute('color',new THREE.BufferAttribute(colors,3,true))
  kerb.setAttribute('surface',new THREE.BufferAttribute(new Uint8Array(colors.length),3))
  const runs=[[west,front,east,front],[east,back(east),east,front-.089]]
  const matrices:THREE.Matrix4[]=[]
  for(const [x,z,u,v] of runs){
    const n=Math.ceil((u-x+v-z)/1.1)
    for(let j=0;j<n;j++){
      const t=(j+.5)/n
      matrices.push(new THREE.Matrix4().makeScale(x===u?.17:(u-x)/n-.012,1,z===v?.17:(v-z)/n-.012)
        .setPosition(x+(u-x)*t,.051,z+(v-z)*t))
    }
  }
  kerb.setAttribute('coverageRange',new THREE.InstancedBufferAttribute(new Float32Array(matrices.flatMap(()=>[0,1])),2))
  const rim=new THREE.InstancedMesh(kerb,light.material,matrices.length)
  rim.name='E08 · 临路石沿';rim.userData.snowAUFE=stamp
  matrices.forEach((m,i)=>rim.setMatrixAt(i,m))
  scene.add(rim)
}

export function addPlumes(scene:THREE.Scene,props:Prop[],light:Daylight,decode:(s:string)=>THREE.BufferGeometry,mobile:boolean) {
  if(stamp.id!==credits.plume.id)throw Error('Field asset mismatch')
  const plants=plumeSites(props)
  const full=decode(source.data)
  const material=new THREE.MeshBasicMaterial({map:mobile?sprayMap(full):null,side:THREE.DoubleSide,alphaTest:.19,alphaToCoverage:true})
  light.relight(material,{crown:1.5})
  const ranges=new THREE.InstancedBufferAttribute(new Float32Array(plants.length*2),2)
  full.setAttribute('coverageRange',ranges)
  const groups=[full,sprays(false),sprays(true)].map((g,i)=>{
    const mesh=new THREE.InstancedMesh(g,i===0?light.material:material,plants.length)
    mesh.userData.level=i
    mesh.frustumCulled=false;mesh.name='Blender/plume'
    mesh.userData.snowAUFE=g.userData.snowAUFE=stamp
    scene.add(mesh)
    return mesh
  })
  bed(scene,plants,light)
  const refs=plants.map(({x,z,size,height,yaw,tone})=>{
    const m=new THREE.Matrix4().makeRotationY(yaw).scale(new THREE.Vector3(size,height,size*(.89+.12*Math.cos(yaw*4)))).setPosition(x,.034,z)
    return {m,blocked:false,sphere:new THREE.Sphere(new THREE.Vector3(x,.54*height,z),1.15*size),color:new THREE.Color(tone,tone,tone)}
  })
  // Reject only plants whose entire silhouette projects inside a solid
  // section of one west pillar. Keep the original geometry of every visible
  // blade even when it spans less than a pixel. Turning in place cannot
  // change which clumps are hidden, so cache this independently of the lens.
  const columns=pillars.filter(p=>p.g.id==='west_gate'&&p.part!=='booth').map(p=>({
    x:p.point[0],z:p.point[1],radius:p.part==='frame'?.26:.28,
  }))
  const lastEye=new THREE.Vector3(Infinity,Infinity,Infinity)
  let tested=false
  function occlusion(eye:THREE.Vector3) {
    if (lastEye.equals(eye)) return
    lastEye.copy(eye)
    const check=eye.y>0 && eye.y<3.4 && eye.x<-311 && Math.abs(eye.z-44.8)<97
    if (!check && !tested) return
    tested=check
    for (const p of refs) p.blocked=false
    if (!check) return
    for (const column of columns) {
      const dx=column.x-eye.x,dz=column.z-eye.z,d=Math.hypot(dx,dz)
      if(d<.5)continue
      const u=dx/d,v=dz/d
      for (const p of refs) {
        if (p.blocked) continue
        const x=p.sphere.center.x-eye.x,z=p.sphere.center.z-eye.z
        const margin=Math.max(1.56,p.sphere.radius)
        const near=x*u+z*v-margin
        if (near>d && d*(Math.abs(z*u-x*v)+margin)<column.radius*near) p.blocked=true
      }
    }
  }
  const frustum=new THREE.Frustum(),pv=new THREE.Matrix4()
  return (camera:THREE.Camera,low:boolean,over:boolean,origin?:THREE.Vector3)=>{
    const [close,mid,far]=groups
    for(const m of groups)m.count=0
    if(!origin){
      frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      if (!mobile) occlusion(camera.position)
      for(const {m,sphere,color,blocked} of refs){
        if(blocked || !frustum.intersectsSphere(sphere))continue
        if(!mobile){
          // Only reject clumps completely hidden by solid Mingde walls.
          // The ground-level wings and core have no opening at these sections.
          const eye=camera.position
          if (eye.z>320 && eye.y>0 && eye.y<14) {
            const hidden=(z:number,l:number,r:number,h:number)=>{
              const t=(eye.z-z)/(eye.z-sphere.center.z)
              const x=eye.x+(sphere.center.x-eye.x)*t
              const pad=(1+Math.abs(sphere.center.x-eye.x)/(eye.z-sphere.center.z))*1.55
              return x>l+pad&&x<r-pad&&eye.y*(1-t)+1.53*t<h
            }
            if(hidden(291,-5.93,16.33,15.2)||hidden(291,61.67,83.93,15.2)||hidden(309,19.17,58.83,9.38))continue
          }
          ranges.setXY(close.count,0,1)
          close.setMatrixAt(close.count++,m)
          continue
        }
        const d=camera.position.distanceTo(sphere.center)
        if(d>175)continue
        const batch=d>(low?16:23)||over?far:mid
        batch.setColorAt(batch.count,color)
        batch.setMatrixAt(batch.count++,m)
        const limit=low?2.75:3.55
        if(!over&&d<limit){
          ranges.setXY(close.count,THREE.MathUtils.smoothstep(d,limit-1.15,limit),1)
          close.setMatrixAt(close.count++,m)
        }
      }
    }
    for(const mesh of groups){
      mesh.visible=mesh.count!==0
      if(!mesh.visible)continue
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
    if(close.visible)ranges.needsUpdate=true
  }
}
