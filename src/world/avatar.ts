import * as THREE from 'three'
import { disposeScene } from '../engine/renderer'
import { walkSpeed } from '../engine/walker'
import { WorldKit } from './kit'

export const outfits = {
  'male-casual': '男生 · 冬日卫衣',
  'female-winter': '女生 · 绗缝棉服',
  'male-casual2': '男生 · 日常短袖',
  'female-casual': '女生 · 日常短袖',
  'male-suit': '男生 · 西装',
  'female-suit': '女生 · 西装',
}
export type Outfit = keyof typeof outfits
declare const __OFFLINE_MODELS__: Record<Outfit, string> | undefined
export const defaultOutfit: Outfit = 'male-casual'
export const outfitPairs: readonly (readonly [Outfit, Outfit])[] = [
  ['male-casual', 'female-winter'],
  ['male-casual2', 'female-casual'],
  ['male-suit', 'female-suit'],
]
type State = 'Idle' | 'Walk' | 'Run'

// Dress the hoodie for winter. Keep the CC0 GLB and its full skeleton replaceable.
// Attach the cap/scarf to the animated joints in their initial world pose, before walking.
function winterClothes(root: THREE.Group) {
  const head = root.getObjectByName('Head'),
    neck = root.getObjectByName('Neck')
  if (!head || !neck || !root.getObjectByName('Casual_Legs')) return
  root.traverse((child) => {
    if (!(child instanceof THREE.SkinnedMesh) || !(child.material instanceof THREE.MeshStandardMaterial))
      return
    const part = child.parent?.name,
      cloth = child.material.name
    if (part === 'Casual_Legs' && cloth === 'Skin') {
      child.material = child.material.clone()
      child.material.color.setHex(0x253547)
    }
    if (part === 'Casual_Legs' && cloth === 'LightBlue') child.material.color.setHex(0x223247)
    if (cloth === 'Purple') child.material.color.setHex(0x276080)
  })
  const red = 0xb52a32,
    edge = 0x83232e,
    white = 0xffedcc
  const attach = (joint: THREE.Object3D, kit: WorldKit) => {
    const holder = new THREE.Group()
    kit.finish(holder)
    holder.position.copy(joint.getWorldPosition(new THREE.Vector3()))
    joint.attach(holder)
  }
  const hat = new WorldKit()
  hat.sphere(0, 0.226, 0.007, 0.134, 0.115, 0.157, red)
  hat.cylinder(0, 0.191, 0.009, 0.153, 0.147, 0.056, 12, edge)
  hat.cylinder(0, 0.211, 0.009, 0.154, 0.155, 0.012, 12, white)
  hat.sphere(0, 0.344, -0.014, 0.043, 0.046, 0.042, white)
  attach(head, hat)
  const scarf = new WorldKit()
  scarf.sphere(0, 0.004, -0.012, 0.162, 0.084, 0.163, red)
  scarf.cylinder(0, 0.03, -0.008, 0.154, 0.173, 0.043, 12, 0xce4140)
  scarf.box(0.086, -0.095, -0.161, 0.085, 0.235, 0.028, edge, 0.16, 0, 0.18)
  for (const y of [-0.186, -0.163]) scarf.box(0.103, y, -0.194, 0.084, 0.012, 0.012, white, 0.16, 0, 0.18)
  attach(neck, scarf)
}

async function loadRig(id: Outfit, receiveSun: (material: THREE.Material) => void) {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
  const url =
    typeof __OFFLINE_MODELS__ === 'undefined'
      ? import.meta.env.BASE_URL + 'assets/characters/' + id + '.glb'
      : __OFFLINE_MODELS__[id]
  const { scene, animations } = await new GLTFLoader().loadAsync(url)
  const mixer = new THREE.AnimationMixer(scene)
  const actions = new Map<State, THREE.AnimationAction>()
  for (const state of ['Idle', 'Walk', 'Run'] as const) {
    const clip = animations.find((a) => a.name.toLowerCase() === state.toLowerCase())
    if (clip) actions.set(state, mixer.clipAction(clip))
  }
  actions.get('Idle')?.play()
  mixer.update(0)
  scene.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(scene, true)
  // Fit the female winter rig to its original head, excluding the knit cap.
  const crown = id === 'female-winter' ? scene.getObjectByName('Winter_Head') : undefined
  const height = (crown ? new THREE.Box3().setFromObject(crown, true).max.y : box.max.y) - box.min.y
  const scale = (id.startsWith('male') ? 1.78 : 1.7) / height
  scene.scale.multiplyScalar(scale)
  scene.position.y = -box.min.y * scale
  scene.updateMatrixWorld(true)
  if (id === 'male-casual') winterClothes(scene)
  scene.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.layers.disable(1)
      child.layers.enable(2)
      receiveSun(child.material)
    }
    if (child instanceof THREE.SkinnedMesh) child.frustumCulled = false
    if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
      child.material.roughness = 0.86
      child.material.metalness = 0
    }
  })
  return { scene, mixer, actions, baseY: scene.position.y }
}

