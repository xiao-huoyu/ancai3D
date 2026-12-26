import * as THREE from 'three'

export type Quality = 'auto' | 'high' | 'low'
// Device policy, not a layout breakpoint. A resized desktop window must
// retain its full geometry, even on the low-resolution render setting.
export function mobileAssets() {
  const client = navigator as Navigator & { userAgentData?: { mobile: boolean } }
  return !!client.userAgentData?.mobile || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches)
}

export function isLow(mode: Quality) {
  return mode === 'low' || (mode === 'auto' && mobileAssets())
}
export function createRenderer(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2', {
    alpha: false,
    antialias: true,
    powerPreference: 'high-performance',
  })
  // Keep centimetre-scale glazing distinct from its backing, even hundreds of
  // metres away, without clipping doorways or the first-person foreground.
  if (context)
    return new THREE.WebGLRenderer({ canvas, context, antialias: true, logarithmicDepthBuffer: true })
}

export function fitView(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, low: boolean) {
  const w = Math.max(1, innerWidth),
    h = Math.max(1, innerHeight)
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, low ? 1.5 : 2, Math.sqrt((low ? 1300000 : 4250000) / (w * h))),
  )
  renderer.setSize(w, h)
  camera.aspect = w / h
  camera.fov = THREE.MathUtils.clamp(60 / Math.pow(camera.aspect / 1.6, 0.46), 49, 81)
  camera.updateProjectionMatrix()
}
export function disposeScene(scene: THREE.Object3D) {
  const resources = new Set<THREE.BufferGeometry | THREE.Texture | THREE.Material>()
  scene.traverse((child) => {
    if (child instanceof THREE.InstancedMesh) child.dispose()
    if (child instanceof THREE.SkinnedMesh) child.skeleton.dispose()
    if (child instanceof THREE.Mesh || child instanceof THREE.Points || child instanceof THREE.Sprite) {
      resources.add(child.geometry)
      const materials = Array.isArray(child.material) ? child.material : [child.material]
      for (const mat of materials) {
        resources.add(mat)
        for (const value of Object.values(mat)) if (value instanceof THREE.Texture) resources.add(value)
        if (mat instanceof THREE.ShaderMaterial) {
          for (const uniform of Object.values(mat.uniforms))
            if (uniform.value instanceof THREE.Texture) resources.add(uniform.value)
        }
      }
    }
  })
  for (const resource of resources) resource.dispose()
  scene.clear()
}
