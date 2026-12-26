import { test, expect } from '@playwright/test'
import { AnimationMixer, SkinnedMesh, Texture } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { outfits } from '../src/world/rider-avatar'

const loops = ['Idle', 'Walk', 'Run', 'Ride', 'Coast'], jumps = ['Jump', 'WalkJump', 'RunJump']
for (const folder of ['', 'phone/'])
  for (const id of Object.keys(outfits)) {
    test(folder + id + ' animates a real skeleton in every loop and jump', async ({ request }) => {
      const response = await request.get('/assets/riders/' + folder + id + '.glb')
      expect(response.ok()).toBe(true)
      const raw = new Uint8Array(await response.body())
      // Node cannot decode pictures, and the skeleton does not need them.
      const loader = new GLTFLoader().register(() => ({ name: 'no-pictures', loadTexture: async () => new Texture() }))
      const { scene, animations } = await loader.parseAsync(raw.buffer, '')
      expect(animations.map((a) => a.name).sort()).toEqual([...loops, ...jumps].sort())
      const skins: SkinnedMesh[] = []
      scene.traverse((o) => {
        if (o instanceof SkinnedMesh) skins.push(o)
      })
      expect(skins.length).toBeGreaterThan(0)
      const { bones } = skins[0].skeleton
      expect(bones.length).toBeGreaterThan(15)
      const mixer = new AnimationMixer(scene)
      const pose = () => bones.map(({ quaternion, position }) => ({ quaternion: quaternion.clone(), position: position.clone() }))
      // The most any joint has turned, in radians, or moved, in metres.
      const moved = (a: ReturnType<typeof pose>, b: typeof a) =>
        Math.max(...a.map((p, i) => Math.max(p.quaternion.angleTo(b[i].quaternion), p.position.distanceTo(b[i].position))))
      for (const clip of animations) {
        mixer.clipAction(clip).reset().play()
        mixer.update(0)
        const start = pose()
        mixer.update(clip.duration * 0.31)
        const after = pose()
        expect(moved(after, start), clip.name).toBeGreaterThan(0.01)
        expect(moved(after, start), clip.name).toBeLessThan(Math.PI)
        // A loop has no seam: 16-bit rotations read up to 0.03 rad apart when they are the same.
        // A jump may end elsewhere, and says where it leaves the ground and lands.
        mixer.setTime(clip.duration - 1e-4)
        if (loops.includes(clip.name)) expect(moved(pose(), start), clip.name + ' seam').toBeLessThan(0.05)
        else {
          const { loop, takeOff, touchDown } = clip.userData as { loop: boolean; takeOff: number; touchDown: number }
          expect(loop).toBe(false)
          expect(takeOff).toBeGreaterThan(0.2)
          expect(touchDown - takeOff).toBeGreaterThan(0.3)
          expect(touchDown).toBeLessThan(clip.duration)
        }
        mixer.stopAllAction()
      }
      mixer.uncacheRoot(scene)
    })
  }