export class Avatar {
  private group = new THREE.Group()
  private current?: Awaited<ReturnType<typeof loadRig>>
  private cache = new Map<Outfit, ReturnType<typeof loadRig>>()
  private time = 0
  private disposed = false
  private requested?: Outfit
  state: State = 'Idle'
  loaded?: Outfit
  outfit: Outfit = defaultOutfit
  constructor(
    scene: THREE.Scene,
    private warn: () => void,
    private receiveSun: (material: THREE.Material) => void,
  ) {
    this.group.name = 'Walker'
    const canvas = document.createElement('canvas')
    canvas.height = canvas.width = 64
    const ctx = canvas.getContext('2d')!
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    gradient.addColorStop(0, '#20283699')
    gradient.addColorStop(1, '#20283600')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 64, 64)
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 1.8),
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(canvas),
        transparent: true,
        depthWrite: false,
      }),
    )
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = 0.032
    this.group.add(shadow)
    scene.add(this.group)
  }
  private async select(id: Outfit) {
    this.requested = id
    if (!this.cache.has(id)) this.cache.set(id, loadRig(id, this.receiveSun))
    try {
      const rig = await this.cache.get(id)!
      if (this.disposed || id !== this.requested || rig === this.current) return
      this.current?.scene.removeFromParent()
      this.current = rig
      this.loaded = id
      this.state = 'Idle'
      rig.mixer.stopAllAction()
      rig.actions.get('Idle')?.reset().play()
      this.group.add(rig.scene)
    } catch {
      this.cache.delete(id)
      if (id === this.requested && !this.disposed) {
        this.requested = undefined
        if (this.group.visible) this.warn()
      }
    }
  }
  update(dt: number, pos: THREE.Vector3, yaw: number, speed: number, visible: boolean) {
    this.group.visible = visible
    if (!visible) return
    if (this.requested !== this.outfit) void this.select(this.outfit)
    const rig = this.current
    if (!rig) return
    this.group.position.copy(pos)
    this.group.rotation.y = Math.PI - yaw
    const state: State = speed < 0.12 ? 'Idle' : speed > walkSpeed * 1.25 ? 'Run' : 'Walk'
    if (state !== this.state) {
      rig.actions.get(this.state)?.fadeOut(0.16)
      rig.actions.get(state)?.reset().fadeIn(0.16).play()
      this.state = state
    }
    const action = rig.actions.get(state)
    if (action) {
      action.timeScale =
        state === 'Idle'
          ? 1
          : action.getClip().duration * THREE.MathUtils.clamp(speed / (state === 'Run' ? 3.1 : 2.05), 0.65, 2)
      rig.mixer.update(dt)
    } else {
      // A non-animated replacement still moves with the player.
      this.time += dt * (state === 'Run' ? 12 : 7)
      rig.scene.position.y = rig.baseY + Math.abs(Math.sin(this.time)) * Math.min(0.055, speed * 0.016)
      rig.scene.rotation.z = Math.sin(this.time) * 0.025
    }
  }
  get caster() {
    return this.group.visible && this.current ? this.group.position : undefined
  }
  dispose() {
    this.disposed = true
    for (const promise of this.cache.values())
      void promise
        .then((rig) => {
          rig.mixer.stopAllAction()
          rig.mixer.uncacheRoot(rig.scene)
          rig.scene.removeFromParent()
          disposeScene(rig.scene)
        })
        .catch(() => {})
    this.cache.clear()
  }
}
