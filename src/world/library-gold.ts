import * as THREE from 'three'
import outlines from '../data/library-west-strokes.json' with { type: 'json' }
import type { ProjectPart } from '../data/authorship'
import type { Daylight } from './daylight'

// Local +X points to the right when facing the west curtain wall. The four
// connected components (one, one, two) are the three large photographed
// characters only. Each subsequent ring is a hole, never a background panel.
export function westLetterGeometry() {
  const positions: number[] = [], normals: number[] = [], indices: number[] = [], backs: number[] = []
  for (const component of outlines) {
    const rings = component.map((pairs, i) => {
      const loop: THREE.Vector2[] = []
      for (let j = 0; j < pairs.length; j += 2) loop.push(new THREE.Vector2(pairs[j] / 1000, pairs[j + 1] / 1000))
      if (THREE.ShapeUtils.isClockWise(loop) !== (i > 0)) loop.reverse()
      return loop
    })
    const base = positions.length / 3
    // Angle-limited return along the original outline. Keep fine counters
    // and sharp brush tips open instead of growing an extrusion into them.
    const surface: THREE.Vector2[][] = []
    for (const loop of rings) {
      const cap: THREE.Vector2[] = []
      surface.push(cap)
      const start = positions.length / 3
      for (let i = 0; i < loop.length; i++) {
        const p = loop[i], a = loop[(i + loop.length - 1) % loop.length], b = loop[(i + 1) % loop.length]
        const incoming = p.clone().sub(a), outgoing = b.clone().sub(p)
        const cut = Math.min(.0055, .23 * incoming.length(), .23 * outgoing.length())
        const tangent = incoming.normalize().add(outgoing.normalize()).normalize()
        const nx = tangent.y, ny = -tangent.x
        const x = p.x - nx * cut, y = p.y - ny * cut
        cap.push(new THREE.Vector2(x, y))
        // One rolled edge, a bronze return and a closed back seated behind
        // the glass relief. A separate normal keeps flat faces truly flat.
        positions.push(x, y, .192, x, y, .192, p.x, p.y, .18, p.x, p.y, .008, p.x, p.y, .008)
        normals.push(0, 0, 1, nx * .26, ny * .26, .966, nx, ny, .12, nx, ny, 0, 0, 0, -1)
        const u = start + i * 5, v = start + ((i + 1) % loop.length) * 5
        for (const d of [1, 2]) indices.push(u + d, u + d + 1, v + d + 1, u + d, v + d + 1, v + d)
      }
    }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(surface[0], surface.slice(1))) {
      indices.push(base + 5 * a, base + 5 * b, base + 5 * c)
    }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(rings[0], rings.slice(1))) {
      backs.push(base + 5 * c + 4, base + 5 * b + 4, base + 5 * a + 4)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  // Retain a closed mesh. Only the rear caps sit inside the curtain wall.
  // Omit those from every draw while keeping every edge and return intact.
  geometry.setIndex(indices.concat(backs))
  geometry.setDrawRange(0, indices.length)
  geometry.computeBoundingSphere()
  return geometry
}

const vertexShader = `
  varying vec3 site;
  varying vec3 outward;
  varying vec3 localPos;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main() {
    localPos = position;
    site = (modelMatrix * vec4(position,1.)).xyz;
    outward = mat3(modelMatrix)*normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
    #include <logdepthbuf_vertex>
  }
`

// The varying sheen is tied to the metal, viewer and shared campus light.
// No embedded photo, baked lettering, independent light or screen-space glow.
const metal = `
  varying vec3 site;
  varying vec3 outward;
  varying vec3 localPos;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  void main() {
    #include <logdepthbuf_fragment>
    vec3 ray = site-cameraPosition;
    vec3 n = normalize(outward);
    vec3 face = vec3(-.985,0.,-.173);
    float front = smoothstep(.14,.96,dot(face,n));
    float edge = smoothstep(.170,.192,localPos.z);
    vec2 q = localPos.xy;
    // Suppress undersampled grain at long range. The silhouette never changes.
    float envelope = 1.-smoothstep(.02,.22,max(length(dFdx(q)),length(dFdy(q))));
    float roll = noise(vec2(1.8*q.x,4.3*q.y+1.39*q.x))-.5;
    float grain = (noise(q*vec2(11.,33.))-.5)*envelope;
    vec3 N = normalize(n+front*vec3(0.,roll*.22+grain*.061,(noise(q*3.)-.5)*.19));
    vec3 V = normalize(-ray);
    vec3 R = reflect(-V,N);
    float rim = pow(1.-clamp(dot(N,V),0.,1.),4.);
    float sky = smoothstep(-.25,.72,R.y);
    float sun = sunlight(site,n);
    float key = max(0.,dot(N,sunward))*sun;
    float lobe = pow(max(0.,dot(R,sunward)),33.)*sun;
    vec3 alloy = mix(vec3(.294,.162,.078),vec3(.907,.747,.512),.07+.93*front);
    float contact = mix(.45,1.,smoothstep(.044,.175,localPos.z));
    vec3 c;
    #ifdef MOONLIGHT
      vec3 lamp = lampEnergy(site,n);
      c = alloy*(vec3(.188,.193,.236)+vec3(.087,.116,.166)*sky+key*.15+lamp*.91);
      c += vec3(.131,.136,.145)*(lobe+.31*rim+.13*sky*front);
    #else
      float band = exp(-pow(abs(R.y-.49)*8.,2.));
      c = alloy*(.482+key*.445+sky*.155+roll*.166+grain*.046);
      c += vec3(1.,.945,.877)*(.23*lobe+.079*band+.116*rim+.048*edge);
      c += vec3(.005,.018,.086)*sky*front;
      c -= max(c-.91,vec3(0.))*.48;
    #endif
    gl_FragColor = vec4(aerial(c*contact,ray),1.);
  }
`

export function westInscription(
  face: { x: number; y: number; z: number; angle: number },
  credit: ProjectPart,
  light: Daylight,
) {
  const geometry = westLetterGeometry()
  const material = new THREE.ShaderMaterial({
    uniforms: light.uniforms, vertexShader, fragmentShader: light.shader + metal,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = 'B203 · 图书馆西面金字'
  geometry.userData.snowAUFE = mesh.userData.snowAUFE = { ...credit, project: '雪落安财', part: '西面馆名' }
  mesh.position.set(face.x, face.y, face.z)
  mesh.rotation.y = face.angle
  mesh.layers.enable(1)
  return mesh
}
