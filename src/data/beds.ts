import { hedges } from './survey'
export { hedges, type Hedge } from './survey'

export const hedgePanels = hedges.flatMap(({ line, width, height, color, source }, row) =>
  line.slice(1).map(([x, z], j) => {
    const [u, v] = line[j],
      length = Math.hypot(x - u, z - v)
    return {
      x: (x + u) / 2,
      z: (z + v) / 2,
      length,
      dx: (x - u) / length,
      dz: (z - v) / length,
      width,
      height,
      color,
      row,
      j,
      source,
    }
  }),
)
