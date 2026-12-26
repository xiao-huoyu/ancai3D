import { test, expect } from '@playwright/test'
import { byId, places, viewpoint, startPlace, buildings, portico } from '../src/data/campus'
import { surfaceY } from '../src/data/minghu'
import { Walker } from '../src/engine/walker'
import { createWalkTest } from '../src/engine/collisions'
import { planCampus, snowman, snowmanFor } from '../src/world/layout'

const props = planCampus()

test('West arrival, Boxue and Riyue Bridge use the clear walking lane', () => {
  expect(startPlace).toBe(byId.west_gate)
  const [plaza,bridge] = places.slice(28)
  expect([plaza.id,bridge.id]).toEqual(['boxue_plaza','riyue_bridge'])
  expect(viewpoint(plaza).yaw).toBeCloseTo(Math.PI / 2)
  expect(viewpoint(bridge).yaw).toBe(0)
  for (const winter of [false,true]) {
    const walk = createWalkTest(winter ? [...props,snowman] : props)
    for (const portrait of [false,true]) {
      const pose = viewpoint(startPlace,portrait)
      const walker = new Walker(walk,pose)
      walker.camera.aspect=portrait?390/844:1440/900
      walker.thirdPerson=true
      walker.update(.1)
      expect(walker.showBody).toBe(true)
      expect(walker.camera.position.distanceTo(walker.position)).toBeGreaterThan(4)
      walker.thirdPerson=false
      for (let d=0; d<70; d+=.1) {
        if (!walk(pose.x+Math.sin(pose.yaw)*d,pose.z-Math.cos(pose.yaw)*d)) throw Error('West blocked at '+d)
      }
      walker.keys.add('KeyW')
      // A collision regression path inside the model, not directions for visitors.
      const points=[portrait ? [-290,56.835] : [-300,63.55],[-284,57],[-102,57],[-100,44.7],
        [-100,96],[-75,96],[-15,115],[40,115],[40,207]]
      let maxRise=0
      const p=walker.position
      for(const [x,z] of points){
        const remaining=()=>Math.hypot(p.x-x,p.z-z)
        let steps=0
        while(remaining()>.048 && ++steps<4100) {
          walker.yaw=Math.atan2(x-p.x,p.z-z)
          const y=p.y
          walker.update(.0125)
          maxRise=Math.max(maxRise,Math.abs(y-p.y))
        }
        expect(remaining(),p.toArray().join(',')).toBeLessThan(.05)
      }
      expect(maxRise).toBeLessThan(.055)
      // The level winter deck at the centre of the 22 December crossing
      // rises by 15.5 cm relative to its landings (photographic estimate).
      expect(p.y).toBeCloseTo(.155, 3)
    }
  }
})

test('B209 has a raised north entrance, a western return and a walkable east court',()=>{
  const b=buildings.find(b=>b.placeId==='office_1')!
  const entry=portico(b)
  expect([entry.x,entry.z]).toEqual([-248,128])
  expect(Math.abs(entry.yaw)).toBeCloseTo(Math.PI)
  const walk=createWalkTest(props)
  const spawn=viewpoint(byId.office_1)
  expect(spawn.z).toBeLessThan(entry.z)
  let y=0
  for(let z=spawn.z;z<127;z+=.05) {
    const x=entry.x+(spawn.x-entry.x)*(127-z)/(127-spawn.z)
    if(!walk(x,z))throw Error('North entrance blocked at '+z)
    const height=surfaceY(x,z)
    if(height<y || height-y>.02)throw Error('Stair discontinuity at '+z)
    y=height
  }
  expect(y).toBeCloseTo(.564)
  expect(walk(-248,127.93)).toBe(false)
  expect(walk(-266,146)).toBe(false)
  expect(walk(-229.86,147.236)).toBe(false)
  expect(walk(-226.64,138.589)).toBe(false)
  for(let x=-222;x>=-254;x-=.1)if(!walk(x,145))throw Error('East courtyard blocked at '+x)
})

test('Re-enabling snow on occupied paving leaves a way out without moving the walker', () => {
  const { x, z } = snowman
  const dry = createWalkTest(props)
  expect(dry(x, z)).toBe(true)
  const alternate = snowmanFor({ x, z })
  expect(alternate).not.toBe(snowman)
  expect(snowmanFor({ x: alternate.x, z: alternate.z })).toBe(snowman)
  expect(snowmanFor()).toBe(snowman)
  const snowy = createWalkTest([...props, alternate])
  expect(snowy(alternate.x, alternate.z)).toBe(false)
  for (let j=0; j<24; j++) {
    const a = j * Math.PI / 12
    for (let r=0; r<=1.06; r+=.05) {
      const px = x + Math.cos(a)*r, pz = z + Math.sin(a)*r
      expect(snowy(px,pz)).toBe(true)
      expect(snowmanFor({x:px,z:pz})).toEqual(alternate)
    }
  }
})
