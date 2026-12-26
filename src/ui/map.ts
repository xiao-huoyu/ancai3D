import {
  courtBeds,
  gardenBeds,
  gardenHalf,
  gardenWalk,
  quayAreas, waterOpening, eastLink, eastHalf,
  boardwalk,
  crossing,
  islandRim,
} from '../data/minghu'
import {
  flagBase,
  stands,
  tracks,
  siteOf,
  screenHalf,
  westBeds,
  axisPlinth,
  libraryApron,
  gymSouth,
  westLodge,
  boundary,
  buildings,
  byId,
  lake,
  pitches,
  places,
  roads,
  stadium,
  type Place,
} from '../data/campus'
import { contains, rectangle, type Polygon } from '../data/geometry'
import { randomSeed } from '../engine/random'

function mapArtwork(density: number) {
  const art = document.createElement('canvas')
  art.width = 900 * density
  art.height = 1200 * density
  const pen = art.getContext('2d')!
  pen.scale(density, density)
  pen.translate(450, 630)
  pen.lineCap = pen.lineJoin = 'round'
  pen.fillStyle = '#c8d7e4'
  pen.fillRect(-450, -630, 900, 1200)
  function path(points: Polygon, closed = true) {
    pen.beginPath()
    pen.moveTo(...points[0])
    for (let i = 1; i < points.length; i++) pen.lineTo(...points[i])
    if (closed) pen.closePath()
  }
  function region(points: Polygon, color: string, line: string, width: number) {
    path(points)
    pen.fillStyle = color
    pen.fill()
    pen.strokeStyle = line
    pen.lineWidth = width
    pen.stroke()
  }
  function road(points: Polygon, width: number, color: string) {
    path(points, false)
    pen.lineWidth = width
    pen.strokeStyle = color
    pen.stroke()
  }
  for (const side of [-1, 1]) {
    road(
      [
        [-460, 525 + side * 9],
        [460, 525 + side * 9],
      ],
      13,
      '#f3f5f4',
    )
    road(
      [
        [-334 + side * 7, -610],
        [-334 + side * 7, 266],
        [-387 + side * 7, 525],
      ],
      11,
      '#f3f5f4',
    )
  }
  region(boundary, '#b8d5cc', '#8babae', 5)
  const rand = randomSeed(1734)
  for (let i = 0; i < 390; i++) {
    const x = rand() * 750 - 375,
      z = rand() * 1080 - 560
    if (!contains(boundary, x, z)) continue
    pen.beginPath()
    pen.arc(x, z, 2 + rand() * 12, 0, 2 * Math.PI)
    pen.fillStyle = i % 2 ? '#8fbeaf72' : '#cee4d87d'
    pen.fill()
  }
  const plaza = byId.ceremony_plaza
  region(rectangle(plaza.x, plaza.z, 57, 87), '#efe3ca', '#f9fbfa', 2)
  for (const r of roads) road(r.path, r.width + 4, '#f7fafa')
  const south = byId.south_gate
  road(
    [
      [south.x, 525],
      [south.x, 213],
    ],
    16,
    '#fdfdfc',
  )
  road(
    [
      [byId.west_gate.x, 45],
      [141, 45],
    ],
    15,
    '#fdfdfc',
  )
  road(
    [
      [40, 45],
      [40, 169],
    ],
    17,
    '#fdfdfc',
  )
  const lib = byId.library
  region(rectangle(-83.5, lib.z, 154, 44), '#e2e4e4', '#fbfbf9', 1.28)
  function roundPaving(x: number, z: number, r: number, fill: string) {
    pen.beginPath()
    pen.arc(x, z, r, 0, 2 * Math.PI)
    pen.fillStyle = fill
    pen.fill()
    pen.strokeStyle = '#f7fbfc'
    pen.lineWidth = 1.66
    pen.stroke()
  }
  roundPaving(lib.x, lib.z, 52.62, '#d1d9dc')
  roundPaving(lib.x, lib.z, 47, '#ebe9e4')
  roundPaving(axisPlinth.x, axisPlinth.z, axisPlinth.radius, '#8599ad')
  region(rectangle(gymSouth.x, 15.14, 72, 28), '#e1e1e1', '#f6f7f7', 1.4)
  for (const s of [-1, 1]) {
    const arc: Polygon = []
    for (let i = 0; i <= 12; i++) {
      const angle = libraryApron.start + ((libraryApron.angle - libraryApron.start) * i) / 12
      arc.push([
        lib.x + s * Math.sin(angle) * libraryApron.outerR,
        lib.z + Math.cos(angle) * libraryApron.outerR,
      ])
    }
    for (const angle of [libraryApron.angle, libraryApron.start])
      arc.push([lib.x + s * libraryApron.innerZ * Math.tan(angle), lib.z + libraryApron.innerZ])
    region(arc, '#abcab6', '#f7fbfb', 0.91)
    region(rectangle(gymSouth.x + s * 13.94, 12.5, 12.16, 10), '#c6cdd3', '#f0f7f9', 1)
    region(
      rectangle(byId.west_gate.x - westLodge.v, byId.west_gate.z + s * westLodge.u, westLodge.d, westLodge.w),
      '#989fa5',
      '#f4f9f9',
      1,
    )
  }
  region(waterOpening(lake, false), '#6faacb', '#eff7fd', 5)
  road(eastLink, eastHalf * 2, '#eae0ce')
  region(rectangle(flagBase.x, flagBase.z, flagBase.w, flagBase.d), '#d19783', '#fff7e7', 1)
  for (const side of quayAreas) region(side, '#a75f50', '#68483c', .56)
  road(gardenWalk, gardenHalf * 2, '#f6ecdb')
  for (const b of gardenBeds) region(rectangle(b.x, b.z, b.w, b.d), '#87af90', '#e7dac6', 0.58)
  region(islandRim, '#8ab694', '#e8f2e9', 1.6)
  region(boardwalk, '#cea786', '#f7ecdc', 1.2)
  const { x, north, south: bottom, half, divider } = crossing
  region(rectangle(x, (north + bottom) / 2, half * 2, bottom - north), '#fcf6e8', '#b2c1ce', 1.1)
  for (const b of courtBeds)
    region(rectangle(b.x, b.z, b.w, b.d), b.outer ? '#80a17b' : '#96956a', '#ebe4db', 0.27)
  for (const s of [-1, 1])
    road(
      [
        [x + s * divider, north + .6],
        [x + s * divider, bottom - 3],
      ],
      1.36,
      '#96956a',
    )
  for (const p of pitches) region(p.ring, '#88b8bc', '#e2f0fa', 1.4)
  region(stadium, '#c59586', '#f5f8fa', 3)
  for (const { x, z, w, d } of tracks) {
    for (const [ratio, color] of [
      [0.412, '#cb9384'],
      [0.333, '#88bc9d'],
    ] as const) {
      const a = w * ratio,
        b = d * 0.5 - (0.48 - ratio) * w
      pen.beginPath()
      pen.roundRect(x - a, z - b, 2 * a, 2 * b, a)
      pen.fillStyle = color
      pen.fill()
      pen.lineWidth = 2
      pen.strokeStyle = '#fffbf5'
      pen.stroke()
    }
  }
  region(rectangle(stands.x, stands.z, stands.depth, stands.length), '#528c97', '#e5f1f8', 1.38)
  for (const b of buildings) {
    region(
      b.ring.map(([x, z]) => [x + 3, z + 4]),
      '#7793a6',
      '#7793a6',
      1,
    )
    region(b.ring, '#e5edf5', '#8297ad', 1.6)
    if (b.hole) region(b.hole, '#bddad0', '#8297ad', 1)
  }
  for (const s of [-1, 1]) {
    road(
      [
        [south.x, 520],
        [south.x + s * 22.91, 512],
        [south.x + s * 22.91, 498],
        [south.x, 485],
      ],
      7,
      '#fdfdfc',
    )
    region(rectangle(south.x + s * 19.15, south.z, 4.95, 5), '#bd7762', '#fff9ed', 0.65)
  }
  region(rectangle(south.x, south.z, screenHalf * 2, 4.2), '#bd7762', '#fff9ed', 0.93)
  const west = byId.west_gate
  region(rectangle(west.x - 3, west.z, 8, 34), '#bd7762', '#fff9ed', 1.15)
  for (const v of westBeds) region(rectangle(west.x - v, west.z, 4, 6), '#84ae78', '#f7f9f7', 1)
  region(rectangle(byId.east_gate.x, byId.east_gate.z, 4, 20), '#bd7762', '#fff9ed', 1.2)
  return art
}

