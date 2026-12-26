import * as THREE from 'three'
import { setSnowCover, snowFree, weather } from '../data/scenery'
import { disposeScene } from '../engine/renderer'
import { addGuideMark } from '../engine/guide-mark'
import { createCampus } from './campus'
import { snowmanFor } from './layout'

// The atlas, cached tree projections and several roof meshes are different in
// winter. Change those only on a crossing of zero. Keep a single active campus
// (including on phones) and retain the camera, character rigs, cats and controls.
export function createWeatherCampus(scene: THREE.Scene, low: boolean, renderer: THREE.WebGLRenderer) {
  addGuideMark(scene)
  const receivers = new Set<THREE.Material>()
  const owned = new THREE.Group()
  function build(mobile: boolean, player?: THREE.Vector3) {
    const before = new Set(scene.children)
    const world = createCampus(scene, mobile, renderer, snowmanFor(player))
    const parts = scene.children.filter(part => !before.has(part))
    renderer.domElement.dataset.cover = snowFree ? 'clear' : 'snow'
    for (const mat of receivers) {
      // Release cached program bindings to the old shadow target; the rig,
      // material settings and texture images survive this shader rebind.
      mat.dispose()
      world.receiveSun(mat)
      mat.needsUpdate = true
    }
    return { world, parts }
  }
  setSnowCover(weather.snowPercent > 0)
  let current = build(low)
  return {
    cover(enabled: boolean, mobile: boolean, player: THREE.Vector3) {
      if (enabled !== snowFree) return
      current.world.dispose()
      owned.add(...current.parts)
      disposeScene(owned)
      setSnowCover(enabled)
      current = build(mobile, player)
    },
    canWalk: (x: number, z: number) => current.world.canWalk(x, z),
    get lampMap() { return current.world.lampMap },
    receiveSun(mat: THREE.Material) {
      receivers.add(mat)
      current.world.receiveSun(mat)
    },
    update(...args: Parameters<typeof current.world.update>) { current.world.update(...args) },
    invalidate() { current.world.invalidate() },
    dispose() {
      receivers.clear()
      current.world.dispose()
    },
  }
}
