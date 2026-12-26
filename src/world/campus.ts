import { snowFree, night, edition } from '../data/scenery'
import { flagStand, grandstand } from './plaza'
import { buildMinghu } from './minghu'
import * as THREE from 'three'
import { mobileAssets } from '../engine/renderer'
import { pitches, tracks } from '../data/campus'
import { addIce } from './ice'
import { addSwans } from './swans'
import { bounds } from '../data/geometry'
import { createWalkTest } from '../engine/collisions'
import { createGround } from './ground'
import { createDaylight, hazeColor } from './daylight'
import { createHorizon } from './horizon'
import { WorldKit } from './kit'
import { addBuildings } from './buildings'
import { Inscriptions } from './inscriptions'
import { addGates } from './gates'
import { planCampus, snowman } from './layout'
import { addProps } from './props'
import { addPlanting } from './planting'

function sports(k: WorldKit) {
  const metal = 0x546b82,
    white = 0xeceef7
  k.place()
  for (const p of pitches) {
    const { x, z, w, d } = bounds(p.ring)
    for (const s of [-1, 1]) {
      if (p.tags.sport === 'tennis') {
        k.box(x + s * w * 0.39, 0.57, z, 0.11, 1.14, 0.11, metal)
        if (s < 0) continue
        for (let i = 1; i <= 8; i++) k.box(x, i * 0.125, z, w * 0.78, 0.025, 0.026, i === 8 ? white : metal)
        continue
      }
      const end = z + s * d * 0.41
      k.box(x, 1.79, end, 0.17, 3.58, 0.17, 0x347272)
      k.box(x, 3.56, end - s * 0.64, 0.16, 0.16, 1.32, 0x347272)
      k.box(x, 3.48, end - s * 1.25, 1.85, 1.12, 0.093, white)
      k.box(x, 3.34, end - s * 1.31, 0.67, 0.44, 0.041, 0xa53c38)
      k.box(x, 3.34, end - s * 1.35, 0.55, 0.34, 0.042, white)
      k.cylinder(x, 3.05, end - s * 1.61, 0.285, 0.285, 0.04, 12, 0xda4524)
      k.cylinder(x, 2.87, end - s * 1.61, 0.21, 0.145, 0.34, 9, white)
    }
  }
  for (const { x, z, w, d } of tracks) {
    for (const s of [-1, 1]) {
      const base = z + s * d * 0.275
      for (const u of [-3.66, 3.66]) k.box(x + u, 1.21, base, 0.13, 2.42, 0.13, white)
      k.box(x, 2.45, base, 7.45, 0.13, 0.13, white)
      for (let j = -10; j <= 10; j++)
        k.box(x + j * 0.35, 1.22, base + s * 0.66, 0.026, 2.74, 0.026, white, s * 0.5)
      if (s > 0 || x !== tracks[0].x)
        for (let j = 0; j < 4; j++) {
          k.box(x + s * (w * 0.46 + j * 1.12), 0.42 + j * 0.55, z, 1.25, 0.84 + j * 1.1, 58, 0x878d9e)
          k.box(x + s * (w * 0.46 + j * 1.12), 0.89 + j * 1.1, z, 1.34, 0.14, 58.06, white)
        }
      for (const t of [-1, 1]) {
        k.cylinder(x + s * w * 0.41, 8, z + d * 0.3 * t, 0.18, 0.38, 16, 7, metal)
        k.box(x + s * w * 0.41, 16, z + d * 0.3 * t, 1, 2.6, 6, metal)
        for (let j = 0; j < 5; j++)
          for (let u = 0; u < 2; u++)
            k.box(
              x + s * (w * 0.41 - 0.52),
              15.48 + u * 1.1,
              z + d * 0.3 * t + j * 1.14 - 2.28,
              0.19,
              0.89,
              0.95,
              0xffefc5,
              0,
              0,
              0,
              true,
            )
      }
    }
  }
}

export function createCampus(scene: THREE.Scene, low: boolean, renderer: THREE.WebGLRenderer, figure = snowman) {
  const fog = new THREE.FogExp2(hazeColor().getHex(), 0.00465)
  scene.fog = fog
  scene.userData.edition = edition
  const props = planCampus()
  const daylight = createDaylight(scene, renderer, props)
  const sky = createHorizon(daylight)
  scene.add(sky)
  // Dry winter sunshine carries less haze than falling snow. Phones keep the
  // shorter view so that the number of visible buildings stays the same.
  const air = mobileAssets() ? 0.00378 : night ? 0.0034 : snowFree ? 0.003 : 0.0038
  const canWalk = createWalkTest(snowFree ? props : [...props, figure])
  const reflections = new THREE.Group()
  const updateProps = addProps(scene, props, reflections, daylight)
  const terrain = createGround(props, low, daylight, figure)
  scene.add(terrain)
  const kit = new WorldKit(daylight.material)
  const signs = new Inscriptions()
  const facades = new THREE.Group()
  scene.add(facades)
  addBuildings(facades, kit, signs, daylight)
  sports(kit)
  kit.finish(facades)
  grandstand(kit)
  kit.finish(facades)
  flagStand(kit)
  kit.finish(facades)
  buildMinghu(kit, mobileAssets(), (section) => {
    const g = kit.finish(facades)
    if (g) {
      g.name = 'Minghu/' + section
      g.userData.waterfront = { project: '雪落安财', projectCredit: 'ancai3D 项目', section }
    }
  })
  addPlanting(kit, facades, props)
  const swans = addSwans(scene, reflections, daylight, mobileAssets())
  const reflect = addIce(scene, reflections, facades, terrain.material.uniforms.roughnessMap.value, daylight, swans)
  addGates(kit, signs, scene, figure)
  signs.finish(scene, daylight)
  kit.finish(scene)
  daylight.collect()

  // A project credit on a non-renderable node. Keep it outside all lighting,
  // picking and walkable geometry, even if a camera goes below the terrain.
  const signature = new THREE.Object3D()
  signature.name = '雪落安财 · ancai3D 项目'
  signature.userData = { id: 'ancai3D-S01', projectCredit: 'ancai3D 项目' }
  signature.position.set(0, -20.26, 0)
  signature.visible = false
  signature.layers.disableAll()
  signature.matrixAutoUpdate = false
  signature.updateMatrix()
  scene.add(signature)

  return {
    canWalk,
    receiveSun: daylight.receiveSun,
    lampMap: daylight.uniforms.lampMap.value,
    invalidate: daylight.invalidate,
    dispose() {
      swans.dispose()
      daylight.dispose()
    },
    update(camera: THREE.PerspectiveCamera, light: boolean, over: boolean, walker?: THREE.Vector3, elapsed?: number) {
      sky.position.copy(camera.position)
      daylight.time(elapsed)
      const height = camera.position.y
      const axis =
        (1 - THREE.MathUtils.smoothstep(Math.abs(camera.position.z - 44.8), 18, 95)) *
        (1 - THREE.MathUtils.smoothstep(camera.position.x, 0, 115))
      fog.density = over ? 0 : (air - 0.5 * air * axis) * (1 - THREE.MathUtils.smoothstep(height, 12, 160))
      const distant = over || height > 80
      const reflecting = reflect(camera, distant)
      daylight.update(camera, light, over, fog.density, updateProps, walker)
      updateProps(camera, light, distant)
      swans.update(renderer, camera, reflecting, elapsed)
    },
  }
}