export function createMap(mini: HTMLCanvasElement, large: HTMLCanvasElement, onChoose: (p: Place) => void) {
  // A single pixel per ENU metre is already denser than a phone's expanded map.
  const density = matchMedia('(pointer:coarse)').matches || innerWidth < 760 ? 1 : 2
  const art = mapArtwork(density)
  const largeCtx = large.getContext('2d')!
  large.width = art.width
  large.height = art.height
  const ctx = mini.getContext('2d')!
  mini.width = mini.height = 420
  const parent = large.parentElement!
  const markers = places.map((p, i) => {
    const b = document.createElement('button')
    b.className = 'map-point'
    b.dataset.pin = p.id
    b.title = p.name
    b.setAttribute('aria-label', p.name)
    const site = siteOf(p)
    b.style.left = (site.x + 450) / 9 + '%'
    b.style.top = (site.z + 630) / 12 + '%'
    b.innerHTML = '<span>' + (i + 1) + '</span><b>' + p.title + '</b>'
    b.onclick = () => onChoose(p)
    if (
      [
        'south_gate',
        'library',
        'mingde',
        'west_stadium',
        'west_gate',
        'east_gate',
        'minghu',
        'east_stadium',
        'gym',
        'beiyuan_dorm',
        'nanyuan_canteen',
      ].includes(p.id)
    )
      b.classList.add('landmark')
    parent.append(b)
    return b
  })
  function pin(pen: CanvasRenderingContext2D, x: number, z: number, yaw: number, scale: number) {
    pen.save()
    pen.translate(x, z)
    pen.rotate(yaw)
    pen.scale(scale, scale)
    const g = pen.createRadialGradient(0, 0, 0, 0, 0, 117)
    g.addColorStop(0, '#2475e69e')
    g.addColorStop(1, '#2597e300')
    pen.fillStyle = g
    pen.beginPath()
    pen.moveTo(0, 0)
    pen.arc(0, 0, 117, -2.2, -0.94)
    pen.fill()
    pen.shadowColor = '#1e395f78'
    pen.shadowBlur = 7
    pen.shadowOffsetY = 4
    pen.beginPath()
    pen.moveTo(0, -31)
    pen.lineTo(23, 23)
    pen.lineTo(0, 15)
    pen.lineTo(-23, 23)
    pen.closePath()
    pen.fillStyle = '#2778e5'
    pen.lineWidth = 7
    pen.lineJoin = 'round'
    pen.strokeStyle = 'white'
    pen.stroke()
    pen.fill()
    pen.restore()
  }

  // Paint the heading once. Rotating the composited needle avoids uploading
  // and rasterizing the large base map on every turn, especially the first one.
  const clip = document.createElement('i')
  clip.className = 'mini-compass'
  clip.setAttribute('aria-hidden', 'true')
  const needle = document.createElement('canvas')
  needle.width = needle.height = 240
  pin(needle.getContext('2d')!, 120, 120, 0, 1)
  clip.append(needle)
  mini.after(clip)
  const size = 344
  let px = NaN,
    pz = NaN,
    dir = NaN,
    expanded = false
  function drawLocal(x: number, z: number) {
    // A north-up local view. Pan towards the campus at its edges without moving the player pin.
    const cx = Math.min(289, Math.max(-294, x))
    const cz = Math.min(439, Math.max(-481, z))
    const k = 420 / size
    ctx.fillStyle = '#c8d7e4'
    ctx.fillRect(0, 0, 420, 420)
    ctx.drawImage(
      art,
      (450 + cx - size / 2) * density,
      (630 + cz - size / 2) * density,
      size * density,
      size * density,
      0,
      0,
      420,
      420,
    )
    for (const p of places) {
      if (siteOf(p) !== p) continue
      const u = 210 + (p.x - cx) * k,
        v = 210 + (p.z - cz) * k
      if (Math.hypot(u - 210, v - 210) > 187 || Math.hypot(x - p.x, z - p.z) < 18) continue
      ctx.beginPath()
      ctx.arc(u, v, 8, 0, 2 * Math.PI)
      ctx.fillStyle = '#466a89'
      ctx.fill()
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 3
      ctx.stroke()
    }
    needle.style.left = 50 + ((x - cx) * 100) / size + '%'
    needle.style.top = 50 + ((z - cz) * 100) / size + '%'
  }
  return {
    select(p: Place | null) {
      markers.forEach((b, i) => b.setAttribute('aria-pressed', String(places[i] === p)))
    },
    update(x: number, z: number, yaw: number, open: boolean) {
      // Compare against the last painted location, not the last heading change.
      const moved = !(Math.abs(x - px) < 0.16 && Math.abs(z - pz) < 0.16)
      if (!moved && Math.abs(dir - yaw) < 0.005 && open === expanded) return
      if (moved) {
        drawLocal(x, z)
        px = x
        pz = z
      }
      dir = yaw
      expanded = open
      needle.style.transform = 'translate(-50%, -50%) rotate(' + yaw + 'rad)'
      if (open) {
        largeCtx.drawImage(art, 0, 0)
        pin(largeCtx, (450 + x) * density, (630 + z) * density, yaw, 0.725 * density)
      }
    },
  }
}
